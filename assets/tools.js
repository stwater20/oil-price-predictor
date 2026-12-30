(() => {
  const el=id=>document.getElementById(id);
  const on=(id,handler)=>el(id).addEventListener('click',handler);
  const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const normalize=s=>s.normalize('NFKC').toLowerCase().replaceAll('臺','台').replace(/[\s-]/g,'');
  const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('oil.'+key))??fallback;}catch{return fallback;}};
  const save=(key,value)=>{try{localStorage.setItem('oil.'+key,JSON.stringify(value));}catch{}};
  const event=name=>window.gtag?.('event',name);
  const config=name=>document.querySelector('meta[name="'+name+'"]').content;
  const line=config('oil-line');
  if(line){
    const follow=document.createElement('a');
    follow.href=line;
    follow.textContent='加入 LINE，每週一收到中油參考牌價';
    el('lineFollow').append(follow);
  }
  const ga=config('oil-ga4');
  if(ga){
    const consent=el('analytics');
    consent.hidden=false;
    const enable=()=>{
      window.dataLayer=window.dataLayer||[];
      window.gtag=function(){window.dataLayer.push(arguments);};
      window.gtag('js',new Date());
      window.gtag('config',ga,{allow_google_signals:false,allow_ad_personalization_signals:false,
        page_location:location.origin+location.pathname});
      const script=document.createElement('script');
      script.async=true;
      script.src='https://www.googletagmanager.com/gtag/js?id='+ga;
      document.head.append(script);
    };
    const input=el('acceptStats');
    input.checked=read('stats',false);
    if(input.checked)enable();
    input.onchange=()=>{
      save('stats',input.checked);
      if(input.checked)enable();
      else {window['ga-disable-'+ga]=true;location.reload();}
    };
  }
  const dialog=el('stations');
  const filters=new Set();
  const savedIds=read('favorites',[]);
  const favorites=new Set(Array.isArray(savedIds)?savedIds:[]);
  const homeBrand=el('homeBrand');
  const homeQuery=el('homeQuery');
  const services=el('services');
  const homeFilters=new Set(['grade']);
  let homeOrigin,stationLoad,catalogNote='',request=0,locationRequest=0;
  const center=[25.036,121.55];
  let map, layer, here, chosen, stations, results=[], position, area, list=false, loading=false;
  const brand=el('brand');
  homeBrand.append(...Array.from(brand.children,option=>option.cloneNode(true)));
  const names={cpc:'中油',npc:'全國',taiya:'台亞',ftc:'福懋',other:'台塑體系'};
  const stationUrl=s=>({
    cpc:'https://vipmbr.cpc.com.tw/mbwebs/service_store.aspx?StnID='+encodeURIComponent(s.id),
    npc:'https://www.npcgas.com.tw/Location?keyword='+encodeURIComponent(s.name.replace(/加油站$/,'')),
    taiya:'https://www.formosaoil.com.tw/j2tk/cus/sta/Cc1s01.inw?dc_btn_0=Func_Pub&dc_type_0=F&dc_xuid_0='+encodeURIComponent(s.ref),
    ftc:'https://www.ftc.com.tw/oil/station_view.php?id='+encodeURIComponent(s.ref),
    other:'https://www2.moeaea.gov.tw/oil111/Dealer/GasStations'
  })[s.brand];
  function brandName(s){
    return s.brand==='cpc'?'中油'+(s.direct?'直營':'加盟'):names[s.brand];
  }
  function stationTitle(s){
    const label=brandName(s);
    return (s.name.startsWith(label)?'':label+' · ')+s.name;
  }
  function loadStations(){
    if(stations)return Promise.resolve();
    return stationLoad??=readStations().finally(()=>{stationLoad=null;});
  }
  async function readStations(){
    const [cpc,fp]=await Promise.all(['stations.json','formosa.json'].map(path=>loadJson(path).catch(()=>null)));
    if(!cpc&&!fp)throw Error('Station data unavailable');
    const oil=(cpc?.rows||[]).map(s=>({...s,brand:'cpc'}));
    // A supplier switch can leave the same station in both directories.
    const phones=new Map(oil.map(s=>[s.phone.replace(/\D/g,''),s]));
    const extra=fp?.rows||[];
    for(const s of extra){
      const old=phones.get(s.phone.replace(/\D/g,''));
      if(!old||!s.phone||!s.name.includes(old.name))continue;
      s.id=old.id; // preserve existing bookmarks
      old.replaced=true;
    }
    stations=[...oil.filter(s=>!s.replaced),...extra];
    stations.forEach(s=>{
      s.search=normalize([s.name,s.address,brandName(s),s.brand==='cpc'?'中油':'台塑石化 台塑石油',tags(s),s.phone].join(' '));
    });
    const dates=[cpc?.updated,fp?.updated].filter(Boolean).sort();
    catalogNote=!fp?'台塑體系資料暫缺。':!cpc?'中油資料暫缺。':'';
    const status=catalogNote||(dates[0]===dates[1]?dates[0]:dates.join(' 至 '));
    const missing=stations.filter(s=>!s.coords).length;
    el('stamp').textContent=status+' · 共 '+stations.length.toLocaleString('zh-TW')+' 站'+(missing?'，其中 '+missing+' 站僅列地址':'')+'。';
  }
  brand.onchange=()=>{
    area=null;
    filters.delete('direct');
    refresh(true);
  };
  const tags=s=>[s.coffee&&'來速咖啡',s.wash&&(s.wash.includes('洗車')?s.wash:'洗車 · '+s.wash),
    s.self&&'汽油自助',s.dieselSelf&&'柴油自助',s.vip&&'會員卡'].filter(Boolean).join(' · ');
  const hours=s=>s.hours==='00:00-24:00'?'24 小時':s.hours||'時間未提供';
  const clock=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Taipei',hourCycle:'h23'});
  const minute=()=>{const [h,m]=clock.format(new Date()).split(':').map(Number);return 60*h+m;};
  const stocked=(s,key)=>s.fuels.some(f=>f.includes(key==='d'?'柴':key));
  // Reuse the same service and fuel checks for the homepage, map and full list.
  function searchStations(text,group,keys,origin,bounds){
    const now=minute(),grade=order().key;
    const matches={
      open:s=>FuelMath.openAt(s.hours,now),grade:s=>stocked(s,grade),
      coffee:s=>s.coffee, wash:s=>s.wash, self:s=>s.self, day:s=>s.hours==='00:00-24:00',
      direct:s=>s.direct, dieselSelf:s=>s.dieselSelf, saved:s=>favorites.has(s.id), premium:s=>s.fuels.includes('無鉛98')
    };
    const words=text.trim().split(/\s+/).map(normalize);
    const tests=[...keys].map(key=>matches[key]);
    const rows=stations.filter(s=>(!bounds||(s.coords&&bounds.contains(s.coords)))&&
      (group==='all'||(group==='fp'?s.brand!=='cpc':group===s.brand))&&
      words.every(word=>s.search.includes(word))&&tests.every(test=>test(s)));
    if(!origin)return rows;
    const distances=new Map(rows.map(s=>[s,s.coords?FuelMath.metersBetween(origin,s.coords):Infinity]));
    return rows.sort((a,b)=>distances.get(a)-distances.get(b));
  }
  const destination=s=>'https://www.google.com/maps/dir/?api=1&destination='+
    (s.coords?s.coords.join(','):encodeURIComponent(s.address));
  const formatMeters=meters=>meters<1000?Math.round(meters)+' m':(meters/1000).toFixed(1)+' km';
  function distance(s){
    if(!s.coords)return '地址導航';
    if(!position)return '';
    return formatMeters(position.distanceTo(s.coords));
  }
  function note(message){el('mapNote').textContent=message;}
  function showDetail(){
    const box=el('detail'),s=chosen;
    if(!s){
      box.textContent='沒有符合的站點，請移動地圖、換個關鍵字或清除條件。';
      return;
    }
    const {key,valid,volume,amount}=order();
    const prefix=s.brand==='cpc'?'A':'B';
    const rate=book.rates[prefix+key];
    const open=FuelMath.openAt(s.hours,minute());
    const hint=open===null?'':open?' · 營業時間內':' · 非營業時間';
    const estimate=valid&&rate&&stocked(s,key)&&!book.stale?
      gradeName(key,prefix)+' '+(byCash?
        money.format(amount)+' 元約 '+money.format(amount/rate)+' 公升':
        money.format(volume)+' 公升約 '+money.format(volume*rate)+' 元')+'（參考牌價）':'';
    box.innerHTML=`<div><strong>${escape(stationTitle(s))}</strong> · ${escape(hours(s))}${hint}
      ${!s.coords?' · 僅地址導航':position?' · 直線 '+distance(s):''}
      <p>${escape(s.address)} ${s.phone?'<a href="tel:'+s.phone.replace(/\D/g,'')+'">'+escape(s.phone)+'</a>':''}</p>
      <p>${escape(tags(s))}</p>
      ${estimate?'<div class="stationCost">'+estimate+'</div>':''}
      <div class="note">${escape(s.fuels.join('、')||'油品與服務請洽站方')} · <a href="${stationUrl(s)}" target="_blank" rel="noopener">站點資料</a><button class="brandDeal" id="stationDeal">${names[s.brand]}優惠</button></div></div>
      <div class="links"><button id="starStation" aria-pressed="${favorites.has(s.id)}">${favorites.has(s.id)?'★ 已收藏':'☆ 收藏'}</button>
      <a class="action" href="${destination(s)}" target="_blank" rel="noopener" id="navigate">導航</a></div>`;
    box.scrollTop=0;
    on('stationDeal',()=>{
      dialog.close();
      openTool('deals',s.brand==='other'?'fp':s.brand);
    });
    on('navigate',()=>event('station_navigate'));
    on('starStation',()=>{
      toggleSaved(s);
      if(filters.has('saved')) refresh(true);
      else {showDetail();if(list) renderList();}
    });
  }
  function choose(s,button){
    chosen=s;
    if(button&&(!s.coords||!map)){
      el('results').querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed',false);
      button.setAttribute('aria-pressed',true);
      showDetail();
      return;
    }
    toggleList(false);
    map.setView(s.coords,Math.max(map.getZoom(),15),{animate:false});
    showDetail();
    draw();
  }
  function draw(){
    if(!map || list || !dialog.open) return;
    layer.clearLayers();
    const groups=OilStreets.groups(map,results.filter(s=>s.coords),88,46);
    for(const cell of groups){
      const group=cell.group;
      const active=group.includes(chosen);
      const many=group.length>1;
      const target=active?chosen:group[0];
      const label=many?group.length+' 站':target.name.replace(/加油站$/,'');
      const point=many?map.unproject(cell.position):target.coords;
      const icon=L.divIcon({className:'pin'+(active?' selectedPin':many?' group':''),
        html:'<span>'+escape(label)+'</span>',iconSize:[many?64:86,34],iconAnchor:[many?32:43,41]});
      L.marker(point,{icon,title:label,zIndexOffset:active?500:0}).addTo(layer).on('click',()=>{
        if(picking)setOrigin(point);
        else if(!many) choose(target);
        else if(map.getZoom()<18) map.setView(point,map.getZoom()+2);
        else {results=group;chosen=group[0];showDetail();toggleList(true);}
      });
    }
  }
  function renderList(){
    const box=el('results');
    box.replaceChildren();
    const heading=document.createElement('p');
    heading.textContent=results.length+' 站'+(position?' · 依直線距離排序':'');
    box.append(heading);
    let shown=0;
    const more=document.createElement('button');
    more.textContent='顯示更多';
    more.onclick=()=>{
      more.remove();
      for(const s of results.slice(shown,shown+40)){
        const btn=document.createElement('button');
        btn.setAttribute('aria-pressed',s===chosen);
        btn.innerHTML=`<span>${favorites.has(s.id)?'★ ':''}${escape(stationTitle(s))} · ${escape(hours(s))}<small>${escape(s.address)}<br>${escape(tags(s))}</small></span><b>${distance(s)}</b>`;
        btn.onclick=()=>choose(s,btn);
        box.append(btn);
      }
      shown+=40;
      if(results.length>shown) box.append(more);
    };
    more.click();
    box.scrollTop=0;
  }
  function toggleList(value){
    list=value||!map;
    el('results').hidden=!list;
    el('viewList').textContent=!map?'僅列表':list?'看地圖':'看列表';
    if(list) renderList();
    else draw();
  }
  function refresh(focus=false,fromList=false){
    const grade=order().key;
    el('gradeFilter').textContent=grade==='d'?'柴油':grade==='95'?'95 系列':grade+' 無鉛';
    el('filters').querySelector('[data-filter=premium]').hidden=grade==='98'&&!filters.has('premium');
    for(const btn of el('filters').children){
      const key=btn.dataset.filter;
      btn.setAttribute('aria-pressed',key==='all'?!filters.size:filters.has(key));
    }
    if(!stations) return;
    const origin=position||(!fromList&&map?.getCenter());
    results=searchStations(el('query').value,brand.value,filters,origin&&[origin.lat,origin.lng],area);
    chosen=results[0];
    if(focus&&chosen?.coords&&map) map.setView(chosen.coords,14,{animate:false});
    showDetail();
    el('area').textContent=area?'這一帶 '+results.length+' 站 · 重新搜尋':'搜尋這一帶';
    toggleList(list||Boolean(chosen&&!chosen.coords));
  }
  async function openMap(filter,group,withGrade=false,home){
    dialog.showModal();
    if(group){
      brand.value=group;
      filters.clear();
      if(filter)filters.add(filter);
      if(withGrade)filters.add('grade');
      area=null;el('query').value='';list=false;
    }
    if(loading) return;
    loading=true;
    try{
      if(!stations)await loadStations();
      if(!map){
        try{
          await OilStreets.load();
          el('viewList').disabled=false;el('locate').disabled=false;
          map=L.map('stationMap',{zoomControl:false,minZoom:7,maxZoom:19}).setView(center,13);
          L.control.zoom({position:'bottomleft'}).addTo(map);
          OilStreets.add(map,failed=>!picking&&note(failed?'底圖載入失敗，可改看列表。':''));
          layer=L.layerGroup().addTo(map);
          map.on('moveend',draw);
          map.on('click',e=>setOrigin(e.latlng));
          new ResizeObserver(()=>map.invalidateSize()).observe(el('stationMap'));
        }catch{
          el('viewList').disabled=true;el('locate').disabled=true;
          el('viewList').textContent='僅列表';
          list=true;
        }
      }
      if(!dialog.open)return;
      map?.invalidateSize();
      if(home&&map){
        here?.remove();
        position=null;
        if(home.origin){
          position=L.latLng(...home.origin);
          markOrigin();
          map.setView(position,14,{animate:false});
        }
      }
      refresh(!home?.origin,Boolean(home&&list));
      if(home?.station&&results.includes(home.station)){
        if(map&&home.station.coords)choose(home.station);
        else {chosen=home.station;showDetail();toggleList(true);}
      }
      if(!position&&map&&!list&&!el('query').value)note('尚未定位，依地圖中心找站。');
    }catch(error){
      console.error(error);
      el('detail').innerHTML='站點載入失敗，請重新開啟或使用 <a href="https://vipmbr.cpc.com.tw/mbwebs/service_search.aspx?Mode=coffee">中油查詢</a>。';
    }finally{loading=false;}
  }
  dialog.addEventListener('close',()=>{picking=false;note('');el('locate').textContent=autoLocate?'定位':'選點';});
  on('expand',()=>{el('expand').textContent=dialog.classList.toggle('expanded')?'縮小':'放大';});
  on('viewList',()=>toggleList(!list));
  on('area',()=>{
    if(!map)return;
    area=map.getBounds();
    el('query').value='';
    refresh();
  });
  on('filters',e=>{
    const k=e.target.dataset.filter;
    if(!k)return;
    if(k==='all'){brand.value='all';filters.clear();el('query').value='';area=null;}
    else if(filters.has(k))filters.delete(k);
    else filters.add(k);
    if(k==='direct'&&filters.has(k))brand.value='cpc';
    if(k==='saved')area=null;
    refresh(!area);
  });
  el('query').oninput=()=>{
    area=null;list=Boolean(el('query').value);
    refresh(true);
  };
  const policy=document.permissionsPolicy||document.featurePolicy;
  const autoLocate=navigator.geolocation&&policy?.allowsFeature?.('geolocation')!==false;
  el('locate').textContent=autoLocate?'定位':'選點';
  let picking=false;
  function setOrigin(point){
    picking=false;
    el('locate').textContent=autoLocate?'定位':'選點';
    position=point;
    markOrigin();
    area=null;el('query').value='';note('');
    map.setView(position,Math.max(14,map.getZoom()),{animate:false});
    refresh();
    if(chosen?.coords&&!map.getBounds().contains(chosen.coords))map.fitBounds([position,chosen.coords],{padding:[45,45]});
  }
  function markOrigin(){
    here?.remove();
    here=L.circleMarker(position,{radius:8,color:'white',weight:3,fillColor:'#f57a00',fillOpacity:1,interactive:false}).addTo(map);
  }
  function pickPoint(message){
    if(!dialog.open)return;
    toggleList(false);
    picking=true;
    note(message);
    el('locate').textContent='取消';
  }
  on('locate',()=>{
    if(!map)return;
    if(picking){
      picking=false;note('');el('locate').textContent=autoLocate?'定位':'選點';return;
    }
    if(!autoLocate)return pickPoint('點一下地圖，以該點為起點找附近的站。');
    note('定位中…');
    toggleList(false);
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(dialog.open)setOrigin(L.latLng(coords.latitude,coords.longitude));
    },()=>pickPoint('無法定位，請點一下地圖設定起點。'),{timeout:10000,maximumAge:60000});
  });

  // Look up stations locally. Location stays in memory, even when saving a station.
  const found=el('found'),homeSaved=el('homeSaved'),homeGrade=el('homeGrade');
  const jump=el('jumpResults');
  const locateHome=el('homeLocate');
  const inFilter=key=>key==='self'&&order().key==='d'?'dieselSelf':key;
  const activeServices=()=>[...homeFilters].map(inFilter);
  function syncHome(){
    const grade=order().key;
    homeGrade.textContent='只看'+(grade==='d'?'柴油':grade==='95'?' 95 系列':' '+grade+' 無鉛');
    homeGrade.setAttribute('aria-pressed',homeFilters.has('grade'));
    homeSaved.setAttribute('aria-pressed',homeFilters.has('saved'));
    el('savedCount').textContent=favorites.size||'';
    for(const btn of services.children)btn.setAttribute('aria-pressed',homeFilters.has(btn.dataset.service));
  }
  function toggleSaved(s){
    if(favorites.has(s.id))favorites.delete(s.id);
    else favorites.add(s.id);
    save('favorites',[...favorites]);
    syncHome();
    if(!found.hidden)searchHome(false);
  }
  function summary(message,hint=''){
    found.hidden=false;
    el('foundTitle').textContent=message;
    el('foundNote').textContent=catalogNote+hint;
    el('foundList').replaceChildren();
    el('seeStations').hidden=true;
    el('seeStations').textContent='查看所有結果';
    el('seeStations').onclick=()=>showHomeOnMap(null,true);
    jump.hidden=true;
  }
  function revealResults(){
    found.scrollIntoView({block:'nearest'});
  }
  function previewStation(s){
    const card=document.createElement('article');
    card.className='quickStation';
    const saved=favorites.has(s.id);
    const dist=!s.coords?'僅地址導航':homeOrigin?formatMeters(FuelMath.metersBetween(homeOrigin,s.coords)):'';
    const open=FuelMath.openAt(s.hours,minute());
    const time=open===null?'時間未提供':hours(s)==='24 小時'?'24 小時營業':open?'營業至 '+s.hours.slice(-5):'休息中 · '+hours(s);
    card.innerHTML=`<div class="stationHeader"><h3>${escape(stationTitle(s))}</h3>
      <button aria-label="收藏${escape(stationTitle(s))}" aria-pressed="${saved}" data-favorite="${escape(s.id)}">${homeSaved.querySelector('svg').outerHTML}</button></div>
      <strong>${escape([dist,time].filter(Boolean).join(' · '))}</strong>
      <p>${escape(s.address)}</p>
      <p>${escape(tags(s)||s.fuels.join('、'))}</p>
      <div class="nearActions"><button>${s.coords?'看地圖':'查看詳情'}</button>
      <a href="${destination(s)}" target="_blank" rel="noopener noreferrer">導航</a></div>`;
    const star=card.querySelector('[data-favorite]');
    star.onclick=()=>{
      toggleSaved(s);
      const next=[...el('foundList').querySelectorAll('[data-favorite]')].find(b=>b.dataset.favorite===s.id);
      (next||homeSaved).focus({preventScroll:true});
    };
    card.querySelector('.nearActions button').onclick=()=>showHomeOnMap(s);
    card.querySelector('a').onclick=()=>event('station_navigate');
    return card;
  }
  function renderHome(reveal){
    const homeResults=searchStations(homeQuery.value,homeBrand.value,activeServices(),homeOrigin);
    const count=homeResults.length;
    if(!count){
      const noSaved=homeFilters.has('saved')&&!favorites.size;
      summary(noSaved?'還沒有收藏的加油站':'沒有符合的加油站',
        noSaved?'在站點旁點星號，下次就能直接找到。':'試著少選一項服務，或改用行政區、路名搜尋。');
    }else{
      const nearby=homeOrigin?'依直線距離排序':homeQuery.value.trim()?'符合搜尋條件':'全台符合條件';
      summary(nearby+' · '+count.toLocaleString('zh-TW')+' 站',
        '依公開營業時段顯示，設施時間以各站為準。'+(homeOrigin?'距離不含實際繞行路程。':''));
      el('foundList').append(...homeResults.slice(0,3).map(previewStation));
      el('seeStations').hidden=count<=3;
    }
    jump.hidden=false;
    jump.textContent=count?'查看 '+count.toLocaleString('zh-TW')+' 個搜尋結果':'沒有符合的站點，查看說明';
    if(reveal)revealResults();
  }
  async function searchHome(reveal=true){
    syncHome();
    const ticket=++request;
    if(!stations){
      summary('正在讀取站點…');
      try{await loadStations();}
      catch{
        if(ticket!==request)return;
        summary('站點資料暫時無法載入','請確認網路連線，再按搜尋。');
        if(reveal)revealResults();
        return;
      }
    }
    if(ticket===request)renderHome(reveal);
  }
  function showHomeOnMap(station=null,asList=false){
    event('open_stations');
    brand.value=homeBrand.value;
    filters.clear();
    activeServices().forEach(key=>filters.add(key));
    el('query').value=homeQuery.value;
    area=null;
    list=asList||Boolean(station&&!station.coords);
    return openMap(null,null,false,{station,origin:homeOrigin});
  }
  function cancelLocation(){
    locationRequest++;
    locateHome.disabled=false;
    locateHome.removeAttribute('aria-busy');
  }
  function resetSearch(){
    request++;
    cancelLocation();
    homeOrigin=null;
    homeFilters.clear();
    homeFilters.add('grade');
    homeQuery.value='';
    homeBrand.value='all';
    found.hidden=jump.hidden=true;
    syncHome();
  }
  function toggleService(key){
    if(homeFilters.has(key))homeFilters.delete(key);
    else homeFilters.add(key);
    searchHome(false).then(()=>{
      if(!found.hidden)(el('foundList').firstElementChild||found).scrollIntoView({block:'nearest'});
    });
  }
  syncHome();
  homeQuery.oninput=e=>{
    if(e.isComposing)return;
    cancelLocation();
    if(!homeQuery.value.trim()&&homeFilters.size===1&&homeFilters.has('grade')&&homeBrand.value==='all'&&!homeOrigin){
      request++;
      found.hidden=jump.hidden=true;
    }else searchHome(false);
  };
  homeBrand.onchange=()=>searchHome();
  el('stationSearch').onsubmit=e=>{e.preventDefault();homeQuery.blur();searchHome();};
  on('services',e=>{
    const key=e.target.closest('[data-service]')?.dataset.service;
    if(key)toggleService(key);
  });
  on('homeGrade',()=>toggleService('grade'));
  on('resetFinder',()=>{resetSearch();homeQuery.focus({preventScroll:true});el('finder').scrollIntoView({block:'nearest'});});
  on('homeSaved',()=>{
    const saved=homeFilters.has('saved');
    const origin=homeOrigin;
    resetSearch();
    if(saved)return;
    homeOrigin=origin;
    homeFilters.clear();
    homeFilters.add('saved');
    searchHome();
  });
  on('jumpResults',revealResults);
  on('homeLocate',async()=>{
    const denied=()=>{
      cancelLocation();
      summary('無法取得目前位置','請輸入地區、路名或站名，也可以開啟地圖自行選點。');
      el('seeStations').hidden=false;
      el('seeStations').textContent='在地圖上選點';
      el('seeStations').onclick=async()=>{
        await showHomeOnMap();
        if(map)pickPoint('點一下地圖，從這裡找附近的站。');
      };
      jump.hidden=false;
      jump.textContent='無法定位，可輸入地區或選地圖位置';
      revealResults();
    };
    if(!autoLocate)return denied();
    const ticket=++locationRequest;
    request++;
    locateHome.disabled=true;
    locateHome.setAttribute('aria-busy','true');
    summary('正在定位…','位置只用於本頁距離排序。');
    jump.hidden=false;
    jump.textContent='正在定位…';
    try{
      const {coords}=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:9000,maximumAge:60000}));
      if(ticket!==locationRequest)return;
      cancelLocation();
      homeOrigin=[coords.latitude,coords.longitude];
      homeQuery.value='';
      searchHome();
    }catch{if(ticket===locationRequest)denied();}
  });
  document.addEventListener('fuelchange',()=>{
    syncHome();
    if(!found.hidden&&!locateHome.disabled)searchHome(false);
  });

  let models, bike=read('bike',0), picked=read('vehicle',null);
  for(const key of ['km','eff','grade'])el(key).value=read(key,el(key).value);
  function budget(){
    const km=el('km').valueAsNumber, efficiency=el('eff').valueAsNumber;
    if(!km||!efficiency||!el('km').validity.valid||!el('eff').validity.valid){
      el('budget').textContent='請輸入 1–99,999 公里與 0.1–200 公里／公升。';
      return;
    }
    const price=Number(el(el('grade').value).textContent);
    const volume=km/efficiency;
    el('budget').textContent=suppliers[supplier]+'每月約 '+volume.toFixed(1)+' 公升 · '+Math.round(price*volume).toLocaleString('zh-TW')+' 元';
    for(const key of ['km','eff','grade'])save(key,el(key).value);
  }
  function vehicleInfo(){
    el('carInfo').textContent=picked?picked[2]+' · '+picked[3]+' cc · '+picked[0]+' 核發':'自訂油耗，或點選上方車款帶入測試值';
    budget();
  }
  function renderModels(){
    const box=el('models');
    [...el('types').children].forEach((b,i)=>b.setAttribute('aria-pressed',bike===i));
    if(!models)return;
    const words=el('model').value.trim().split(/\s+/).map(normalize);
    const rows=models.filter(r=>r[1]===bike&&words.every(w=>normalize(r[2]).includes(w)));
    box.replaceChildren();
    if(!rows.length)box.textContent='查無車款，可換廠牌、英文型號或直接輸入實測油耗。';
    let n=0;
    const more=document.createElement('button');
    more.textContent='載入更多車款';
    more.onclick=()=>{
      more.remove();
      for(const r of rows.slice(n,n+30)){
        const b=document.createElement('button');
        b.setAttribute('aria-pressed',JSON.stringify(r)===JSON.stringify(picked));
        b.innerHTML=`<span>${escape(r[2])}<small>${r[3]} cc · ${escape(r[0])}</small></span><b>${r[4]} km/L</b>`;
        b.onclick=()=>{
          picked=r;save('vehicle',r);el('eff').value=r[4];vehicleInfo();
          box.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed',false);
          b.setAttribute('aria-pressed',true);
          event('vehicle_selected');
        };
        box.append(b);
      }
      n+=30;
      if(n<rows.length)box.append(more);
    };
    more.click();
    box.scrollTop=0;
  }
  [...el('types').children].forEach((b,i)=>b.onclick=()=>{
    bike=i;save('bike',bike);el('model').value='';
    renderModels();
  });
  el('model').oninput=renderModels;
  el('km').oninput=el('grade').onchange=budget;
  el('eff').oninput=()=>{picked=null;save('vehicle',null);vehicleInfo();};
  function showOffers(group){
    const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
    const {volume:amount,valid,key}=order();
    const gas=key!=='d';
    for(const btn of el('dealBrands').children)btn.setAttribute('aria-pressed',btn.dataset.deal===group);
    for(const offer of document.querySelectorAll('#deals .offer')){
      const {start,end,brands}=offer.dataset;
      offer.hidden=Boolean((start&&date<start)||(end&&date>end)||(group!=='all'&&!brands.split(' ').includes(group)));
      const estimate=offer.querySelector('.estimate');
      if(!estimate||offer.hidden)continue;
      const kind=estimate.dataset.estimate;
      let msg;
      if(!gas)msg='此處只試算汽油優惠。';
      else if(!valid)msg='請先在首頁填入加油量或金額。';
      else if(kind==='wed')msg=amount>=25?'符合週三活動條件可折 15 元。':'未達 25 公升門檻。';
      else if(kind==='card')msg=amount<1?'未達 1 公升門檻。':'自助約省 '+Math.round(amount)+' 元，人工約省 '+Math.round(Math.round(amount*100)*7/1000)+' 元。';
      else msg='符合條件約省 '+money.format(amount*.8)+' 元。';
      estimate.textContent=(gas&&valid?'加 '+money.format(amount)+' 公升，':'')+msg;
    }
    el('deals').scrollTop=0;
  }
  on('dealBrands',e=>{if(e.target.dataset.deal)showOffers(e.target.dataset.deal);});
  async function openTool(key,group='all',fromBill=false){
    event('open_'+key);
    if(key==='stations')return openMap();
    el(key).showModal();
    if(key==='garage'){
      if(memo('ride')&&bike!==Number(ride==='bike')){
        bike=Number(ride==='bike');
        el('model').value='';
      }
      vehicleInfo();
      if(!models)el('models').textContent='載入車款中…';
      try{
        models??=(await loadJson('vehicles.json')).rows;
        renderModels();
      }catch{el('models').textContent='無法取得車款，仍可手動輸入油耗。';}
    }
    if(key==='deals')showOffers(group);
    if(key==='journal')Driving.journal(fromBill);
    if(['detour','poster'].includes(key))Driving[key]();
  }
  on('findSelf',()=>{
    el('detour').close();
    openMap(order().key==='d'?'dieselSelf':'self','all',true);
  });
  on('routeDeals',()=>{el('detour').close();openTool('deals');});
  document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>openTool(b.dataset.tool,'all',b.id==='recordThis'));
  document.querySelectorAll('#deals [data-brand]').forEach(b=>b.onclick=()=>{
    el('deals').close();openMap(b.dataset.find,b.dataset.brand);
  });
  el('homeMap').onclick=()=>showHomeOnMap();
  const shortcut=location.hash.slice(1);
  if(['stations','deals','journal'].includes(shortcut))openTool(shortcut);
  document.querySelectorAll('dialog').forEach(d=>{
    d.querySelector('.close').onclick=()=>d.close();
    d.onclick=e=>{if(e.target===d&& !d.matches(':hover'))d.close();};
  });
})();

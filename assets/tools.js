(() => {
  const el=id=>document.getElementById(id);
  const on=(id,handler)=>el(id).addEventListener('click',handler);
  const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const normalize=s=>s.toLowerCase().replaceAll('臺','台').replace(/[\s-]/g,'');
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
  const favorites=new Set(read('favorites',[]));
  const center=[25.036,121.55];
  let map, layer, here, chosen, stations, results=[], position, area, list=false, loading=false;
  const tags=s=>[s.coffee&&'來速咖啡',s.wash&&(s.wash.includes('洗車')?s.wash:'洗車 · '+s.wash),
    s.self&&'汽油自助',s.dieselSelf&&'柴油自助',s.vip&&'會員卡'].filter(Boolean).join(' · ');
  const hours=s=>s.hours==='00:00-24:00'?'24 小時':s.hours||'時間未提供';
  const matches={
    coffee:s=>s.coffee, wash:s=>s.wash, self:s=>s.self, day:s=>s.hours==='00:00-24:00',
    direct:s=>s.direct, dieselSelf:s=>s.dieselSelf, saved:s=>favorites.has(s.id), premium:s=>s.fuels.includes('無鉛98')
  };
  function distance(s){
    if(!position)return '';
    const meters=position.distanceTo(s.coords);
    return meters<1000?Math.round(meters)+' m':(meters/1000).toFixed(1)+' km';
  }
  function note(message){el('mapNote').textContent=message;}
  function showDetail(){
    const box=el('detail'),s=chosen;
    if(!s){
      box.textContent='沒有符合的站點，請移動地圖、換個關鍵字或清除條件。';
      return;
    }
    const coords=s.coords.join(',');
    box.innerHTML=`<div><strong>${escape(s.name)}</strong> · ${s.direct?'直營':'加盟'} · ${escape(hours(s))}
      ${position?' · 直線 '+distance(s):''}
      <p>${escape(s.address)} ${s.phone?'<a href="tel:'+s.phone.replace(/\D/g,'')+'">'+escape(s.phone)+'</a>':''}</p>
      <p>${escape(tags(s))}</p>
      <div class="note">${escape(s.fuels.join('、'))} · <a href="https://vipmbr.cpc.com.tw/mbwebs/service_store.aspx?StnID=${s.id}" target="_blank" rel="noopener">中油站點資料 ↗</a></div></div>
      <div class="links"><button id="starStation" aria-pressed="${favorites.has(s.id)}">${favorites.has(s.id)?'★ 已收藏':'☆ 收藏'}</button>
      <a class="action" href="https://www.google.com/maps/dir/?api=1&destination=${coords}" target="_blank" rel="noopener" id="navigate">導航 ↗</a></div>`;
    on('navigate',()=>event('station_navigate'));
    on('starStation',()=>{
      if(favorites.has(s.id)) favorites.delete(s.id);
      else favorites.add(s.id);
      save('favorites',[...favorites]);
      if(filters.has('saved')) refresh(true);
      else {showDetail();if(list) renderList();}
    });
  }
  function choose(s){
    chosen=s;
    toggleList(false);
    if(map) map.setView(s.coords,Math.max(map.getZoom(),15),{animate:false});
    showDetail();
    draw();
  }
  function draw(){
    if(!map || list || !dialog.open) return;
    layer.clearLayers();
    const groups=OilStreets.groups(map,results,88,46);
    for(const cell of groups){
      const group=cell.group;
      const active=group.includes(chosen);
      const many=group.length>1;
      const target=active?chosen:group[0];
      const label=many?group.length+' 站':target.name;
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
    heading.textContent=results.length+' 站 · '+(position?'依直線距離排序':'依地圖中心距離排序');
    box.append(heading);
    let shown=0;
    const more=document.createElement('button');
    more.textContent='顯示更多';
    more.onclick=()=>{
      more.remove();
      for(const s of results.slice(shown,shown+40)){
        const btn=document.createElement('button');
        btn.innerHTML=`<span>${favorites.has(s.id)?'★ ':''}${escape(s.name)} · ${escape(hours(s))}<small>${escape(s.address)}<br>${escape(tags(s))}</small></span><b>${distance(s)} ›</b>`;
        btn.onclick=()=>choose(s);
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
  function refresh(focus=false){
    for(const btn of el('filters').children){
      const key=btn.dataset.filter;
      btn.setAttribute('aria-pressed',key==='all'?!filters.size:filters.has(key));
    }
    if(!stations) return;
    const q=normalize(el('query').value);
    const origin=position||map?.getCenter();
    results=stations.filter(s=>(!area||area.contains(s.coords))&&s.search.includes(q)&&
      [...filters].every(key=>matches[key](s)));
    if(origin) results.sort((a,b)=>origin.distanceTo(a.coords)-origin.distanceTo(b.coords));
    chosen=results[0];
    if(focus&&chosen&&map) map.setView(chosen.coords,14,{animate:false});
    showDetail();
    el('area').textContent=area?'這一帶 '+results.length+' 站 · 重新搜尋':'搜尋這一帶';
    toggleList(list);
  }
  async function openMap(filter){
    dialog.showModal();
    if(filter){
      filters.clear();filters.add(filter);area=null;el('query').value='';list=false;
    }
    if(loading) return;
    loading=true;
    try{
      if(!stations){
        const data=await loadJson('stations.json');
        stations=data.rows;
        stations.forEach(s=>s.search=normalize(s.name+s.address));
        el('stamp').textContent=data.updated+' · '+stations.length+' 站 · ';
      }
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
      map?.invalidateSize();
      refresh(true);
    }catch(error){
      console.error(error);
      el('detail').innerHTML='站點載入失敗，請重新開啟或使用 <a href="https://vipmbr.cpc.com.tw/mbwebs/service_search.aspx?Mode=coffee">中油查詢</a>。';
    }finally{loading=false;}
  }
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
    if(k==='all'){filters.clear();el('query').value='';area=null;}
    else if(filters.has(k))filters.delete(k);
    else filters.add(k);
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
    here?.remove();
    here=L.circleMarker(position,{radius:8,color:'white',weight:3,fillColor:'#2079ff',fillOpacity:1,interactive:false}).addTo(map);
    area=null;el('query').value='';note('');
    map.setView(position,Math.max(14,map.getZoom()),{animate:false});
    refresh();
    if(chosen&&!map.getBounds().contains(chosen.coords))map.fitBounds([position,chosen.coords],{padding:[45,45]});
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
    el('budget').textContent='每月約 '+volume.toFixed(1)+' 公升 · '+Math.round(price*volume).toLocaleString('zh-TW')+' 元';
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
  async function openTool(key){
    event('open_'+key);
    if(key==='stations')return openMap();
    el(key).showModal();
    if(key==='garage'){
      vehicleInfo();
      if(!models)el('models').textContent='載入車款中…';
      try{
        models??=(await loadJson('vehicles.json')).rows;
        renderModels();
      }catch{el('models').textContent='無法取得車款，仍可手動輸入油耗。';}
    }
    if(key==='deals'){
      const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
      el('cards').hidden=date<'2026-12-01'||date>'2026-12-31';
      const amount=el('liters').valueAsNumber;
      el('saving').textContent=el('liters').validity.valid&&amount>0?
        '若符合優惠，依首頁 '+amount+' 公升試算，約省 '+money.format(amount*.8)+' 元。':'請先在首頁輸入公升數。';
    }
  }
  document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>openTool(b.dataset.tool));
  document.querySelectorAll('[data-find]').forEach(b=>b.onclick=()=>{
    el('deals').close();openMap(b.dataset.find);
  });
  document.querySelectorAll('dialog').forEach(d=>{
    d.querySelector('.close').onclick=()=>d.close();
    d.onclick=e=>{if(e.target===d&& !d.matches(':hover'))d.close();};
  });
})();

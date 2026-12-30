const Driving = (()=>{
  const el=byId;
  const rounded=v=>Math.round(v*100)/100;
  const put=(id,text)=>el(id).textContent=text;
  const vehicleNames=['汽車','機車'];
  const logKey='oil.fillups';
  let vehicle=0,editing=null,rows=[],pendingDelete;
  function logRows(){return rows.filter(r=>r.vehicle===vehicle).sort((a,b)=>b.km-a.km);}
  function storeRows(newRows){
    try{
      // Avoid overwriting another tab's edits.
      const data=JSON.parse(localStorage.getItem(logKey)||'[]');
      if(JSON.stringify(data)!==JSON.stringify(rows)){
        put('journalMsg','其他分頁已更新紀錄，請關閉再重新開啟。');
        return false;
      }
      localStorage.setItem(logKey,JSON.stringify(newRows));
      rows=newRows;
      return true;
    }catch{
      put('journalMsg','瀏覽器無法寫入，本次修改未儲存。');
      return false;
    }
  }
  function fields(r){
    const {valid,volume,amount}=order();
    editing=r?.id;
    pendingDelete=null;
    el('logDate').max=taipeiDate();
    el('logDate').value=r?.date||taipeiDate();
    el('logKm').value=r?.km??'';
    el('logVolume').value=r?.liters??(valid?rounded(volume):'');
    el('logPaid').value=r?.paid??(valid?rounded(amount):'');
    el('logFull').checked=r?.full??true;
    el('cancelFill').hidden=!r;
    put('saveFill',r?'更新紀錄':'儲存紀錄');
    put('logHint',r?'正在編輯 '+r.date+' 的紀錄。':valid?'已帶入首頁試算，請按收據修正公升數與實付金額。':'請按收據填入實際加油量與金額。');
  }
  function renderLog(){
    const records=logRows();
    const {total,km,efficiency,perKm}=FuelMath.logStats(records,taipeiDate().slice(0,7));
    for(const button of el('vehicles').children)button.setAttribute('aria-pressed',+button.dataset.vehicle===vehicle);
    const value=document.createElement('strong');
    value.textContent='本月 '+money.format(total)+' 元';
    el('stats').replaceChildren(value,km?'實測 '+efficiency.toFixed(2)+' km/L · 每公里 '+perKm.toFixed(2)+' 元':'記錄兩次加滿的里程後，這裡會顯示實測油耗。');
    el('exportLog').disabled=!records.length;
    const list=el('entries');
    list.replaceChildren();
    for(const row of records){
      const item=document.createElement('div'),info=document.createElement('div'),title=document.createElement('b');
      item.className='entry';
      title.textContent=row.date+' · '+money.format(row.paid)+' 元';
      info.append(title,document.createElement('br'),money.format(row.km)+' km · '+row.liters+' L · '+(row.full?'加滿':'未滿'));
      const edit=document.createElement('button'),del=document.createElement('button');
      edit.textContent='編輯';
      edit.onclick=()=>{fields(row);put('journalMsg','');renderLog();el('journal').scrollTop=0;};
      del.textContent=pendingDelete===row.id?'確認刪除':'刪除';
      del.onclick=()=>{
        if(pendingDelete!==row.id){
          pendingDelete=row.id;
          renderLog();
          return;
        }
        if(storeRows(rows.filter(r=>r.id!==row.id))){
          if(editing===row.id)fields();
          put('journalMsg','已刪除這筆紀錄。');
          renderLog();
        }
      };
      item.append(info,edit,del);list.append(item);
    }
  }
  function journal(fromBill=false){
    vehicle=(fromBill||memo('ride'))?Number(ride==='bike'):Number(memo('logVehicle')==='1');
    put('journalMsg','');
    try{
      const data=JSON.parse(localStorage.getItem(logKey)||'[]');
      if(!Array.isArray(data))throw Error();
      rows=data;
    }catch{
      rows=[];
      put('journalMsg','無法讀取本機資料，請確認瀏覽器允許儲存。');
    }
    fields();renderLog();
    el('journal').scrollTop=0;
  }
  for(const button of el('vehicles').children)button.onclick=()=>{
    if(+button.dataset.vehicle===vehicle)return;
    vehicle=+button.dataset.vehicle;memo('logVehicle',vehicle);
    fields();put('journalMsg','');renderLog();
  };
  el('fillForm').onsubmit=e=>{
    e.preventDefault();
    const record={
      id:editing||crypto.randomUUID(),vehicle,date:el('logDate').value,
      paid:el('logPaid').valueAsNumber,liters:el('logVolume').valueAsNumber,
      full:el('logFull').checked,km:el('logKm').valueAsNumber
    };
    if(logRows().some(r=>r.id!==editing&&(r.km===record.km||
      (r.date<record.date&&r.km>record.km)||(r.date>record.date&&r.km<record.km)))){
      put('journalMsg','請確認累計里程沒有重複，並隨日期遞增。');
      return;
    }
    if(!storeRows([...rows.filter(r=>r.id!==editing),record]))return;
    put('journalMsg',editing?'已更新紀錄。':'已儲存在此瀏覽器。');
    fields();renderLog();
  };
  el('cancelFill').onclick=()=>{fields();put('journalMsg','');renderLog();};
  el('exportLog').onclick=()=>downloadCSV('加油紀錄-'+vehicleNames[vehicle],[
    ['日期','車輛','累計里程 km','加油量 L','實付金額 NT$','加滿'],
    ...logRows().map(r=>[r.date,vehicleNames[vehicle],r.km,r.liters,r.paid,r.full?'是':'否'])
  ]);

  function estimate(){
    const {price}=order();
    el('discount').max=price;
    const inputs=['fillVolume','discount','extraKm','routeEff'].map(el);
    if(!inputs.every(input=>input.validity.valid)){
      put('net','請檢查輸入值');put('breakEven','');
      put('routeCalc','請輸入正確的加油量及油耗，單價差與距離可為零，價差不可超過單價。');
      return;
    }
    const {net,limit,saving,fuelCost}=FuelMath.detour(price,...inputs.map(input=>input.valueAsNumber));
    put('net',Math.abs(net)<.005?'剛好打平':(net>0?'扣掉油錢，省 ':'繞路反而多花 ')+money.format(Math.abs(net))+' 元');
    put('breakEven','多走約 '+money.format(limit)+' 公里，折扣就會被油錢抵消。');
    put('routeCalc','加油省 '+money.format(saving)+' 元，繞路消耗約 '+money.format(fuelCost)+' 元。');
  }
  el('detour').oninput=estimate;
  function detour(){
    const {price,volume,valid,grade}=order();
    put('routeGrade',suppliers[supplier]+' '+grade+' · 以每公升 '+price.toFixed(1)+' 元試算');
    el('fillVolume').value=valid?rounded(volume):'';
    el('routeEff').value=el('eff').value;
    estimate();
  }

  // Paint a static copy of the same SVG into the share card. No maps, personal
  // records or external resources are embedded in the exported image.
  async function artwork(scene,cover=false){
    const svg=scene.cloneNode(true);
    svg.setAttribute('xmlns','http://www.w3.org/2000/svg');
    if(scene.classList.contains('stationScene')){
      const colors=getComputedStyle(scene);
      for(const key of ['sky','haze','sunset','ridge','far','near','sea','deep','street','glass','beam'])
        svg.style.setProperty('--'+key,colors.getPropertyValue('--'+key));
      const theme=document.documentElement.dataset.theme;
      svg.querySelectorAll(theme==='dark'?'.day':'.night').forEach(n=>n.remove());
    }else{
      const colors=getComputedStyle(scene);
      for(const key of ['hillBack','hillFront','town','shrub'])
        svg.style.setProperty('--'+key,colors.getPropertyValue('--'+key));
      svg.querySelector(document.documentElement.dataset.theme==='dark'?'.day':'.night').remove();
      svg.querySelector('.gleam').remove();
      if(cover){
        svg.querySelector('#pumpGrade').textContent='加油';
        svg.querySelector('#pumpPrice').outerHTML='<use href="#fuelDrop" transform="translate(156 182)" fill="#ffcb51"/>';
      }
    }
    const image=new Image();
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await image.decode();
    return image;
  }
  async function drawCard(cover=false,style='station'){
    const canvas=document.createElement('canvas');
    canvas.width=1200;canvas.height=cover?630:820;
    const ctx=canvas.getContext('2d');
    const label=(text,x,y,size,color,weight=700)=>{
      ctx.fillStyle=color;ctx.font=weight+' '+size+'px "PingFang TC","Microsoft JhengHei",system-ui,sans-serif';
      ctx.fillText(text,x,y,y<=305&&x<150?575:1200-x);
    };
    const dark=document.documentElement.dataset.theme==='dark';
    const ink=cssv('--ink'),sub=cssv('--sub'),accent=cssv('--brand');
    ctx.fillStyle=cssv('--card');ctx.fillRect(0,0,1200,canvas.height);
    const icon=document.querySelector('.wordmark img');
    const title=cover?'下週油價怎麼走？':el('headline').textContent;
    if(!cover&&style==='coast'){
      ctx.drawImage(await artwork(document.querySelector('.stationScene')),0,0,1200,288);
      const shade=ctx.createLinearGradient(0,0,720,0);
      shade.addColorStop(0,'#312213');shade.addColorStop(.48,'#312213ef');shade.addColorStop(1,'#31221300');
      ctx.fillStyle=shade;ctx.fillRect(0,0,720,288);
      label(el('newsTag').textContent,112,70,32,'#ffd08a');
      label(title,45,163,title.length>8?50:64,'#fff',800);
      label('台灣油價預測',46,231,31,'#fff2dc',500);
    }else{
      const bg=ctx.createLinearGradient(0,0,0,canvas.height);
      bg.addColorStop(0,dark?'#100f0e':'#fff');
      bg.addColorStop(.38,dark?'#382b1f':'#fff1dd');
      bg.addColorStop(1,cssv('--bg'));
      ctx.fillStyle=bg;ctx.fillRect(0,0,1200,cover?630:288);
      try{
        const scene=await artwork(document.querySelector('.forecourt'),cover);
        ctx.drawImage(scene,cover?475:526,cover?94:6,cover?740:675,cover?294:268);
      }catch{/* Public prices remain legible even if the picture cannot be decoded. */}
      label('台灣油價預測',111,70,34,ink);
      label(title,45,cover?235:165,title.length>8?44:56,ink);
      label(cover?'中油與台塑汽柴油牌價':el('newsTag').textContent,47,cover?305:225,32,accent,600);
    }
    if(icon.complete&&icon.naturalWidth)ctx.drawImage(icon,40,19,64,64);
    if(cover){
      label('附近加油站   ·   加油優惠   ·   油費試算',48,493,36,sub,500);
      label('oil-price.sectools.tw',48,572,32,accent);
    }else{
      label(book.rates.date+' 起各油品參考牌價',45,370,39,ink);
      label('元／公升',1015,369,29,sub,500);
      const cols=[45,287,522,755,969];
      const colors=[sub,cssv('--g92'),cssv('--g95'),cssv('--g98'),cssv('--gd')];
      ['','92 無鉛','95 系列','98 無鉛','超級柴油'].forEach((t,i)=>label(t,cols[i],452,33,colors[i],600));
      for(const [prefix,y] of [['A',544],['B',647]]){
        label(suppliers[prefix],45,y,41,ink);
        ['92','95','98','d'].forEach((k,i)=>label(book.rates[prefix+k]?.toFixed(1)??'—',cols[i+1],y,55,ink,600));
      }
      ctx.fillStyle=cssv('--line');ctx.fillRect(42,583,1115,2);
      label('實際售價以各站為準',45,756,27,sub,500);
      label('oil-price.sectools.tw',800,756,32,accent);
    }
    return canvas;
  }
  let blobURL,quoteText,revision=0;
  const styles=el('posterStyle');
  for(const choice of styles.children)choice.onclick=()=>{
    for(const option of styles.children)option.setAttribute('aria-pressed',option===choice);
    poster();
  };
  async function poster(){
    const request=++revision;
    const save=el('downloadPic'),share=el('sharePic'),preview=el('preview');
    save.hidden=share.hidden=preview.hidden=true;
    put('posterMsg','正在繪製油價圖…');
    const {rates}=book;
    const text=[el('newsTag').textContent+' · '+el('headline').textContent,rates.date+' 起（元／公升）'];
    for(const prefix of ['A','B'])if(rates[prefix+'95'])
      text.push(suppliers[prefix]+' '+['92','95','98','d'].map(k=>gradeName(k,prefix)+' '+rates[prefix+k].toFixed(1)).join('、'));
    quoteText=text.join('\n')+'\n'+SHARE_URL;
    try{
      const style=styles.querySelector('[aria-pressed="true"]').dataset.style;
      const canvas=await drawCard(false,style);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve));
      if(request!==revision)return;
      const file=new File([blob],'台灣油價-'+rates.date.replaceAll('/','')+'.png',{type:'image/png'});
      if(blobURL)URL.revokeObjectURL(blobURL);
      blobURL=URL.createObjectURL(blob);
      save.href=preview.src=blobURL;save.download=file.name;
      save.hidden=preview.hidden=false;
      put('posterMsg','圖片只包含公開牌價與調價資訊。');
      if(navigator.canShare?.({files:[file]})){
        share.hidden=false;
        share.onclick=async()=>{
          try{await navigator.share({files:[file]});}
          catch(e){if(e.name!=='AbortError')put('posterMsg','無法分享，請先下載圖片。');}
        };
      }
    }catch{if(request===revision)put('posterMsg','無法產生圖片，仍可複製油價文字。');}
  }
  el('copyQuote').onclick=async()=>{
    try{await navigator.clipboard.writeText(quoteText);put('posterMsg','已複製油價與查詢連結。');}
    catch{put('posterMsg',quoteText);}
  };
  return {detour,journal,poster,drawCard};
})();

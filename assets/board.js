const SHARE_URL=document.querySelector('link[rel=canonical]').href;
const SHARE_TEXT='台灣油價預測 · 中油與台塑牌價、加油站地圖和油耗紀錄';
const DIV=10;
const FUEL={p95:{v:'--g95',n:'95 無鉛'},p92:{v:'--g92',n:'92 無鉛'},p98:{v:'--g98',n:'98 無鉛'},pd:{v:'--gd',n:'超級柴油'}};
const cssv=n=>getComputedStyle(document.body).getPropertyValue(n).trim();
function fmtDate(y){return '20'+y.slice(0,2)+'/'+y.slice(2,4)+'/'+y.slice(4,6);}
let DATA, histChart, crudeChart;

document.addEventListener('themechange',recolorCharts);

/* ---------- share ---------- */
function share(kind){
  const u=encodeURIComponent(SHARE_URL), t=encodeURIComponent(SHARE_TEXT);
  let url='';
  if(kind==='line') url='https://social-plugins.line.me/lineit/share?url='+u;
  else if(kind==='fb') url='https://www.facebook.com/sharer/sharer.php?u='+u;
  else if(kind==='x') url='https://twitter.com/intent/tweet?text='+t+'&url='+u;
  if(url) window.open(url,'_blank','noopener,width=600,height=520');
}
function copyLink(){
  const done=()=>toast('已複製連結');
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(SHARE_URL).then(done).catch(fallback);}
  else fallback();
  function fallback(){const i=document.createElement('input');i.value=SHARE_URL;document.body.appendChild(i);i.select();try{document.execCommand('copy');}catch(e){}i.remove();done();}
}
let toastT;
function toast(msg){const el=document.getElementById('toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('show'),1800);}

/* ---------- data ---------- */
const byId=id=>document.getElementById(id);
const fuels=[...document.querySelectorAll('.fuel')];
const money=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});
const liters=byId('liters'), cash=byId('cash');
const taipeiDate=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
const suppliers={A:'中油',B:'台塑'};
const gradeName=(key,supplier)=>key==='95'&&supplier==='B'?'95+ 無鉛':FUEL['p'+key].n;
let book,selected=fuels[1],supplier='A',byCash=false,period=12;
const unsaved=new Map();
function memo(k,value){
  if(value===undefined&&unsaved.has(k))return unsaved.get(k);
  try{
    if(value===undefined)return localStorage.getItem('oil.'+k);
    localStorage.setItem('oil.'+k,value);
    unsaved.delete(k);
  }catch{
    if(value!==undefined)unsaved.set(k,String(value));
  }
}

/* ---------- vehicle, pump and calculator ---------- */
const studio=document.querySelector('.studio');
const rideChoice=document.querySelector('.rideChoice');
const rides={
  car:{photo:byId('coupe'),bounds:[0,90,1983,793],pumpX:0,liters:[5,25,40,50],cash:[100,300,500,1000],preset:2},
  bike:{photo:byId('motorbike'),bounds:[290,18,1224,816],pumpX:-292,liters:[3,5,8,12],cash:[100,150,200,300],preset:1}
};
let ride=memo('ride')==='bike'?'bike':'car';
function rideMemo(key,value){
  // Keep existing car preferences intact.
  return memo((ride==='bike'?'bike.':'')+key,value);
}
function positionPump(svg,mode){
  svg.querySelector('.cabinet').setAttribute('transform','translate('+rides[mode].pumpX+' 0)');
  for(const hose of svg.querySelectorAll('[data-scene]')){
    hose.setAttribute('display',hose.dataset.scene===mode?'inline':'none');
  }
}
function lightStudio(){
  const {photo}=rides[ride];
  studio.classList.toggle('ready',photo.complete&&photo.naturalWidth>0);
}
for(const {photo} of Object.values(rides))photo.addEventListener('load',lightStudio,{once:true});
if('IntersectionObserver' in window){
  new IntersectionObserver(([entry])=>studio.classList.toggle('away',!entry.isIntersecting)).observe(studio);
}
function loadRide(){
  const config=rides[ride];
  config.photo.loading='eager';
  studio.dataset.ride=ride;
  for(const {photo} of Object.values(rides))photo.parentElement.hidden=photo!==config.photo;
  positionPump(studio.querySelector('.refueling'),ride);
  lightStudio();
  for(const button of rideChoice.children)button.setAttribute('aria-pressed',button.dataset.ride===ride);
  const style=ride==='bike'?'bike':'studio';
  for(const button of byId('posterStyle').children)button.setAttribute('aria-pressed',button.dataset.style===style);
  document.querySelectorAll('[data-liters]').forEach((button,i)=>{
    button.dataset.liters=config.liters[i];
    button.dataset.cash=config.cash[i];
  });
  byCash=rideMemo('mode')==='cash';
  liters.value=rideMemo('liters')||config.liters[config.preset];
  cash.value=rideMemo('cash')||config.cash[config.preset];
  const fuel=rideMemo('fuel');
  selected=fuels.find(el=>el.dataset.fuel===fuel)||fuels[1];
}
function order(){
  const key=selected.dataset.fuel.slice(1);
  const grade=gradeName(key,supplier);
  const price=book.rates[supplier+key];
  const input=byCash?cash:liters;
  const valid=input.validity.valid&&input.valueAsNumber>0;
  const volume=byCash?cash.valueAsNumber/price:liters.valueAsNumber;
  const amount=byCash?cash.valueAsNumber:price*volume;
  return {key,grade,price,volume,amount,valid};
}
function formatChange(delta){
  return delta===0?'持平':(delta>0?'漲':'降')+Math.abs(delta).toFixed(1)+' 元';
}
function headline(){
  const {rates,next,verified,stale}=book;
  const {key}=order();
  const tag=byId('newsTag');
  const focus=next&&verified&&supplier==='A'?key:'95';
  let text='本週中油牌價',mark='',label='';
  tag.href='https://www2.moeaea.gov.tw/oil111/Gasoline/RetailPrice';
  if(next){
    const delta=+(next['A'+focus]-rates['A'+focus]).toFixed(1);
    label=(verified?'中油已公告':'中油 95 · 本站預估')+' · '+next.date.slice(5)+' 生效';
    tag.href=verified?next.url:'#prediction';
    tag.target=verified?'_blank':'_self';
    const flat=verified&&fuels.every(b=>next[b.dataset.fuel]===rates[b.dataset.fuel]);
    text=flat?'下週油價':verified?'下週 '+(focus==='d'?'柴油':focus+' '):'下週預估';
    mark=formatChange(delta);
  }else{
    label=rates.date.slice(5)+' 起 · '+(stale?'最近一期':'中油已公告');
    text=stale?'最近一期油價':'本週中油牌價';
    if(book.effective)tag.href=rates.url;
  }
  tag.textContent=label;
  const em=document.createElement('em');
  em.textContent=mark;
  byId('headline').replaceChildren(text,em);
  byId('headline').classList.toggle('long',(text+mark).length>7);
}
function calculate(){
  const {rates,next,verified,stale}=book;
  const {key,price,grade,volume,amount,valid}=order();
  const cost=byId('cost'),diff=byId('difference');
  byId('billLabel').textContent=suppliers[supplier]+' · '+grade;
  byId('recordThis').disabled=!valid;
  byId('unit').textContent=byCash?'元':'公升';
  liters.hidden=byCash;cash.hidden=!byCash;
  byId('byLiters').setAttribute('aria-pressed',!byCash);
  byId('byCash').setAttribute('aria-pressed',byCash);
  for(const b of document.querySelectorAll('[data-liters]')){
    const n=byCash?b.dataset.cash:b.dataset.liters;
    b.textContent=n+(byCash?' 元':' L');
    b.setAttribute('aria-pressed',valid&&Number(n)===(byCash?amount:volume));
  }
  diff.textContent=stale?'尚未取得本週牌價，請先確認日期。':next&&!verified?'模型僅預估中油 95，實際以公告為準。':'加油前，先比較兩家牌價。';
  byId('formula').textContent=byId('compare').textContent='';
  if(!valid){
    cost.textContent=byCash?'請輸入 1 至 99,999 元的整數':'請輸入 0.01 至 9,999 公升，最多兩位小數';
    return;
  }
  const main=document.createElement('strong');
  main.textContent=money.format(byCash?volume:amount);
  cost.replaceChildren(byCash?'約 ':'NT$ ',main,byCash?' 公升':'');
  byId('formula').textContent=price.toFixed(1)+' 元／公升 · '+(byCash?'預算 '+money.format(amount)+' 元':'加 '+money.format(volume)+' 公升');
  const other=supplier==='A'?'B':'A';
  const alt=rates[other+key];
  const gap=!alt?0:byCash?volume-amount/alt:(alt-price)*volume;
  byId('compare').textContent=!alt?'台塑同期牌價更新中':gap===0?'中油與台塑此款牌價相同':
    suppliers[supplier]+'比'+suppliers[other]+(byCash?(gap>0?'多加 ':'少加 '):(gap>0?'少付 ':'多付 '))+money.format(Math.abs(gap))+(byCash?' 公升':' 元');
  if(!stale&&next&&supplier==='A'&&next['A'+key]!=null){
    const nextPrice=next['A'+key];
    const change=byCash?amount/nextPrice-volume:(nextPrice-price)*volume;
    const prefix=byCash?money.format(amount)+' 元加'+grade:grade+'加 '+volume+' 公升';
    const context=verified?'':'預估';
    const conclusion=change===0?'兩週都約 '+money.format(byCash?volume:amount)+(byCash?' 公升':' 元'):
      (byCash?(change>0?'多加 ':'少加 '):(change>0?'多付 ':'少付 '))+money.format(Math.abs(change))+(byCash?' 公升':' 元');
    diff.textContent=prefix+'，'+(change===0?'':'下週')+context+conclusion+'。';
  }else if(!stale&&supplier==='B'){
    diff.textContent='台塑'+grade+'每公升 '+price.toFixed(1)+' 元，調價以台塑公告為準。';
  }
  rideMemo(byCash?'cash':'liters',byCash?amount:volume);
}
function selectFuel(button){
  selected=button;
  const key=button.dataset.fuel.slice(1);
  const pump=byId('pumpGrade');
  pump.textContent=key==='d'?'柴油':key==='95'&&supplier==='B'?'95+':key;
  pump.setAttribute('font-size',key==='d'?92:pump.textContent.length===3?106:134);
  for(const el of fuels)el.setAttribute('aria-pressed',el===button);
  rideMemo('fuel',button.dataset.fuel);
  headline();
  calculate();
  if(DATA)updateHistory('p'+key);
}
function applyPrices(d){
  const today=taipeiDate().replaceAll('-','/');
  book=FuelMath.prices(d,today);
  const {rates,stale}=book;
  // The archived comparison remains dated while we wait for Monday's new series.
  if(today>=SNAPSHOT.pred.predDate){
    const date=SNAPSHOT.pred.predDate;
    document.querySelector('#prediction h2').textContent=date+' 油價預測'+(SNAPSHOT.release?'與中油公告':'');
    document.querySelector('.faq summary').textContent=date+' 的油價漲跌如何？';
    document.querySelector('.jump a[href="#prediction"]').textContent='油價預測';
  }
  const available=!!rates.B95;
  if(!available)supplier='A';
  byId('priceHeading').textContent=stale?'最近牌價':'今日油價';
  byId('curDate').parentElement.title=book.effective?'取自中油公告':'取自經濟部能源署';
  byId('curDate').textContent=rates.date;
  if(stale)warn('新一期資料尚未更新，以下費用依 '+rates.date+' 牌價試算。');
  for(const b of byId('suppliers').children){
    b.setAttribute('aria-pressed',b.dataset.supplier===supplier);
    b.disabled=b.dataset.supplier==='B'&&!available;
  }
  for(const el of fuels){
    const key=el.dataset.fuel.slice(1);
    const price=rates[supplier+key];
    el.querySelector('.grade').textContent=gradeName(key,supplier);
    el.querySelector('.price span').textContent=price.toFixed(1);
    const previous=book.effective?d.current['A'+key]*10:d[(supplier==='A'?'p':'b')+key]?.at(-2);
    const delta=(Math.round(price*10)-previous)/10;
    el.querySelector('.change').textContent=previous==null?'':delta===0?'較上期持平':formatChange(delta);
  }
  selectFuel(selected);
}
supplier=memo('supplier')==='B'?'B':'A';
loadRide();
rideChoice.hidden=false;
for(const button of rideChoice.children)button.onclick=()=>{
  if(button.dataset.ride===ride)return;
  ride=button.dataset.ride;
  memo('ride',ride);
  loadRide();
  selectFuel(selected);
};
fuels.forEach(el=>el.onclick=()=>selectFuel(el));
for(const b of byId('suppliers').children)b.onclick=()=>{
  supplier=b.dataset.supplier;
  memo('supplier',supplier);
  applyPrices(DATA||SNAPSHOT);
};
byId('byLiters').onclick=()=>{byCash=false;rideMemo('mode','liters');calculate();};
byId('byCash').onclick=()=>{byCash=true;rideMemo('mode','cash');calculate();};
liters.oninput=cash.oninput=calculate;
document.querySelectorAll('[data-liters]').forEach(el=>el.onclick=()=>{
  if(byCash)cash.value=el.dataset.cash;
  else liters.value=el.dataset.liters;
  calculate();
});
applyPrices(SNAPSHOT);
function warn(message){
  byId('status').hidden=false;
  byId('status').textContent=message;
}
async function loadJson(path){
  const response=await fetch(path+'?week='+SNAPSHOT.current.date.replaceAll('/','')+(SNAPSHOT.release?.published||''),{cache:'no-cache'});
  if(!response.ok) throw Error(path);
  return response.json();
}
loadJson('./data.json').then(d=>{
  if(d.current.date<SNAPSHOT.current.date||!d.b95)throw Error('Older data');
  if(!d.release&&d.pred.predDate===SNAPSHOT.release?.date)d.release=SNAPSHOT.release;
  DATA=d;
  init(d);
}).catch(()=>{
  warn('無法更新資料。試算使用上方日期的牌價，請稍後重新整理。');
  byId('crudeChart').parentNode.textContent='圖表暫時無法載入。';
  byId('history').hidden=true;
  calculate();
});

function init(d){
  wireToggles();
  applyPrices(d);
  const drawCharts=()=>{
    const script=document.createElement('script');
    script.src='https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.min.js';
    script.onload=()=>{buildHist(d);buildCrude(d);};
    script.onerror=()=>{
      for(const box of document.querySelectorAll('.chartbox,.minibox')){
        box.style.height='auto';
        box.textContent='圖表暫時無法載入。';
      }
    };
    document.head.appendChild(script);
  };
  if('IntersectionObserver' in window){
    const whenNear=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting))return;
      whenNear.disconnect();
      drawCharts();
    },{rootMargin:'700px'});
    whenNear.observe(byId('history'));
    whenNear.observe(byId('crudeChart'));
  }else drawCharts();
}

function axisOpts(unitY){
  return {
    x:{ticks:{color:cssv('--tick'),maxTicksLimit:9,autoSkip:true},grid:{color:cssv('--grid')}},
    y:{ticks:{color:cssv('--tick'),callback:v=>unitY?v+unitY:v},grid:{color:cssv('--grid')}}
  };
}
let trend='p95';
const historyKey=k=>(supplier==='A'?'p':'b')+k.slice(1);
function historyRows(d){
  const end=new Date(fmtDate(d.dates.at(-1)).replaceAll('/','-')+'T00:00:00Z');
  const day=end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth()-period+1,0);
  end.setUTCDate(Math.min(day,end.getUTCDate()));
  const start=period?end.getTime():0;
  const values=d[historyKey(trend)];
  return d.dates.map((date,i)=>({x:Date.parse(fmtDate(date).replaceAll('/','-')),y:values[i]/DIV})).filter(v=>v.x>=start);
}
const dateLabel=t=>new Date(t).toISOString().slice(0,10).replaceAll('-','/');
function lookup(){
  const input=byId('pastDate'), target=input.value.replaceAll('-','').slice(2);
  if(!DATA||!input.validity.valid||!target){
    byId('pastQuote').textContent='請選擇資料範圍內的日期';
    return;
  }
  const i=DATA.dates.findLastIndex(d=>d<=target);
  byId('pastQuote').textContent=i<0?'查無此日期資料':fmtDate(DATA.dates[i])+' 起 · '+gradeName(trend.slice(1),supplier)+' '+(DATA[historyKey(trend)][i]/10).toFixed(1)+' 元';
}
function updateHistory(k=trend){
  trend=k;
  byId('chartTitle').textContent=suppliers[supplier]+'歷史油價';
  for(const b of byId('toggles').children){
    b.classList.toggle('on',b.dataset.k===trend);
    b.setAttribute('aria-pressed',b.dataset.k===trend);
    b.textContent=gradeName(b.dataset.k.slice(1),supplier);
  }
  for(const b of byId('periods').children)b.setAttribute('aria-pressed',+b.dataset.months===period);
  const points=historyRows(DATA);
  const v=points.map(p=>p.y);
  byId('chartSummary').textContent=dateLabel(points[0].x)+' 至 '+dateLabel(points.at(-1).x)+' · 最低 '+Math.min(...v).toFixed(1)+' 元 · 最高 '+Math.max(...v).toFixed(1)+' 元';
  lookup();
  if(!histChart)return;
  const color=cssv(FUEL[trend].v);
  histChart.data.datasets=[{label:gradeName(trend.slice(1),supplier),borderColor:color,backgroundColor:color+'15',fill:'start',stepped:'before',data:points}];
  histChart.options.scales=historyAxes();
  histChart.update('none');
}
function historyAxes(){
  const axes=axisOpts(' 元');
  axes.x.type='linear';
  axes.x.bounds='data';
  const series=histChart?.data.datasets[0]?.data;
  if(series?.length>1){
    axes.x.min=series[0].x;
    axes.x.max=series.at(-1).x;
  }
  axes.x.ticks.maxTicksLimit=innerWidth<600?4:8;
  axes.x.ticks.callback=t=>period&&period<=12?dateLabel(t).slice(5):dateLabel(t).slice(0,7);
  axes.y.ticks.precision=1;
  return axes;
}
function buildHist(d){
  histChart=new Chart(byId('histChart'),{
    type:'line',data:{datasets:[]},
    options:{responsive:true,maintainAspectRatio:false,animation:false,interaction:{mode:'index',intersect:false},
      plugins:{legend:{display:false},tooltip:{callbacks:{title:i=>dateLabel(i[0].parsed.x),label:c=>c.dataset.label+' '+c.parsed.y.toFixed(1)+' 元'}}},
      scales:historyAxes(),elements:{point:{radius:0,hoverRadius:4},line:{borderWidth:2.5}}}
  });
  updateHistory();
}
function downloadCSV(name,rows){
  const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download=name+'.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function wireToggles(){
  const date=byId('pastDate');
  date.max=taipeiDate()<DATA.pred.predDate.replaceAll('/','-')?taipeiDate():DATA.current.date.replaceAll('/','-');
  date.value=DATA.current.date.replaceAll('/','-');
  date.oninput=lookup;
  for(const b of byId('periods').children)b.onclick=()=>{period=+b.dataset.months;updateHistory();};
  for(const b of byId('toggles').children)b.onclick=()=>updateHistory(b.dataset.k);
  byId('downloadPrices').onclick=()=>{
    const fields=['p92','p95','p98','pd','b92','b95','b98','bd'];
    downloadCSV('台灣歷史油價-'+DATA.dates.at(-1),[
      ['日期','中油92','中油95','中油98','中油柴油','台塑92','台塑95','台塑98','台塑柴油'],
      ...DATA.dates.map((date,i)=>[fmtDate(date),...fields.map(f=>(DATA[f][i]/10).toFixed(1))])
    ]);
  };
}
function buildCrude(d){
  const labs=d.crudeDaily.map(r=>r[0].slice(0,2)+'/'+r[0].slice(2));
  crudeChart=new Chart(document.getElementById('crudeChart'),{
    type:'line',
    data:{labels:labs,datasets:[
      {label:'杜拜',borderColor:cssv('--g98'),backgroundColor:cssv('--g98')+'22',data:d.crudeDaily.map(r=>r[1]),fill:false},
      {label:'北海布蘭特',borderColor:cssv('--brand'),backgroundColor:cssv('--brand')+'22',data:d.crudeDaily.map(r=>r[2]),fill:false}
    ]},
    options:{responsive:true,maintainAspectRatio:false,interaction:{mode:'index',intersect:false},
      plugins:{legend:{labels:{color:cssv('--sub'),boxWidth:12}},tooltip:{callbacks:{label:c=>c.dataset.label+':'+c.parsed.y.toFixed(2)+' US$'}}},
      scales:axisOpts(''),elements:{point:{radius:0,hoverRadius:4},line:{tension:.2,borderWidth:2}}}
  });
}
function recolorCharts(){
  if(histChart)updateHistory();
  if(crudeChart){
    crudeChart.data.datasets[0].borderColor=cssv('--g98'); crudeChart.data.datasets[0].backgroundColor=cssv('--g98')+'22';
    crudeChart.data.datasets[1].borderColor=cssv('--brand'); crudeChart.data.datasets[1].backgroundColor=cssv('--brand')+'22';
    crudeChart.options.plugins.legend.labels.color=cssv('--sub');
    crudeChart.options.scales=axisOpts(''); crudeChart.update('none');
  }
}

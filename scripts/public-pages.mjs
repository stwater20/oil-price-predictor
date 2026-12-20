// All public pages come from the same price series, immutable forecast and verified release.
export const site='https://oil-price.sectools.tw/';
const brand='台灣油價預測';
const sources={
  retail:'https://www2.moeaea.gov.tw/oil111/Gasoline/RetailPrice',
  crude:'https://www2.moeaea.gov.tw/oil111/CrudeOil/Price',
  cpc:'https://www.cpc.com.tw/News2/26',
  adjustment:'https://vipmbr.cpc.com.tw/mbwebs/showpriceajust.aspx',
  repo:'https://github.com/stwater20/oil-price-predictor'
};
const grades={'92':'92 無鉛','95':'95 無鉛','98':'98 無鉛',d:'超級柴油'};
const one=n=>n.toFixed(1);
const decimal=n=>Number(n.toFixed(2)).toString();
const sign=n=>n>0?'漲':n<0?'跌':'持平';
const delta=n=>sign(n)+(n?' '+one(Math.abs(n))+' 元':'');
const diff=(a,b)=>Math.round((a-b)*10)/10;
const iso=s=>s.replaceAll('/','-');
const time=s=>`<time datetime="${iso(s)}">${s.replaceAll('-','/')}</time>`;
const json=value=>`<script type="application/ld+json">\n${JSON.stringify({'@context':'https://schema.org',...value},null,2).replaceAll('<','\\u003c')}\n</script>`;
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const link=(url,title)=>`<a href="${url}">${title}</a>`;

// Resolve the mark from each document, including when opened directly from disk.
function masthead(prefix=''){
  const home=!prefix;
  const root=home?'':'/';
  const mark=`<a class="wordmark" href="${home?'#top':'/'}"><img src="${prefix}assets/icon.svg?v=roadlight" width="38" height="38" alt="">
    <svg class="roadLight" aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke-linecap="round">
      <path id="centerline" pathLength="100" d="M25.5 60C17.8 44.6 36.4 43 39.8 33C41.8 27.3 39.3 23.2 34 18"/>
      <use href="#centerline" stroke="#ffb900" stroke-opacity=".65" stroke-width="10" style="--trail:23px"/>
      <use href="#centerline" stroke="#ffe262" stroke-width="5" style="--trail:14px"/>
      <use href="#centerline" stroke="white" stroke-width="7" style="--trail:3px"/>
    </svg>
    <span>台灣油價預測</span></a>`;
  return `<header class="${home?'topbar':'mast'}">
  ${home?'<h1 class="brand">'+mark+'</h1>':mark}
  <nav class="jump" aria-label="主要導覽">
    ${link(root+'#prices','今日油價')}${link(root+'#prediction','下週油價預測')}${link(root+'#history','歷史走勢')}${link('/accuracy/','預測紀錄')}
  </nav>
  <div class="${home?'utilities':'actions'}">
    <button type="button" id="themeBtn" aria-label="切換顯示模式" hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true" class="moon"><path d="M20.9 14.2A9.25 9.25 0 0 1 9.8 3.1a9.1 9.1 0 1 0 11.1 11.1Z"/></svg>
      <svg viewBox="0 0 24 24" aria-hidden="true" class="sun"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>
    </button>
    <a class="support" href="https://sectools.tw/support" target="_blank" rel="noopener noreferrer">小額贊助</a>
  </div>
</header>`;
}


function metadata(path,title,description,crumbs=[]){
  const url=site+path;
  const image=site+'og.png?v=roadlight';
  const graph=path?[{'@type':'BreadcrumbList',itemListElement:crumbs.map(([name,p],i)=>({
    '@type':'ListItem',position:i+1,name,item:site+p
  }))}]:[
    {'@type':'WebSite','@id':site+'#website',url:site,name:brand,inLanguage:'zh-Hant-TW'},
    {'@type':'WebApplication','@id':site+'#app',name:brand,url:site,description,
      applicationCategory:'UtilitiesApplication',operatingSystem:'All',
      offers:{'@type':'Offer',price:'0',priceCurrency:'TWD'}}
  ];
  graph.push({'@type':path==='history/'?'CollectionPage':'WebPage',url,name:title,description,
    inLanguage:'zh-Hant-TW',isPartOf:{'@id':site+'#website'}});
  return `<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${url}">
<meta property="og:locale" content="zh_TW">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${brand}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="台灣油價預測與加油站查詢">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escape(title)}">
<meta name="twitter:description" content="${escape(description)}">
<meta name="twitter:image" content="${image}">
${json({'@graph':graph})}`;
}

function table(head,body,caption,attrs=''){
  return `<div class="priceScroll" tabindex="0" role="region" aria-label="${caption}"><table class="priceTable"${attrs?' '+attrs:''}>
<caption>${caption}</caption>
<thead><tr>${head.map(v=>`<th scope="col">${v}</th>`).join('')}</tr></thead>
<tbody>
${body.map(row=>`<tr><th scope="row">${row[0]}</th>${row.slice(1).map(v=>`<td>${v}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>`;
}

export function audit(entries,release){
  const rows=entries.map(e=>{
    const actual=e.actual??(release?.date===e.predDate?release.A95:null);
    const hit=actual!=null&&sign(diff(e.predicted,e.basedOn))===sign(diff(actual,e.basedOn));
    return {...e,actual,hit,error:actual==null?null:Math.abs(diff(actual,e.predicted))};
  }).sort((a,b)=>b.predDate.localeCompare(a.predDate));
  const done=rows.filter(r=>r.actual!=null);
  const hits=done.filter(r=>r.hit).length;
  const flat=done.filter(r=>r.actual===r.basedOn).length;
  const n=done.length;
  const average=fn=>n?(done.reduce((sum,r)=>sum+fn(r),0)/n).toFixed(2):'—';
  return {rows,n,hits,flat,rate:n?Math.round(100*hits/n)+'%':'—',
    mae:average(r=>r.error),baseline:average(r=>Math.abs(r.basedOn-r.actual))};
}
function results(rows,home=false){
  return table(['生效日','前期','預測','實際','誤差','方向'],rows.map(r=>[
    time(r.predDate),one(r.basedOn),one(r.predicted),r.actual==null?'待公告':one(r.actual),
    r.error==null?'—':one(r.error),r.actual==null?'待核對':r.hit?'命中':'未中'
  ]),'中油 95 無鉛預測與實際牌價（元／公升）',home?'id="acc_table"':'');
}

function calculation(p){
  const lines=[
    ['最近 7 筆原油均價（7D3B）',p.thisWeek7D3B.toFixed(2)+' 美元／桶'],
    ['前 7 筆原油均價（7D3B）',p.lastWeek7D3B.toFixed(2)+' 美元／桶'],
    ['均價變動',(p.dUSD>0?'+':'')+p.dUSD.toFixed(2)+' 美元／桶'],
    ['參考匯率',p.fx.toFixed(3)+' 元／美元'],
    ['換算每公升成本變動',p.dTWDL.toFixed(3)+' 元'],
    ['汽油調整反映比例',decimal(100*p.passthrough)+'%'],
    ['四捨五入前的預估變動',p.predDelta.toFixed(2)+' 元']
  ];
  return `<section class="card"><h2>95 無鉛油價預測怎麼算？</h2>
${lines.map(([k,v])=>`<div class="kv"><span>${k}</span><b>${v}</b></div>`).join('\n')}
<p class="note">${p.rawDelta!=null?`原始變動 ${p.rawDelta.toFixed(2)} 元，近 8 期有 ${p.unchanged} 期持平，模型保留 ${decimal(100*p.weight)}% 的變動幅度。`:''}
${link('/method/','查看 7D3B 公式、計算範例與限制')}</p></section>`;
}

export function homeSections(data,history){
  const {current:c,pred:p,release:r}=data;
  const recorded=history.entries.find(e=>e.predDate===p.predDate);
  if(!recorded||recorded.predicted!==p.predictedA95)throw Error('Missing original forecast');
  const made=recorded.madeOn;
  const {rows,hits,n,rate,mae,flat}=audit(history.entries,r);
  const target=r?.A95??p.predictedA95;
  const change=diff(target,c.A95);
  const allFlat=r&&Object.keys(grades).every(key=>r['A'+key]===c['A'+key]);
  const label=r?'中油已公告':'中油 95 · 本站預估';
  const shortDate=p.predDate.slice(5);
  const headline=allFlat?'下週油價':r?'下週 95 ':'下週預估';
  const title='油價預測｜下週油價漲跌、今日中油與台塑汽柴油牌價';
  const news=`${p.predDate} 起，${r?'中油公告':'本站預估中油'} 95 無鉛每公升 ${one(target)} 元，${change?'較前期'+delta(change):'與前期持平'}。`;
  const description=news+'查 92、95、98 無鉛與柴油價格，試算加油費用、比較歷次預測與實際公告，找附近加油站。';
  const changes=Object.keys(grades).map(k=>[
    grades[k],one(c['A'+k]),one(c['B'+k]),r?one(r['A'+k]):k==='95'?one(target):'—'
  ]);
  const tank=change?`${r?'':'估計'}加 5 公升${change>0?'多付':'少付'} ${decimal(Math.abs(change)*5)} 元，加 40 公升${change>0?'多付':'少付'} ${decimal(Math.abs(change)*40)} 元。`:
    `加 5 公升${r?'':'預計'}仍是 ${decimal(5*target)} 元，40 公升約 ${(40*target).toLocaleString('zh-TW')} 元。`;
  const comparison=r?`${time(r.published)} ${link(r.url,'中油公告')}每公升 ${one(r.A95)} 元，${r.A95===p.predictedA95?'與原預測相同':'與原預測相差 '+one(Math.abs(diff(r.A95,p.predictedA95)))+' 元'}。`:
    `目前僅試算中油 95 無鉛，其他油品等待${link(sources.cpc,'中油公告')}。`;
  const questions=[
    ['下週油價會漲還是跌？',news+tank],
    ['中油油價何時公告、何時生效？','中油通常在週末公布下週價格，週一凌晨生效。本站週末核對新聞稿的生效日與四種油價，確認後才會標示「中油已公告」。'],
    ['台塑和中油每公升差多少？',`${c.date} 起，95 系列${c.B95===c.A95?'同為每公升 '+one(c.A95)+' 元':'中油 '+one(c.A95)+' 元、台塑 '+one(c.B95)+' 元'}。超級柴油中油 ${one(c.Ad)} 元、台塑 ${one(c.Bd)} 元，加 40 公升相差 ${decimal(Math.abs(c.Ad-c.Bd)*40)} 元。實際售價以站點為準。`],
    ['為什麼油價預測和公告不同？',`本站依原油和匯率試算，未完整計入平穩措施、亞鄰最低價及稅費。已核對的 ${n} 期中，95 無鉛每公升平均絕對誤差為 ${mae} 元。${link('/accuracy/','逐期查看預測與實際價格')}。`]
  ];
  return {
    metadata:metadata('',title,description),
    masthead:masthead(),
    lead:`<a id="newsTag" href="${r?r.url:'#prediction'}"${r?' target="_blank" rel="noopener"':''}>${label} · ${shortDate} 生效</a>
<h2 id="headline"${(headline+delta(change)).length>7?' class="long"':''}>${headline}<em>${delta(change)}</em></h2>
<p id="difference" aria-live="polite">${r?'中油公告':'本站預估'} 95 無鉛每公升 ${one(target)} 元。</p>`,
    forecast:`<section class="card weekly" id="prediction">
<div><h2>下週油價預測${r?'與中油公告':''}</h2>
<p><strong>${news}</strong>${tank}</p>
<p class="meta">${time(made)} 本站原預測 95 無鉛每公升 ${one(p.predictedA95)} 元。${comparison}</p>
<p class="resourceLinks">${link('/method/','預測方法')} ${link('/accuracy/','預測準確度')} ${link(sources.retail,'能源署牌價')}</p></div>
${table(['油品','中油','台塑',shortDate+(r?' 公告':' 預估')],changes,`${c.date} 起參考牌價與下一期中油價格（元／公升）`)}
</section>`,
    math:calculation(p),
    review:`<section class="card review" id="accuracy">
<div class="sectionTitle"><h2>95 無鉛油價預測準確度</h2>${link('/accuracy/','完整紀錄與誤差分析')}</div>
<p>已核對 ${n} 期，漲跌方向命中 ${hits} 期（${rate}），每公升平均絕對誤差 ${mae} 元。同期實際持平 ${flat} 期。</p>
<details><summary>查看最近 8 期預測紀錄</summary>${results(rows.slice(0,8),true)}</details></section>`,
    answers:`<section class="card faq" style="margin-bottom:16px">
<h2>油價預測常見問題</h2>
${questions.map(([q,a],i)=>`<details${i?'':' open'}><summary>${q}</summary><p>${a}</p></details>`).join('\n')}
</section>`
  };
}

function article({path,title,summary,heading,body,trail=[]}){
  const crumbs=[[brand,''],...trail,[heading,path]];
  const prefix='../'.repeat(path.split('/').filter(Boolean).length);
  return `<!doctype html>
<html lang="zh-Hant-TW" class="reading">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="index,follow,max-image-preview:large">
${metadata(path,title,summary,crumbs)}
<link rel="icon" href="${prefix}assets/icon.svg?v=roadlight" type="image/svg+xml">
<link rel="apple-touch-icon" href="${prefix}assets/icon-192.png?v=roadlight">
<link rel="stylesheet" href="${prefix}assets/reading.css?v=roadlight">
<script defer src="${prefix}assets/reading.js?v=roadlight"></script>
</head>
<body>
${masthead(prefix)}
<main>
<nav aria-label="網站階層">${crumbs.map(([name,p],i)=>i===crumbs.length-1?`<span aria-current="page">${name}</span>`:link('/'+p,name)).join(' ／ ')}</nav>
<header class="intro"><h1>${heading}</h1><p>${summary}</p></header>
${body}
</main>
<footer>
<nav aria-label="更多油價資訊">${link('/','下週油價預測')} ${link('/#prices','今日油價試算')} ${link('/history/','歷年油價')} ${link('/accuracy/','預測準確度')} ${link('/method/','預測方法')}</nav>
<p>本站為個人製作，實際售價請以各站公告為準。 ${link(sources.repo,'GitHub 原始碼')}</p>
</footer>
</body>
</html>
`;
}

function accuracyPage(history,release,availableYears){
  const {rows,n,hits,flat,mae,rate,baseline}=audit(history.entries,release);
  const done=rows.filter(r=>r.actual!=null);
  const busy=done.filter(r=>r.actual!==r.basedOn);
  const within=done.filter(r=>r.error<=0.2).length;
  const blocks=[['實際上漲',1],['實際下跌',-1],['實際持平',0]].map(([name,s])=>{
    const part=done.filter(r=>Math.sign(r.actual-r.basedOn)===s);
    const correct=part.filter(r=>r.hit).length;
    return [name,part.length,correct,part.length?Math.round(100*correct/part.length)+'%':'—'];
  });
  const years=[...new Set(rows.map(r=>r.predDate.slice(0,4)))];
  return article({path:'accuracy/',heading:'油價預測準確度',title:'油價預測準確度｜中油 95 無鉛歷次預測、實價與誤差',
    summary:`本站從 ${rows.at(-1).predDate} 生效週開始記錄中油 95 無鉛預測。已核對 ${n} 期，漲跌方向命中 ${hits} 期（${rate}），平均每公升誤差 ${mae} 元。`,
    body:`<section><h2>價格有變動的時候，預測準嗎？</h2>
<p>實際有調價的 ${busy.length} 期中，模型判對方向 ${busy.filter(r=>r.hit).length} 期。其餘 ${flat} 期油價持平。把這兩種情況分開看，可以知道模型遇到漲跌時的表現。</p>
${table(['公告結果','期數','方向命中','命中率'],blocks,'按實際漲、跌、持平分類')}
<p>若每期都沿用前期牌價，方向會命中 ${flat} 期，平均每公升誤差 ${baseline} 元。本站模型在同一批資料的平均誤差為 ${mae} 元，其中 ${within} 期在 0.2 元以內。</p>
<p>以 40 公升換算，平均絕對誤差相當於每次約 ${n?decimal(done.reduce((s,r)=>s+r.error,0)*40/n):'—'} 元。這是過往結果，無法保證下一期的誤差。</p></section>
<section><h2>逐期查核</h2>
<p>每期只採用首次發布的預測，週末用中油公告核對，週一再以能源署資料回填。尚未公告的期數不計入統計。${release?link(release.url,release.date+' 生效的中油公告'):''}</p>
${years.map(y=>`<h3>${y} 年</h3>${results(rows.filter(r=>r.predDate.startsWith(y)))}
${availableYears.includes(y)?link('/history/'+y+'/',y+' 年中油與台塑油價表'):''}`).join('\n')}</section>
<section><h2>計算與查證方式</h2>
<p>預測與實價都先和前一期比較，兩者同漲、同跌或同為持平才算命中。將每期預測與實價的差額取絕對值，加總後除以已核對期數，即為平均絕對誤差。</p>
<p>2026/12/28 生效週起加入分段緩漲與近期持平權重，這份紀錄保留各期當時版本的結果。${link('/method/','查看模型與限制')}，或查閱${link(sources.repo+'/commits/main/history.json','歷次預測資料變更紀錄')}。</p></section>`});
}

function methodPage(d,record){
  const p=d.pred;
  return article({path:'method/',heading:'下週油價怎麼算？',title:'油價預測怎麼算？7D3B、匯率與中油調價機制｜台灣油價預測',
    summary:'用實際數據拆解一公升汽油的成本變動，了解杜拜原油、北海布蘭特與匯率如何影響本站的 95 無鉛油價預測。',
    body:`<section><h2>7D3B 是什麼？</h2>
<p>7D3B 把杜拜原油價格乘以 70%，加上北海布蘭特價格的 30%。兩種價格都以美元／桶計。只看其中一種原油的單日漲跌，無法代表這項指標的週均變化。</p>
<p>本站取能源署最近 14 筆兩種原油都有價格的資料，每 7 筆一組，計算兩組均價差。這是本站的取樣方式，與中油實際計價期間可能不同。</p></section>
<section><h2>${p.predDate} 生效週的試算範例</h2>
<p>這筆預測記錄於 ${time(record.madeOn)}，當時中油 95 無鉛為每公升 ${one(p.currentA95)} 元。</p>
<ol>
<li><strong>算每桶差額。</strong> 最近 7 筆均價為 ${p.thisWeek7D3B.toFixed(2)} 美元，前 7 筆均價為 ${p.lastWeek7D3B.toFixed(2)} 美元，每桶相差 ${p.dUSD.toFixed(2)} 美元。</li>
<li><strong>換成新台幣。</strong> 用資料中的有效匯率均值 ${p.fx.toFixed(3)} 換算，再除以每桶 158.987 公升，每公升成本變化約 ${p.dTWDL.toFixed(3)} 元。</li>
<li><strong>估算零售價。</strong> 本站假設汽油反映成本變動的 ${decimal(p.passthrough*100)}%。${p.rawDelta!=null?`原始變動為 ${p.rawDelta.toFixed(2)} 元，近 8 期有 ${p.unchanged} 期持平，保留 ${decimal(p.weight*100)}% 的調整幅度。`:''}加回前期牌價，取至小數一位，預測為每公升 ${one(p.predictedA95)} 元。</li>
</ol>
<p>上列中間值經四捨五入。${d.release?`${link(d.release.url,'中油公告')}結果為每公升 ${one(d.release.A95)} 元，與試算差 ${one(Math.abs(diff(d.release.A95,p.predictedA95)))} 元。`:'本期仍待中油公告。'}</p></section>
<section><h2>為何國際油價變動，台灣油價可能持平？</h2>
<p>實際調價還會受亞鄰最低價、平穩措施及稅費影響。本站從 2026/12/28 生效週起，把上漲幅度分段計算。每公升 32.5 元以下的漲幅全數計入，32.5 至 35 元的部分計入 75%，35 至 37.5 元計入 50%，超過 37.5 元的部分計入 25%。</p>
<p>最近 8 次變動若至少 6 次持平，模型再將漲跌額乘以有調價的期數占比。例如有 6 次持平，就保留四分之一的變動幅度。這是本站的簡化假設，尚未證實能改善預測。${link('/accuracy/','查看各期預測誤差')}。</p></section>
<section><h2>資料來源與更新時間</h2>
<p>本站由 ${link('https://github.com/stwater20','stwater20')} 維護。每週一更新能源署資料並產生下一期試算。週六及週日下午和晚間查核中油新聞稿，需同時確認生效日和四種牌價才採用。週末公告會更新預測結果和誤差統計，原始預測會保留。</p>
<ul><li>經濟部能源署　${link(sources.crude,'國際原油價格與匯率')}、${link(sources.retail,'汽柴油參考零售價')}</li>
<li>台灣中油　${link(sources.adjustment,'調價計算表')}、${link(sources.cpc,'新聞稿')}</li>
<li>公開程式　${link(sources.repo+'/blob/main/fetch-data.mjs','取樣與換算')}、${link(sources.repo+'/blob/main/scripts/forecast.mjs','預測公式')}、${link(sources.repo+'/issues','回報資料問題')}</li></ul></section>`});
}

const day=86400000;
const asDay=date=>Date.parse(iso(date))/day;
const dateOf=days=>new Date(days*day).toISOString().slice(0,10);

// Weight by calendar days. A December quote can carry into January.
export function annualSeries(d){
  const records=d.dates.map((stamp,i)=>({
    from:asDay('20'+stamp.slice(0,2)+'-'+stamp.slice(2,4)+'-'+stamp.slice(4)),i
  }));
  const first=records[0].from,last=records.at(-1).from;
  const result=[];
  for(let yr=+dateOf(first).slice(0,4);yr<=+dateOf(last).slice(0,4);yr++){
    const start=Math.max(first,asDay(yr+'-01-01'));
    const end=Math.min(last+1,asDay((yr+1)+'-01-01'));
    const spans=[];
    for(const {from,i} of records){
      const begin=Math.max(from,start);
      const until=Math.min(end,records[i+1]?.from??end);
      if(begin<until)spans.push({begin,until,days:until-begin,from,i});
    }
    const metrics=key=>{
      const values=spans.map(s=>d[key][s.i]/10);
      const min=Math.min(...values),max=Math.max(...values);
      const mean=spans.reduce((sum,s,i)=>sum+s.days*values[i],0)/(end-start);
      return {min,max,mean,low:dateOf(spans[values.indexOf(min)].begin),high:dateOf(spans[values.indexOf(max)].begin)};
    };
    result.unshift({yr,start,end,spans,cpc:metrics('p95'),fp:metrics('b95'),diesel:metrics('pd')});
  }
  return result;
}
const yearPath=y=>'history/'+y+'/';
function archivePage(years){
  const latest=years[0].yr;
  const rows=years.map(({yr,cpc,fp,diesel})=>[
    link('/'+yearPath(yr),yr+' 年'),cpc.mean.toFixed(2),fp.mean.toFixed(2),diesel.mean.toFixed(2),
    one(cpc.min)+' 至 '+one(cpc.max)
  ]);
  const best=years.reduce((a,b)=>a.cpc.max>=b.cpc.max?a:b);
  const cheapest=years.reduce((a,b)=>a.cpc.min<=b.cpc.min?a:b);
  return article({path:'history/',heading:'台灣歷史油價查詢',title:`歷史油價查詢｜2002 至 ${latest} 年中油、台塑歷年汽柴油價格`,
    summary:`選擇年份查詢 92、95、98 無鉛及超級柴油每次調價後的參考牌價。資料從 2002/06/01 至 ${dateOf(years[0].end-1).replaceAll('-','/')}，以元／公升表示。`,
    body:`<section><h2>中油 95 無鉛歷史最高與最低價</h2>
<p>這段期間內，最高價為每公升 ${one(best.cpc.max)} 元，出現在 ${link('/'+yearPath(best.yr),best.yr+' 年')}。最低價為 ${one(cheapest.cpc.min)} 元，出現在 ${link('/'+yearPath(cheapest.yr),cheapest.yr+' 年')}。同樣加 40 公升，兩者相差 ${decimal(40*(best.cpc.max-cheapest.cpc.min))} 元。</p>
<p>${link('/#history','用走勢圖查指定日期或下載完整 CSV')}　${link('/#prediction','看最新油價預測與公告')}</p></section>
<section><h2>汽柴油年度平均價格</h2>
<p>每筆牌價依適用天數加權，年初沿用前一年最後生效的價格。2002 年與最新年度只計已收錄的日期。各年度均價未扣除加油優惠。</p>
${table(['年度','中油 95','台塑 95 系列','中油柴油','中油 95 範圍'],rows,'點選年份查看兩家供油商各油品明細')}
<p>原始資料來自${link(sources.retail,'經濟部能源署汽柴油參考零售價')}。各站實際售價可能不同。</p></section>`});
}
function yearPage(year,d,years){
  const {yr,spans,start,end,cpc,fp}=year;
  const quote=(key,s)=>one(d[key][s.i]/10);
  const startLabel=dateOf(start).replaceAll('-','/'),endLabel=dateOf(end-1).replaceAll('-','/');
  const dates=spans.filter(s=>s.from>=start).length;
  const ticks=spans.map(s=>[
    dateOf(s.begin).slice(5).replace('-','/')+(s.from<start?' 沿用':''),
    ...Object.keys(grades).map(k=>{
      const a=quote('p'+k,s),b=quote('b'+k,s);
      return a===b?a:`${a}<br><span class="alternate">${b}</span>`;
    })
  ]);
  const related=[yr-1,yr+1].filter(y=>years.some(r=>r.yr===y)).map(y=>link('/'+yearPath(y),y+' 年油價')).join('　');
  const priceRange=Math.max(cpc.max-cpc.min,.1);
  const path=spans.map(s=>{
    const x=Math.round(840*(s.until-start)/(end-start));
    const y=120-Math.round((d.p95[s.i]/10-cpc.min)*108/priceRange);
    return (s.begin===start?'M0 ':'V')+y+'H'+x;
  }).join('');
  return article({path:yearPath(yr),trail:[['歷年油價','history/']],heading:yr+' 年台灣油價',
    title:yr+' 年油價表｜中油與台塑 92、95、98 汽油及柴油歷史價格',
    summary:`${startLabel} 至 ${endLabel}，中油 95 無鉛平均每公升 ${cpc.mean.toFixed(2)} 元，台塑 95 系列平均 ${fp.mean.toFixed(2)} 元。這段期間共收錄 ${dates} 筆牌價紀錄。`,
    body:`<section><h2>${yr} 年中油 95 無鉛走勢</h2>
<p>期間最高 ${one(cpc.max)} 元（${cpc.high.slice(5).replace('-','/')}），最低 ${one(cpc.min)} 元（${cpc.low.slice(5).replace('-','/')}）。同樣加滿 40 公升，最高與最低價相差 ${decimal((cpc.max-cpc.min)*40)} 元。</p>
<figure><svg viewBox="0 0 840 136" role="img" aria-label="${yr} 年中油 95 無鉛，期初 ${quote('p95',spans[0])} 元，期末 ${quote('p95',spans.at(-1))} 元">
<path fill="currentColor" opacity=".1" d="${path}V136H0Z"/>
<path fill="none" stroke="currentColor" stroke-width="3" d="${path}"/></svg>
<figcaption><span>${startLabel}　${quote('p95',spans[0])} 元</span><span>${endLabel}　${quote('p95',spans.at(-1))} 元</span></figcaption></figure>
<p>均價依每筆牌價在此期間的適用天數加權，最高與最低價標示期間內首次出現日期。</p></section>
<section><h2>${yr} 年各油品參考牌價</h2>
<p>兩家同價時只顯示一個數字。若價格不同，第一行是中油，<span class="alternate">第二行是台塑</span>。${spans[0].from<start?'「沿用」代表年初仍適用上一期牌價。':''}</p>
${table(['日期','92','95 系列','98','柴油'],ticks,'中油與台塑汽柴油價格（元／公升）')}
<p>資料來源為${link(sources.retail,'經濟部能源署')}。${link('/#history','查詢指定日期與下載完整 CSV')}。</p></section>
<nav class="related" aria-label="相鄰年度">${related}　${link('/history/','歷年均價比較')}</nav>`});
}
export function extraPages(d,history){
  const years=annualSeries(d);
  const pages=new Map([
    ['history/',archivePage(years)],
    ['accuracy/',accuracyPage(history,d.release,years.map(y=>String(y.yr)))],
    ['method/',methodPage(d,history.entries.find(e=>e.predDate===d.pred.predDate))]
  ]);
  for(const year of years)pages.set(yearPath(year.yr),yearPage(year,d,years));
  return pages;
}

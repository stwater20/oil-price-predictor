import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {annualSeries,extraPages,homeSections,audit,site} from './public-pages.mjs';
import {forecast} from './forecast.mjs';
import {retailSeries} from './retail.mjs';
import {announcement} from './bulletin.mjs';
import math from '../assets/fuel-math.js';

const load=name=>JSON.parse(readFileSync(name+'.json','utf8'));

test('increases cross marginal thresholds, decreases stay unadjusted',()=>{
  assert.equal(forecast([32],6).predDelta,3.75);
  assert.equal(forecast([36],-1).predDelta,-1);
  assert.equal(forecast([38],1).predDelta,.25);
  assert.throws(()=>forecast([],1));
});
test('persistent flat regime preserves the raw estimate',()=>{
  const p=forecast(Array(9).fill(32.7),-.72);
  assert.equal(p.predictedA95,32.7);
  assert.equal(p.rawDelta,-.72);
  assert.equal(forecast([30,30,31,31,31,31,31,32,32],1).weight,.25);
});
test('public snapshots match current prices and the recorded prediction',()=>{
  const d=load('data');
  const html=readFileSync('index.html','utf8');
  for(const key of ['92','95','98','d'])
    assert.ok(html.includes('<span id="c'+key+'">'+d.current['A'+key].toFixed(1)+'</span>'));
  for(const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(match[1]);
  assert.equal(load('history').entries.find(e=>e.predDate===d.pred.predDate).predicted,d.pred.predictedA95);
});
test('map and vehicle catalogs contain usable records',()=>{
  const {rows}=load('stations');
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
  assert.ok(rows.every(r=>r.coords.every(Number.isFinite)&&r.fuels.length&&r.name));
  assert.ok(rows.some(s=>s.coffee&&s.wash));
  for(const type of [0,1]) assert.ok(load('vehicles').rows.some(r=>r[1]===type&&r[4]>0));
});
test('Formosa supplier directory keeps brands, services and geocoding separate',()=>{
  const {rows}=load('formosa');
  assert.equal(new Set(rows.map(s=>s.id)).size,rows.length);
  assert.ok(rows.filter(s=>s.coords).length>=490);
  for(const s of rows){
    assert.ok(s.id.startsWith('fp-')&&s.name&&s.address);
    assert.ok(['npc','taiya','ftc','other'].includes(s.brand));
    if(s.brand==='other')assert.ok(!s.self&&!s.wash);
    if(s.coords===null)continue;
    assert.ok(['門牌','OSM','全國'].includes(s.source));
    const [lat,lon]=s.coords;
    assert.ok(Number.isFinite(lat)&&lat>21.8&&lat<26);
    assert.ok(Number.isFinite(lon)&&lon>119&&lon<122.1);
  }
  for(const brand of ['npc','taiya','ftc']){
    const sites=rows.filter(s=>s.brand===brand);
    assert.ok(sites.length>=90);
    assert.ok(sites.some(s=>s.self&&s.wash&&s.fuels.includes('無鉛98')));
    assert.ok(sites.some(s=>s.hours==='00:00-24:00'));
  }
});

test('dual-supplier history matches both prices, in strict date order',()=>{
  const d=load('data');
  assert.ok(d.dates.length>950);
  assert.ok(d.dates.every((v,i)=>!i||v>d.dates[i-1]));
  for(const key of ['92','95','98','d']){
    for(const [prefix,code] of [['A','p'],['B','b']]){
      const values=d[code+key];
      assert.equal(values.length,d.dates.length);
      assert.equal(values.at(-1)/10,d.current[prefix+key]);
    }
  }
  const html=readFileSync('index.html','utf8');
  const copy=JSON.parse(html.split('/*quote*/')[1].split('/*endquote*/')[0]);
  assert.deepEqual(copy.current,d.current);
  assert.deepEqual(copy.release,d.release);
  assert.equal(copy.pred.predictedA95,d.pred.predictedA95);
  const r={Date:'2026/12/14',A92:31,A95:32,A98:33,Achai:29,B92:31,B95:32,B98:33,Bchai:28.8};
  const series=retailSeries([r,r,{...r,Date:'2026/12/21'}],r.Date);
  assert.deepEqual(series.bd,[288]);
  assert.throws(()=>retailSeries([r,{...r,B95:36}],r.Date));
});
test('only a complete dated CPC announcement can supersede a forecast',()=>{
  const date='2026/12/21';
  const raw={'@type':'NewsArticle',datePublished:'2026-12-19T14:58:22+08:00',headline:'汽柴油 12/21-12/27',
    url:'https://www.cpc.com.tw/News_Content/26/54779',
    description:'92無鉛汽油每公升31.2元、95無鉛汽油每公升32.7元、98無鉛汽油每公升34.7元、超級柴油每公升29.9元。'};
  const release=announcement(raw,date);
  assert.equal(release.Ad,29.9);
  assert.equal(announcement({...raw,description:raw.description.slice(0,30)},date),undefined);
  assert.equal(announcement({...raw,headline:'12/14-12/20'},date),undefined);
  assert.equal(announcement({...raw,datePublished:'2025-12-19'},date),undefined);
  const data={current:{date:'2026/12/14',A95:32.7},pred:{predDate:date,predictedA95:32}};
  assert.equal(math.prices(data,'2026/12/20').next.A95,32);
  assert.equal(math.prices(data,date).stale,true);
  const updated={...data,release};
  assert.equal(math.prices(updated,'2026/12/20').next.A95,32.7);
  assert.equal(math.prices(updated,date).rates,release);
  assert.equal(math.prices(updated,date).next,null);
  assert.equal(math.prices(updated,'2026/12/28').stale,true);
});
test('full-to-full economy handles partial fills, excludes the first and trailing fill',()=>{
  const fill=(km,liters,paid,full)=>({km,liters,paid,full,date:'2026-12-18'});
  const data=[fill(100,30,900,true),fill(200,10,300,false),fill(550,20,600,true),fill(700,12,360,false)];
  assert.deepEqual(math.logStats(data.reverse(),'2026-12'),{total:2160,km:450,efficiency:15,perKm:2});
  assert.deepEqual(math.logStats(data.slice(0,2),'2027-01'),{total:0});
});
test('detour costs and Taiwan opening hours support crossing midnight',()=>{
  const q=math.detour(32.7,40,.8,4,15);
  assert.equal(q.net.toFixed(2),'23.28');
  assert.ok(Math.abs(math.detour(32.7,40,.8,q.limit,15).net)<1e-8);
  assert.ok(math.detour(32.7,5,.8,4,15).net<0);
  assert.equal(math.openAt('08:00-21:00',480),true);
  assert.equal(math.openAt('08:00-21:00',1260),false);
  assert.equal(math.openAt('00:00-24:00',1439),true);
  assert.equal(math.openAt('05:00-01:00',45),true);
  assert.equal(math.openAt('05:00-01:00',65),false);
  assert.equal(math.openAt('',600),null);
});

test('annual means use days in effect and carry the last price across New Year',()=>{
  const data={dates:['231230','240103','240105'],p95:[300,350,400],b95:[300,340,350],pd:[260,260,260]};
  const [latest,previous]=annualSeries(data);
  assert.deepEqual(latest.spans.map(s=>s.days),[2,2,1]);
  assert.equal(latest.cpc.mean,34);
  assert.equal(latest.cpc.low,'2024-01-01');
  assert.equal(latest.cpc.high,'2024-01-05');
  assert.equal(latest.fp.mean,32.6);
  assert.equal(previous.cpc.mean,30);
  assert.equal(previous.end-previous.start,2);
});

test('announcement changes the conclusion but keeps the initial prediction for the audit',()=>{
  const d=load('data'),h=load('history');
  const date=d.pred.predDate,quote=d.pred.predictedA95;
  const entry=h.entries.find(r=>r.predDate===date);
  const before=homeSections({...d,release:undefined},h);
  assert.match(before.lead,/本站預估/);
  assert.doesNotMatch(before.metadata,/中油已公告/);
  assert.ok(before.forecast.includes(quote.toFixed(1)));
  const release={...d.current,date,published:'2026-01-03',A95:quote+1,url:'https://www.cpc.com.tw/News_Content/26/12345'};
  const after=homeSections({...d,release},h);
  assert.match(after.lead,/中油已公告/);
  assert.ok(after.forecast.includes('與原預測相差 1.0 元'));
  const pending={...entry,actual:null};
  assert.equal(audit([pending]).n,0);
  assert.equal(audit([pending],release).mae,'1.00');
  assert.equal(pending.actual,null);
});

test('sitemap includes every article with one canonical, distinct title, crawlable links and breadcrumb data',()=>{
  const d=load('data'),h=load('history');
  const pages=new Map([['',readFileSync('index.html','utf8')],...extraPages(d,h)]);
  const xml=readFileSync('sitemap.xml','utf8');
  const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc><lastmod>\d{4}-\d\d-\d\d<\/lastmod>/g)].map(m=>m[1]);
  assert.deepEqual(urls,[...pages.keys()].map(path=>site+path));
  assert.ok(readFileSync('robots.txt','utf8').includes('Sitemap: '+site+'sitemap.xml'));
  const titles=new Set(),summaries=new Set(),reached=new Set(['']);
  for(const [path,html] of pages){
    const url=site+path;
    if(path)assert.equal(readFileSync(path+'index.html','utf8'),html);
    assert.equal((html.match(/<h1\b/g)||[]).length,1,url);
    assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map(m=>m[1]),[url]);
    const title=html.match(/<title>([^<]+)<\/title>/)[1];
    const summary=html.match(/<meta name="description" content="([^"]+)"/)[1];
    assert.ok(!titles.has(title)&&!summaries.has(summary),path);
    titles.add(title);summaries.add(summary);
    assert.ok(html.includes('<meta property="og:url" content="'+url+'">'));
    const graph=JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    assert.ok(graph.some(item=>item.url===url&&item.name===title&&item.description===summary));
    if(path){
      const trail=graph.find(item=>item['@type']==='BreadcrumbList').itemListElement;
      assert.equal(trail.at(-1).item,url);
      assert.equal(trail[0].item,site);
    }else{
      assert.ok(title.startsWith('油價預測'));
      assert.ok(summary.includes(d.pred.predDate));
    }
    const header=html.slice(0,html.indexOf('<main'));
    assert.match(header,/id="themeBtn"[\s\S]*?href="https:\/\/sectools\.tw\/support"[^>]*>小額贊助<\/a>/);
    assert.doesNotMatch(header,/github\.com/i);
    // The same files must resolve on the public site and below a local project folder.
    const mark=header.match(/class="wordmark"[^>]*><img src="([^"]+)"/)[1];
    assert.equal(mark,header.match(/rel="icon" href="([^"]+)"/)[1]);
    assert.match(header,/class="roadLight"[^>]*viewBox="0 0 64 64"/);
    for(const base of [site,'file:///preview/project/']){
      const document=new URL(path+'index.html',base);
      assert.equal(new URL(mark,document).pathname,new URL('assets/icon.svg',base).pathname);
      for(const [,asset] of header.matchAll(/(?:src|href)="([^"]*assets\/(?:icon-192\.png|reading\.(?:css|js)))[^"]*"/g))
        assert.ok(new URL(asset,document).href.startsWith(base+'assets/'),asset);
    }
    const theme=header.match(/<button [^>]*id="themeBtn"[^>]*>([\s\S]*?)<\/button>/)[1];
    assert.equal(theme.replace(/<[^>]+>/g,'').trim(),'');
    assert.match(theme,/class="moon"/);
    assert.match(theme,/class="sun"/);
    assert.match(html.slice(html.indexOf('</main>')),/GitHub 原始碼/);
    for(const [,href] of html.matchAll(/<a [^>]*?href="([/#][^"]*)"/g)){
      const target=new URL(href,url);
      const key=target.pathname.slice(1);
      assert.ok(pages.has(key),url+' links to '+href);
      if(target.hash)assert.ok(pages.get(key).includes('id="'+target.hash.slice(1)+'"'),url+' '+href);
      if(reached.has(path))reached.add(key);
    }
  }
  assert.equal(reached.size,pages.size);
});

test('the weekly job creates a new forecast, preserves it on retry and rebuilds stable pages',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'oil-forecast-'));
  t.after(()=>rmSync(cwd,{recursive:true,force:true}));
  for(const name of ['index.html','sitemap.xml'])writeFileSync(join(cwd,name),readFileSync(name));
  const run=(code)=>execFileSync(process.execPath,['--input-type=module','-e',code],{cwd});
  const update=new URL('../fetch-data.mjs',import.meta.url).href;
  const snapshot=new URL('../snapshot.mjs',import.meta.url).href;
  const d=load('data');
  // Simulate an energy administration response without writing to the repository.
  const mock=`
    const d=JSON.parse((await import('node:fs')).readFileSync(new URL('${new URL('../data.json',import.meta.url).href}'),'utf8'));
    const gasoline=d.dates.map((s,i)=>({Date:'20'+s.slice(0,2)+'/'+s.slice(2,4)+'/'+s.slice(4),
      A92:d.p92[i]/10,A95:d.p95[i]/10,A98:d.p98[i]/10,Achai:d.pd[i]/10,
      B92:d.b92[i]/10,B95:d.b95[i]/10,B98:d.b98[i]/10,Bchai:d.bd[i]/10}));
    const crudeoil=Array.from({length:14},(_,i)=>({Dubit:85+i,Burant:80+i,Trade:33,SurDate:'2026/01/01'}));
    globalThis.fetch=async()=>({ok:true,json:async()=>({data:{gasoline,crudeoil}})});
    Intl.DateTimeFormat=class { format(){return d.current.date} };
    await import(${JSON.stringify(update)});
  `;
  const read=name=>readFileSync(join(cwd,name),'utf8');
  run(mock);
  const first=JSON.parse(read('history.json')).entries;
  assert.equal(first.length,1);
  assert.equal(first[0].predDate,d.pred.predDate);
  assert.equal(first[0].predicted,JSON.parse(read('data.json')).pred.predictedA95);
  run(mock.replace('85+i','100-i'));
  assert.deepEqual(JSON.parse(read('history.json')).entries,first);
  assert.equal(JSON.parse(read('data.json')).pred.predictedA95,first[0].predicted);
  const generate=`import '${snapshot}'`;
  run(generate);
  const before=read('sitemap.xml').replaceAll(/<lastmod>[^<]+/g,'<lastmod>2001-01-01');
  writeFileSync(join(cwd,'sitemap.xml'),before);
  run(generate);
  assert.equal(read('sitemap.xml'),before);
});

test('cover, home screen icons and station tools are present',()=>{
  const html=readFileSync('index.html','utf8');
  const pngSize=file=>{
    const data=readFileSync(file);
    assert.equal(data.toString('ascii',1,4),'PNG');
    return [data.readUInt32BE(16),data.readUInt32BE(20)];
  };
  for(const icon of JSON.parse(readFileSync('site.webmanifest','utf8')).icons){
    assert.equal(pngSize(icon.src.split('?')[0]).join('x'),icon.sizes);
  }
  assert.deepEqual(pngSize('og.png'),[1200,630]);
  assert.doesNotMatch(html,/silver-coupe|orange-motorcycle/);
  assert.deepEqual([...html.matchAll(/<button [^>]*data-ride="([^"]+)"/g)].map(m=>m[1]),['car','bike']);
  assert.deepEqual([...html.matchAll(/data-style="([^"]+)"/g)].map(m=>m[1]),['station','coast']);
  assert.ok(html.includes('id="stationSearch"'));
  assert.ok(html.includes('id="homeLocate"'));
});

test('animated logo and both station illustrations resolve their own SVG references',()=>{
  const html=readFileSync('index.html','utf8');
  const scenes=[...html.matchAll(/<svg class="(roadLight|forecourt|stationScene)"[\s\S]*?<\/svg>/g)];
  assert.deepEqual(scenes.map(([,name])=>name),['roadLight','forecourt','stationScene']);
  for(const [svg,name] of scenes){
    for(const [,id] of svg.matchAll(/(?:url\(#|href="#)([\w-]+)/g)){
      assert.ok(svg.includes(`id="${id}"`),name+' is missing '+id);
      assert.equal(html.split(`id="${id}"`).length,2,'Duplicate SVG ID '+id);
    }
  }
  const station=scenes.find(([,name])=>name==='forecourt')[0];
  assert.match(station,/id="pumpGrade"[^>]*>95<\/text>/);
  assert.ok(station.includes('id="pumpPrice"'));
});

test('only compare a selected grade with a matching next price',()=>{
  const book={next:{A95:33.1}};
  assert.equal(math.timing(book,'B','95',32.7,40,1308,false),null);
  assert.equal(math.timing(book,'A','92',31.2,5,156,false),null);
  assert.equal(math.timing({next:null},'A','95',32.7,40,1308,false),null);
  assert.equal(math.timing(book,'A','95',32.7,40,1308,false).gap.toFixed(2),'-16.00');
  assert.equal(math.timing(book,'A','95',32.7,500/32.7,500,true).gap.toFixed(2),'-0.18');
  assert.equal(math.timing({next:{Ad:29.5}},'A','d',29.9,40,1196,false).gap.toFixed(2),'16.00');
});

test('local search distances are symmetric and stay in meters',()=>{
  const p=[25,121],q=[25.01,121];
  assert.equal(math.metersBetween(p,p),0);
  assert.equal(math.metersBetween(p,q),math.metersBetween(q,p));
  assert.equal(Math.round(math.metersBetween(p,q)),1112);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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

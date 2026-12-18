import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {forecast} from './forecast.mjs';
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

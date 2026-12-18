// Run only for a dedicated weekly oil-price account, after publishing fresh prices.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const {current,dates,p95}=JSON.parse(readFileSync('data.json','utf8'));
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date()).replaceAll('-','/');
const diff=Math.round(current.A95*10)-p95.at(-2);
const change=diff===0?'持平':(diff>0?'漲':'跌')+(Math.abs(diff)/10).toFixed(1)+' 元';
const text=[current.date+' 中油參考牌價（元／公升）',
  '95 無鉛 '+current.A95.toFixed(1)+'，較前期'+change,
  '92 無鉛 '+current.A92.toFixed(1)+'、98 無鉛 '+current.A98.toFixed(1)+'、柴油 '+current.Ad.toFixed(1),
  '附近加油站與加油試算 https://oil-price.sectools.tw/'].join('\n');
if(process.argv.includes('--preview')) console.log(text);
else {
  const token=process.env.LINE_TOKEN;
  if(!token || process.env.LINE_ENABLED!=='true' || current.date!==today || !Number.isFinite(diff))
    throw Error('Missing configuration or outdated prices');
  const hash=createHash('sha256').update('weekly-oil:'+today).digest('hex');
  const key=[hash.slice(0,8),hash.slice(8,12),'4'+hash.slice(13,16),'a'+hash.slice(17,20),hash.slice(20,32)].join('-');
  const response=await fetch('https://api.line.me/v2/bot/message/broadcast',{
    method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','X-Line-Retry-Key':key},
    body:JSON.stringify({messages:[{type:'text',text}]})
  });
  if(!response.ok && !(response.status===409 && response.headers.has('x-line-accepted-request-id')))
    throw Error('LINE HTTP '+response.status);
}

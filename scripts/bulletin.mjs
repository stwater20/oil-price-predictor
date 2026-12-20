import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const origin='https://www.cpc.com.tw';
export function announcement(article, target){
  if(article['@type']!=='NewsArticle'||!/^https:\/\/www\.cpc\.com\.tw\/News_Content\/26\/\d+$/.test(article.url))return;
  const start=new Date(target.replaceAll('/','-')+'T00:00:00+08:00');
  const age=(start-Date.parse(article.datePublished))/86400000;
  if(!(age>=0&&age<=5)||start.getUTCDay()!==0)return; // Taipei Monday midnight
  const [,month,day]=target.split('/').map(Number);
  const headline=article.headline.replace(/\s/g,'');
  const date=headline.match(/(?:^|\D)(\d{1,2})[月/](\d{1,2})日?[-~～至]/);
  if(!date||+date[1]!==month||+date[2]!==day)return;
  const text=article.description.replace(/\s/g,'');
  const prices={};
  for(const [key,label] of Object.entries({A92:'92無鉛汽油',A95:'95無鉛汽油',A98:'98無鉛汽油',Ad:'超級柴油'})){
    const match=text.match(new RegExp(label+'每公升([0-9]+(?:[.][0-9])?)元'));
    if(!match||+match[1]<10||+match[1]>100)return;
    prices[key]=+match[1];
  }
  if(!(prices.A92<prices.A95&&prices.A95<prices.A98))return;
  return {date:target,published:article.datePublished.slice(0,10),url:article.url,...prices};
}

async function get(path){
  const response=await fetch(origin+path,{signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error('CPC HTTP '+response.status);
  return response.text();
}
async function refresh(){
  const data=JSON.parse(readFileSync('data.json','utf8'));
  const home=await get('/');
  const paths=[...home.matchAll(/href=['"](\/News_Content\/26\/\d+)['"]\s+title=["'][^"']*柴油/g)];
  for(const [,path] of paths.slice(0,5)){
    const body=await get(path);
    for(const item of body.replaceAll('&#x2B;','+').matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)){
      const release=announcement(JSON.parse(item[1]),data.pred.predDate);
      if(!release||release.url!==origin+path)continue;
      console.log('Matched CPC bulletin',release);
      data.release=release;
      writeFileSync('data.json',JSON.stringify(data));
      return;
    }
  }
  console.log('No verified bulletin for',data.pred.predDate);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await refresh();

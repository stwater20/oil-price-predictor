// Keep the dated retail prices readable before JavaScript runs.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homeSections, extraPages, site } from './scripts/public-pages.mjs';

const data=JSON.parse(readFileSync('data.json','utf8'));
const history=JSON.parse(readFileSync('history.json','utf8'));
const {current:c,release,pred}=data;
if (!/^\d{4}\/\d{2}\/\d{2}$/.test(c.date)) throw Error('Invalid retail date');
let html = readFileSync('index.html','utf8');
for (const [id, value] of Object.entries({curDate:c.date,c92:c.A92,c95:c.A95,c98:c.A98,cd:c.Ad})) {
  if (id !== 'curDate' && !(Number.isFinite(value) && value > 0)) throw Error('Invalid price '+id);
  const marker = new RegExp('(<span id="'+id+'">)[^<]*</span>');
  if (!marker.test(html)) throw Error('Missing price field '+id);
  html = html.replace(marker, (_,start)=>start+(id==='curDate'?value:value.toFixed(1))+'</span>');
}
html=html.replace(/(<text id="pumpPrice"[^>]*>)[^<]*<\/text>/,(_,start)=>start+c.A95.toFixed(1)+'</text>');
const quote={current:c,release,pred:{predDate:pred.predDate,predictedA95:pred.predictedA95}};
if(release&&(!/^https:\/\/www\.cpc\.com\.tw\/News_Content\/26\/\d+$/.test(release.url)||release.date!==pred.predDate))
  throw Error('Unexpected bulletin');
const block=/\/\*quote\*\/.*?\/\*endquote\*\//;
if(!block.test(html))throw Error('Missing quote');
html=html.replace(block,()=> '/*quote*/'+JSON.stringify(quote).replaceAll('<','\\u003c')+'/*endquote*/');
for(const [name,content] of Object.entries(homeSections(data,history))){
  const start='<!-- BEGIN '+name+' -->',end='<!-- END '+name+' -->';
  const a=html.indexOf(start),b=html.indexOf(end);
  if(a<0||b<a)throw Error('Missing homepage section '+name);
  const indent=html.slice(html.lastIndexOf('\n',a)+1,a);
  html=html.slice(0,a+start.length)+'\n'+content.split('\n').map(s=>indent+s).join('\n')+'\n'+indent+html.slice(b);
}

// Repeated checks without new content must not make every page look freshly updated.
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei'}).format(new Date());
const old=readFileSync('sitemap.xml','utf8');
const previous=new Map([...old.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].map(m=>[m[1],m[2]]));
const pages=new Map([['',html],...extraPages(data,history)]);
const items=[];
for(const [path,body] of pages){
  const file=path+'index.html';
  const changed=!existsSync(file)||readFileSync(file,'utf8')!==body;
  if(changed){
    if(path)mkdirSync(path,{recursive:true});
    writeFileSync(file,body);
  }
  const url=site+path;
  const date=changed?today:previous.get(url)||today;
  items.push('  <url><loc>'+url+'</loc><lastmod>'+date+'</lastmod></url>');
}
writeFileSync('sitemap.xml',[
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...items,'</urlset>',''
].join('\n'));

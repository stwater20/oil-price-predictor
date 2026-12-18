// Keep the dated retail prices readable before JavaScript runs.
import { readFileSync, writeFileSync } from 'node:fs';

const { current: c } = JSON.parse(readFileSync('data.json', 'utf8'));
if (!/^\d{4}\/\d{2}\/\d{2}$/.test(c.date)) throw Error('Invalid retail date');
let html = readFileSync('index.html','utf8');
for (const [id, value] of Object.entries({curDate:c.date,c92:c.A92,c95:c.A95,c98:c.A98,cd:c.Ad})) {
  if (id !== 'curDate' && !(Number.isFinite(value) && value > 0)) throw Error('Invalid price '+id);
  const marker = new RegExp('(<span id="'+id+'">)[^<]*</span>');
  if (!marker.test(html)) throw Error('Missing price field '+id);
  html = html.replace(marker, (_,start)=>start+(id==='curDate'?value:value.toFixed(1))+'</span>');
}
writeFileSync('index.html',html);
const sitemap = readFileSync('sitemap.xml','utf8');
writeFileSync('sitemap.xml',sitemap.replace(/<lastmod>.*?<\/lastmod>/,'<lastmod>'+c.date.replaceAll('/','-')+'</lastmod>'));

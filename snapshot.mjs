// Keep the dated retail prices readable before JavaScript runs.
import { readFileSync, writeFileSync } from 'node:fs';

const { current: c, release, pred } = JSON.parse(readFileSync('data.json', 'utf8'));
if (!/^\d{4}\/\d{2}\/\d{2}$/.test(c.date)) throw Error('Invalid retail date');
let html = readFileSync('index.html','utf8');
for (const [id, value] of Object.entries({curDate:c.date,c92:c.A92,c95:c.A95,c98:c.A98,cd:c.Ad})) {
  if (id !== 'curDate' && !(Number.isFinite(value) && value > 0)) throw Error('Invalid price '+id);
  const marker = new RegExp('(<span id="'+id+'">)[^<]*</span>');
  if (!marker.test(html)) throw Error('Missing price field '+id);
  html = html.replace(marker, (_,start)=>start+(id==='curDate'?value:value.toFixed(1))+'</span>');
}
const quote={current:c,release,pred:{predDate:pred.predDate,predictedA95:pred.predictedA95}};
if(release&&(!/^https:\/\/www\.cpc\.com\.tw\/News_Content\/26\/\d+$/.test(release.url)||release.date!==pred.predDate))
  throw Error('Unexpected bulletin');
const block=/\/\*quote\*\/.*?\/\*endquote\*\//;
if(!block.test(html))throw Error('Missing quote');
html=html.replace(block,()=> '/*quote*/'+JSON.stringify(quote).replaceAll('<','\\u003c')+'/*endquote*/');
// Provide a dated summary for search previews and browsers without JavaScript.
const target=release||{date:pred.predDate,A95:pred.predictedA95};
const summary=target.date+' '+(release?'中油公告':'本站預估')+' · 95 無鉛每公升 '+target.A95.toFixed(1)+' 元';
html=html.replace(/<p id="difference" aria-live="polite">[^<]*<\/p>/,()=>'<p id="difference" aria-live="polite">'+summary+'</p>');
writeFileSync('index.html',html);
const sitemap = readFileSync('sitemap.xml','utf8');
writeFileSync('sitemap.xml',sitemap.replace(/<lastmod>.*?<\/lastmod>/,'<lastmod>'+c.date.replaceAll('/','-')+'</lastmod>'));

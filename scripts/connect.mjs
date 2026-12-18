// Only public identifiers belong in the published HTML.
import { readFileSync, writeFileSync } from 'node:fs';
const {GA4_ID='',SEARCH_VERIFICATION='',LINE_URL='',LINE_ENABLED}=process.env;
if(GA4_ID&&!/^G-[A-Z0-9]{6,20}$/.test(GA4_ID)) throw Error('Invalid GA4 ID');
if(SEARCH_VERIFICATION&&!/^[\w-]+$/.test(SEARCH_VERIFICATION)) throw Error('Invalid verification code');
const url=LINE_ENABLED==='true'?LINE_URL:'';
if(url&&!/^https:\/\/(lin\.ee|line\.me)\/[\w/@%-]+$/.test(url))throw Error('Invalid LINE follow URL');
let html=readFileSync('index.html','utf8');
for(const [name,value] of Object.entries({'google-site-verification':SEARCH_VERIFICATION,'oil-ga4':GA4_ID,'oil-line':url})){
  html=html.replace(new RegExp('(<meta name="'+name+'" content=")[^"]*'),(_,prefix)=>prefix+value);
}
writeFileSync('index.html',html);

// Both series are published together by the Energy Administration. Preserve dated records
// (including irregular changes in earlier years) instead of assuming one price per week.
export function retailSeries(rows, asOf){
  const unique=new Map();
  for(const r of rows){
    if(!/^20\d\d\/\d\d\/\d\d$/.test(r.Date)) throw Error('Invalid retail date');
    if(r.Date>asOf)continue;
    const entry={date:r.Date};
    for(const prefix of ['A','B']){
      for(const key of ['92','95','98','d']){
        const price=r[prefix+(key==='d'?'chai':key)];
        if(!Number.isFinite(price)||price<=0||price>150)throw Error('Invalid price for '+r.Date);
        entry[prefix+key]=price;
      }
    }
    if(unique.has(r.Date)&&JSON.stringify(unique.get(r.Date))!==JSON.stringify(entry))
      throw Error('Conflicting prices for '+r.Date);
    unique.set(r.Date,entry);
  }
  const retail=[...unique.values()].sort((a,b)=>a.date.localeCompare(b.date));
  if(!retail.length)throw Error('Missing prices');
  const series={current:retail.at(-1),dates:retail.map(r=>r.date.slice(2).replaceAll('/',''))};
  for(const key of ['92','95','98','d']){
    series['p'+key]=retail.map(r=>Math.round(10*r['A'+key]));
    series['b'+key]=retail.map(r=>Math.round(10*r['B'+key]));
  }
  return series;
}

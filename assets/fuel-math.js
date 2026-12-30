// Pure calculations shared by the price board, station finder and logbook.
const FuelMath = (() => {
  function prices(snapshot,today){
    const {current,release,pred}=snapshot;
    const verified=release?.date===pred.predDate && release.date>current.date;
    const effective=verified&&today>=release.date;
    const rates=effective?release:current;
    const end=new Date(rates.date.replaceAll('/','-')+'T00:00:00Z');
    end.setUTCDate(end.getUTCDate()+7);
    const stale=today>=end.toISOString().slice(0,10).replaceAll('-','/');
    const next=today<pred.predDate&&!stale?(verified?release:{date:pred.predDate,A95:pred.predictedA95}):null;
    return {rates,next,effective,stale,verified};
  }
  function detour(price,liters,discount,extra,efficiency){
    const saving=liters*discount;
    const fuelCost=extra/efficiency*price;
    return {saving,fuelCost,net:saving-fuelCost,limit:saving*efficiency/price};
  }
  function logStats(rows,month){
    const sorted=rows.slice().sort((a,b)=>a.km-b.km);
    let total=0,first=-1,last=-1;
    sorted.forEach((r,i)=>{
      if(r.date.startsWith(month))total+=r.paid;
      if(r.full){if(first<0)first=i;last=i;}
    });
    if(first===last)return {total};
    // The starting fill establishes a full tank. Include all subsequent partial fills.
    const segment=sorted.slice(first+1,last+1);
    const km=sorted[last].km-sorted[first].km;
    return {total,km,efficiency:km/segment.reduce((v,r)=>v+r.liters,0),
      perKm:segment.reduce((v,r)=>v+r.paid,0)/km};
  }
  function openAt(hours,minute){
    const match=/^(\d\d):(\d\d)-(\d\d):(\d\d)$/.exec(hours);
    if(!match)return null;
    const [,a,b,c,d]=match.map(Number);
    const start=a*60+b,end=c*60+d;
    if(start===end)return null;
    return start<end?minute>=start&&minute<end:minute>=start||minute<end;
  }
  // Great-circle distance for local station results, without loading map tiles.
  function metersBetween([lat,lon],[toLat,toLon]){
    const radians=Math.PI/180;
    const a=Math.sin((toLat-lat)*radians/2)**2+
      Math.cos(lat*radians)*Math.cos(toLat*radians)*Math.sin((toLon-lon)*radians/2)**2;
    return 12742000*Math.asin(Math.min(1,Math.sqrt(a)));
  }
  function timing({next},supplier,key,price,volume,amount,byCash){
    const future=next?.[supplier+key];
    if(!Number.isFinite(future))return null;
    return {future,gap:byCash?amount/future-volume:(price-future)*volume};
  }
  return {prices,detour,logStats,openAt,metersBetween,timing};
})();
if(typeof module!=='undefined')module.exports=FuelMath;

"""Build compact, public source snapshots with only the standard library."""
import csv
import io
import json
import re
import sys
import zipfile
from datetime import datetime, timezone, timedelta
from urllib.request import Request, urlopen
from pathlib import Path

today = datetime.now(timezone(timedelta(hours=8))).date().isoformat()

def get(url):
    with urlopen(Request(url, headers={'User-Agent':'Mozilla/5.0 (oil-price.sectools.tw)'}), timeout=60) as response:
        return response.read()

def save(name, rows):
    path = Path(name + '.json')
    if path.exists() and json.loads(path.read_text())['rows'] == rows:
        return
    path.write_text(json.dumps(dict(updated=today, rows=rows), ensure_ascii=False, separators=(',', ':')))

def stations():
    base = 'https://vipmbr.cpc.com.tw/'
    def services(mode):
        html = get(base+'mbwebs/service_search.aspx?Mode='+mode).decode('utf-8-sig')
        return set(re.findall(r'service_store\.aspx\?StnID=([A-Za-z0-9]+)', html))
    raw = json.loads(get(base+'opendata/getStationInfo'))
    cafes, washes = services('coffee'), services('wash')
    rows = []
    for s in raw:
        if str(s['營業中']) != '1' or s['類別'] not in ('自營站','加盟站'):
            continue
        lat, lon = s['緯度'], s['經度']
        if not (lat and lon and 21.8 < lat < 26.5 and 118 < lon < 122.1):
            continue
        key = s['站代號'].strip()
        fuels = [f for f in ('無鉛92','無鉛95','無鉛98','超柴') if s[f]==1]
        if not fuels or not re.fullmatch('[a-zA-Z0-9]+',key):
            continue
        wash = s['洗車類別'].strip() or ('洗車' if key in washes else '')
        rows.append(dict(id=key, name=s['站名'].strip(), address=s['縣市']+s['鄉鎮區']+s['地址'].strip(),
            coords=[round(lat,6),round(lon,6)], phone=s['電話'].strip(), hours=s['營業時間'].strip(),
            direct=s['類別']=='自營站', coffee=key in cafes, wash=wash, self=bool(s['刷卡自助']),
            dieselSelf=bool(s['自助柴油站']), fuels=fuels, vip=bool(s['會員卡'])))
    print(len(rows), 'stations', sum(s['coffee'] for s in rows), 'coffee', sum(bool(s['wash']) for s in rows),'wash')
    if len(rows)<1600 or sum(s['coffee'] for s in rows)<200 or sum(bool(s['wash']) for s in rows)<800:
        raise ValueError('Incomplete station data')
    save('stations',rows)

def vehicles():
    archive=zipfile.ZipFile(io.BytesIO(get('https://www.moeaea.gov.tw/ECW/populace/opendata/wHandOpenData_File.ashx?set_id=7')))
    rows=set()
    for path in archive.namelist():
        if not path.lower().endswith('.csv'): continue
        data=archive.read(path)
        try: text=data.decode('utf-8-sig')
        except UnicodeDecodeError: text=data.decode('cp950',errors='replace')
        title=text.splitlines()[0]
        if not re.search(r'(機車|小客車|小貨車).*車型耗能證明',title) or '噸' in title: continue
        bike='機車' in title
        idx=8 if bike else 9
        for line in csv.reader(io.StringIO(text)):
            if len(line)<=idx+2: continue
            date=re.fullmatch(r'(11[1-9])/(\d{1,2})/(\d{1,2})',line[idx+2].strip())
            if not date: continue
            y,m,d=map(int,date.groups())
            model=' '.join((' '.join(line[:2])).split())
            try:
                cc=float(line[4].replace(',',''))
                value=float(line[idx])
            except ValueError: continue
            if model and 1<value<150 and 30<=cc<15000:
                rows.add((f'{1911+y}-{m:02}-{d:02}',int(bike),model,cc,value))
    print(len(rows),'vehicles',sum(r[1] for r in rows),'motorcycles',max(rows))
    if len(rows)<500 or sum(r[1] for r in rows)<100: raise ValueError('Missing vehicle records')
    save('vehicles',[list(r) for r in sorted(rows,reverse=True)])

if __name__ == '__main__':
    {'vehicles':vehicles,'stations':stations}[sys.argv[1]]()

"""Join the Energy Administration's supplier list to operator service directories."""
import hashlib
import html
import json
import re
import time
import unicodedata
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from catalog import get, save, today

TAIYA = 'https://www.formosaoil.com.tw/j2tk/cus/sta/'
FTC = 'https://www.ftc.com.tw/oil/'
NPC = 'https://www.npcgas.com.tw/'
FUELS = ['無鉛92', '95+', '無鉛98', '超柴']

def digits(text):
    return re.sub(r'\D', '', text)

def text(cell):
    return html.unescape(re.sub('<[^>]+>', '', cell)).strip()

def npc():
    # No visitor location is sent. The national directory uses a fixed map center.
    form = dict(city='', districts='', keyword='', tags='', isLocal='N', lat=25.04, lng=121.54)
    req = Request(NPC+'getMapLocation', data=urlencode(form).encode(),
                  headers={'User-Agent':'Mozilla/5.0 (oil-price.sectools.tw)','X-Requested-With':'XMLHttpRequest'})
    result = {}
    with urlopen(req, timeout=30) as r:
        shops = json.load(r)
    for shop in shops:
        tags = {t['title'] for t in shop['tags']}
        hours = shop['time'].lower()
        if hours == '24h':
            hours = '00:00-24:00'
        elif re.fullmatch(r'am\d+:\d+-pm\d+:\d+', hours):
            hours = time.strftime('%H:%M',time.strptime(hours.split('-')[0],'%p%I:%M'))+'-'+time.strftime('%H:%M',time.strptime(hours.split('-')[1],'%p%I:%M'))
        fuels = [f for f,t in zip(FUELS,['92汽油','95+汽油','98汽油','超級柴油']) if t in tags]
        result[digits(shop['tel'])] = dict(brand='npc', hours=hours, fuels=fuels,
            coords=[round(float(shop[k]),6) for k in ('lat','lng')], source='全國',
            wash='洗車' if '洗車' in tags else '', self='自助加油' in tags)
    return result

def taiya():
    manual = get(TAIYA+'Cc1s01.do?dc_btn_0=Func_Search&dc_srhtype_0=F').decode()
    auto = get(TAIYA+'Cc1s02.do?dc_btn_0=Func_Search&dc_srhtype_0=S').decode()
    auto_ids = set(re.findall(r"StationColorBox\('([A-Za-z0-9]+)'",auto))
    result = {}
    for row in manual.split('</tr>'):
        key = re.search(r"javascript:StationColorBox\('([A-Za-z0-9]+)'",row)
        if not key: continue
        cells = re.findall(r'<td[^>]*>(.*?)</td>',row,re.S)
        if len(cells)!=22: raise ValueError('Unexpected Formosa Oil service table')
        fuels = [f for f,i in zip(FUELS,[6,5,4,7]) if 'circle_orange' in cells[i]]
        result[digits(text(cells[2]))] = dict(brand='taiya', ref=key[1],
            hours=re.sub(r'\s','',text(cells[3])), fuels=fuels, self=key[1] in auto_ids,
            wash='洗車' if 'circle_orange' in cells[8] else '')
    return result

def ftc():
    def page(path):
        time.sleep(.3)
        return get(FTC+path).decode('utf-8-sig')
    # Hours are only listed on detail pages. Refresh them monthly and check new sites immediately.
    cache = Path('formosa.json')
    hours = {}
    if cache.exists() and int(today[-2:]) > 7:
        hours = {s['ref']: s['hours'] for s in json.loads(cache.read_text())['rows']
                 if s['brand']=='ftc' and s['hours']}
    result = {}
    for county in sorted(set(re.findall(r'station_list.php\?c=\d+',page('station_list.php')))):
        body = page(county)
        for path in sorted(set(re.findall(r'station_list.php\?topage=\d+&c=\d+',body))):
            body += page(path)
        for row in body.split('</tr>'):
            key = re.search(r'station_view.php\?id=(\d+)',row)
            if not key: continue
            cells = re.findall(r'<td[^>]*>(.*?)</td>',row,re.S)
            phone = digits(text(cells[2]))
            fuels = [f for f,num in zip(FUELS,['92','95','98','超柴']) if num in text(cells[3])]
            if key[1] not in hours:
                detail = page('station_view.php?id='+key[1])
                match = re.search(r'營業時間：(\d{2})-(\d{2})<',detail)
                hours[key[1]] = f'{match[1]}:00-{match[2]}:00' if match else ''
            result[phone] = dict(brand='ftc',ref=key[1],fuels=fuels,hours=hours[key[1]],
                wash='洗車' if 'carwash.png' in cells[4] else '',self='refuel.png' in cells[5])
    return result

def directory():
    req = Request('https://www2.moeaea.gov.tw/oil111/Dealer/GasStations/load',
                  data=b'--oilform\r\nContent-Disposition: form-data; name="city"\r\n\r\nall\r\n--oilform--\r\n',
                  headers={'User-Agent':'Mozilla/5.0 (oil-price.sectools.tw)','X-Requested-With':'XMLHttpRequest',
                           'Content-Type':'multipart/form-data; boundary=oilform'})
    with urlopen(req, timeout=40) as r:
        return [s for s in json.load(r)['data']['stations'] if s['Market']=='台塑石化']

def main():
    geo = json.loads(Path(__file__).with_name('locations.json').read_text())
    shops = {**npc(), **taiya(), **ftc()}
    rows = []
    for s in directory():
        addr = unicodedata.normalize('NFKC',s['Adress'].strip())
        name = s['Name'].strip().replace('臺','台')
        key = 'fp-'+hashlib.sha256(addr.encode()).hexdigest()[:16]
        row = dict(id=key, brand='other', name=name, address=addr, phone=s['Tel'].strip(),
                   coords=None, hours='', fuels=[])
        if s['Adress'].strip() in geo:
            source, lat, lon = geo[s['Adress'].strip()]
            row.update(source=source, coords=[lat,lon])
        # Two FTC phone numbers differ between the directories. Join by confirmed address.
        phone = {'臺中市烏日區中山路一段187號':'0423372167',
                 '臺南市安定區安定里安定258之59號':'065675097'}.get(addr,digits(row['phone']))
        if phone in shops:
            row.update(shops[phone])
        if row['coords']:
            lat,lon = row['coords']
            if not (21.8<lat<26 and 119<lon<122.1): raise ValueError(addr)
        rows.append(row)
    for brand, minimum in [('npc',100),('taiya',95),('ftc',90),('other',180)]:
        subset = [s for s in rows if s['brand']==brand]
        print(brand,len(subset),'mapped',sum(bool(s['coords']) for s in subset))
        if len(subset)<minimum: raise ValueError('Incomplete '+brand+' directory')
        if brand!='other' and (sum(bool(s['fuels']) for s in subset)<minimum or
                               sum(s['self'] for s in subset)<65 or
                               sum(bool(s['wash']) for s in subset)<60):
            raise ValueError('Incomplete '+brand+' services')
    if len(set(s['id'] for s in rows))!=len(rows) or sum(bool(s['coords']) for s in rows)<490:
        raise ValueError('Incomplete station coordinates or duplicate addresses')
    save('formosa',rows)

if __name__=='__main__':
    main()

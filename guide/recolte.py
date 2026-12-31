# Planches de photos libres (Wikimedia Commons + Openverse) pour choisir les illustrations du guide.
import json,io,time,re,html,os,urllib.parse,urllib.request,urllib.error
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageDraw
UA={'User-Agent':'guide-photo-harvester/1.0 (non-commercial; github actions)'}
def get(u,n=4):
    t0=time.time()
    for i in range(n):
        if time.time()-t0>45: return None
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40).read()
        except urllib.error.HTTPError as e:
            if e.code in(429,503): time.sleep(8*(i+1)); continue
            print('HTTP',e.code,u[:90]); return None
        except Exception: time.sleep(3)
    return None
def js(u):
    b=get(u)
    try: return json.loads(b) if b else {}
    except Exception: return {}
def txt(s): return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',str(s or '')))).strip()
def commons(params):
    q=dict(action='query',format='json',prop='imageinfo',iiprop='url|mime|size|extmetadata',iiurlwidth=330,iiextmetadatafilter='Artist|LicenseShortName|ImageDescription',**params)
    d=js('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(q)); time.sleep(.3)
    out=[]
    for p in sorted(d.get('query',{}).get('pages',{}).values(),key=lambda p:p.get('index',0)):
        i=(p.get('imageinfo') or [{}])[0]; m=i.get('extmetadata',{})
        if i.get('mime') not in('image/jpeg','image/png') or i.get('width',0)<700 or 'thumburl' not in i: continue
        out.append(dict(src='c',titre=p['title'][5:],page=i['descriptionurl'],thumb=i['thumburl'],full=i['url'],w=i['width'],h=i['height'],auteur=txt(m.get('Artist',{}).get('value'))[:90],lic=txt(m.get('LicenseShortName',{}).get('value')),desc=txt(m.get('ImageDescription',{}).get('value'))[:160]))
    return out
def openverse(q):
    d=js('https://api.openverse.org/v1/images/?'+urllib.parse.urlencode(dict(q=q,page_size=14))); time.sleep(4)
    return [dict(src='o',titre=txt(r.get('title'))[:90],page=r.get('foreign_landing_url'),thumb=r.get('thumbnail'),full=r.get('url'),w=r.get('width'),h=r.get('height'),auteur=txt(r.get('creator'))[:90],lic='CC '+str(r.get('license')).upper()+' '+str(r.get('license_version')),desc='') for r in d.get('results',[]) if r.get('source')!='wikimedia']
N=int(os.environ['LOT']); L=json.load(open('guide/lieux.json'))[N::8]; res={}
for n,p in enumerate(L):
    c=[];seen=set()
    def add(xs,k):
        a=0
        for x in xs:
            if x['page'] in seen or a>=k: continue
            seen.add(x['page']); c.append(x); a+=1
    for q in p['commons']: add(commons(dict(generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=10)),5)
    if p['exact']: add(commons(dict(generator='geosearch',ggscoord=f"{p['lat']}|{p['lng']}",ggsradius=350,ggsnamespace=6,ggslimit=12)),6)
    if p['ov']: add(openverse(p['ov']),7)
    res[p['id']]=c[:21]; print(n,p['id'],len(c),flush=True)
T=(200,150)
def th(x):
    b=get(x['thumb'],3) if x['thumb'] else None
    try:
        im=Image.open(io.BytesIO(b)).convert('RGB'); im.thumbnail(T); return im
    except Exception: return None
os.makedirs('guide/planches',exist_ok=True)
with ThreadPoolExecutor(3) as ex:
    for p in L:
        c=res[p['id']]
        ims=list(ex.map(th,c)); rows=max(1,(len(c)+6)//7)
        S=Image.new('RGB',(7*204,22+rows*168),'white'); d=ImageDraw.Draw(S); d.text((4,5),p['id'],fill='red')
        for k,(x,im) in enumerate(zip(c,ims)):
            X,Y=(k%7)*204,22+(k//7)*168
            if im: S.paste(im,(X,Y))
            else: x['ko']=1
            d.text((X+2,Y+152),f"{k} {x['titre']}"[:33].encode('latin1','replace').decode('latin1'),fill='black')
        S.save(f"guide/planches/{p['id']}.jpg",quality=72)
json.dump(res,open(f'guide/candidats-{N}.json','w'),ensure_ascii=False)

# Seconde récolte : grands lots par île et par thème, avec respect des limites de débit.
import json,io,time,os,re,html,urllib.parse,urllib.request,urllib.error
from PIL import Image,ImageDraw
UA={'User-Agent':'guide-photo-harvester/1.0 (non-commercial; github actions)'}
def get(u,n=5):
    for i in range(n):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30).read()
        except urllib.error.HTTPError as e:
            print('HTTP',e.code,e.headers.get('Retry-After'),u[:80],flush=True)
            if e.code in(429,503): time.sleep(min(60,int(e.headers.get('Retry-After') or 0) or 6*(i+1))); continue
            return None
        except Exception as e: print(type(e).__name__,u[:80],flush=True); time.sleep(2)
def js(u):
    b=get(u)
    try: return json.loads(b) if b else {}
    except Exception: return {}
def txt(s): return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>','',str(s or '')))).strip()
def commons(q):
    q,_,off=q.partition('@')
    d=js('https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',format='json',generator='search',gsrsearch=q+' filetype:bitmap',gsrnamespace=6,gsrlimit=50,gsroffset=off or 0,prop='imageinfo',iiprop='url|mime|size|extmetadata',iiurlwidth=330,iiextmetadatafilter='Artist|LicenseShortName|ImageDescription'))); time.sleep(1.5)
    out=[]
    for p in sorted(d.get('query',{}).get('pages',{}).values(),key=lambda p:p.get('index',0)):
        i=(p.get('imageinfo') or [{}])[0]; m=i.get('extmetadata',{})
        if i.get('mime')!='image/jpeg' or i.get('width',0)<700 or 'thumburl' not in i or re.search(r'ISS0|map|carte|stamp|18\d\d|19[0-5]\d',p['title']): continue
        out.append(dict(src='c',titre=p['title'][5:],page=i['descriptionurl'],thumb=i['thumburl'],full=i['url'],w=i['width'],h=i['height'],auteur=txt(m.get('Artist',{}).get('value'))[:90],lic=txt(m.get('LicenseShortName',{}).get('value')),desc=txt(m.get('ImageDescription',{}).get('value'))[:160]))
    return out
def openverse(q):
    d=js('https://api.openverse.org/v1/images/?'+urllib.parse.urlencode(dict(q=q,page_size=20))); time.sleep(4)
    return [dict(src='o',titre=txt(r.get('title'))[:90],page=r.get('foreign_landing_url'),thumb=r.get('thumbnail'),full=r.get('url'),w=r.get('width'),h=r.get('height'),auteur=txt(r.get('creator'))[:90],lic='CC '+str(r.get('license')).upper()+' '+str(r.get('license_version')),desc='') for r in d.get('results',[]) if r.get('source')!='wikimedia']
os.makedirs('guide/pools',exist_ok=True); N=int(os.environ['LOT'])
for l in open('guide/pools.txt').read().split('\n')[N::8]:
    if not l: continue
    id,cq,oq=l.split('|'); c=[];seen=set()
    for x in [y for q in cq.split(';') for y in commons(q)[:40 if '@' in q or q.count(' ')==0 else 14]]+[y for q in oq.split(';') for y in openverse(q)]:
        if x['page'] not in seen: seen.add(x['page']); c.append(x)
    c=c[:88]; T=(172,130); S=Image.new('RGB',(8*176,18+((len(c)+7)//8 or 1)*146),'white'); d=ImageDraw.Draw(S); d.text((4,3),id,fill='red')
    for k,x in enumerate(c):
        b=get(x['thumb'],3); time.sleep(.15); X,Y=(k%8)*176,18+(k//8)*146
        try: im=Image.open(io.BytesIO(b)).convert('RGB'); im.thumbnail(T); S.paste(im,(X,Y))
        except Exception: x['ko']=1
        d.text((X+1,Y+131),f"{k} {x['titre']}"[:28].encode('latin1','replace').decode('latin1'),fill='black')
    S.save(f'guide/pools/{id}.jpg',quality=74); json.dump(c,open(f'guide/pools/{id}.json','w'),ensure_ascii=False); print(id,len(c),flush=True)

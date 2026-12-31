# Télécharge les photos libres retenues et les réduit.
import json,io,time,os
from PIL import Image,ImageOps
os.environ['LOT']='99'
exec(open('guide/pools.py').read().split("os.makedirs('guide/pools'")[0])
os.makedirs('guide/photos',exist_ok=True)
N=int(os.environ['PART']);t0=time.time();ko=[]
for n,c in list(json.load(open('guide/choix.json')).items())[N::4]:
    p='guide/photos/'+n
    if os.path.exists(p): continue
    if time.time()-t0>900: ko.append(n);continue
    for u in(c['u'],c['alt']):
        b=get(u,4)
        try: im=ImageOps.exif_transpose(Image.open(io.BytesIO(b))).convert('RGB'); break
        except Exception: im=None
    if not im: ko.append(n); print('KO',n,c['u'],flush=True); continue
    im.thumbnail((1000,1000)); im.save(p,quality=78,progressive=True); time.sleep(.4)
print('ko',len(ko))

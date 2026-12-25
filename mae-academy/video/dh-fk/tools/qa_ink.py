"""usage: python3 tools/qa_ink.py frames_dir  -> edge clipping + fill of the 3D viewport (ink = non-background pixels), excluding badge/caption zones"""
import sys,glob,re,json
import numpy as np
from PIL import Image
res=[]
for f in sorted(glob.glob(sys.argv[1]+"/t*.png"), key=lambda s: float(re.findall(r"t([\d_]+)\.png",s)[0].replace("_","."))):
    t=float(re.findall(r"t([\d_]+)\.png",f)[0].replace("_","."))
    a=np.asarray(Image.open(f).convert("RGB").crop((0,0,1300,1080))).astype(int)
    lum=a.mean(2); sat=a.max(2)-a.min(2)
    ink=(lum<200)|(sat>60)                      # silver links ~211 lum are light; dark/saturated parts count
    ink[:90,:360]=False; ink[960:,:]=False        # camera badge + subtitle strip
    # grid lines are ~226 lum, excluded by threshold
    m=24
    edge={"L":ink[:,:m].sum(),"R":ink[:,-m:].sum(),"T":ink[:m,:].sum()}
    ys,xs=np.where(ink)
    fill=(ys.max()-ys.min())/1080 if len(ys)>200 else 0
    wfill=(xs.max()-xs.min())/1300 if len(ys)>200 else 0
    res.append(dict(t=t,edge={k:int(v) for k,v in edge.items()},fill=round(fill,2),wfill=round(wfill,2)))
bad=[r for r in res if sum(r["edge"].values())>60]
print("frames",len(res),"edge-clipped",len(bad))
for r in bad[:60]: print(r)
small=[r for r in res if r["fill"]<0.3 and r["wfill"]<0.3 and r["fill"]>0]
print("small (<30% both dims):",[(r["t"],r["fill"],r["wfill"]) for r in small][:40])
json.dump(res,open(sys.argv[1]+"/ink.json","w"))

import cv2, numpy as np, glob
from PIL import Image, ImageFilter, ImageDraw
casc=cv2.CascadeClassifier(cv2.data.haarcascades+'haarcascade_frontalface_default.xml')
OW,OH=400,744; FACE_W=0.50; FACE_CY=0.33
srcs={k:glob.glob(f'raw/{k}.*')[0] for k in ['g01','g02','g03','g04','g05','g06','g07','g08','g09','g10','g11']}
srcs['host']='C:/Users/eslam/.claude/skills/cx-episode-release/scripts/thumb-src/h1-eslam.jpg'
for k,f in srcs.items():
    im=Image.open(f).convert('RGB'); a=np.array(im); g=cv2.cvtColor(a,cv2.COLOR_RGB2GRAY)
    fs=casc.detectMultiScale(g,1.1,6,minSize=(int(min(g.shape)*.08),)*2)
    x,y,w,h=max(fs,key=lambda r:r[2]*r[3])
    s=(OW*FACE_W)/w                      # scale so face = FACE_W of width
    im2=im.resize((int(im.width*s),int(im.height*s)),Image.LANCZOS)
    cx=(x+w/2)*s; cy=(y+h/2)*s
    ox=int(OW/2-cx); oy=int(FACE_CY*OH-cy)
    # navy backdrop with soft vertical gradient
    bg=Image.new('RGB',(OW,OH)); d=ImageDraw.Draw(bg)
    for yy in range(OH):
        t=yy/OH; d.line([(0,yy),(OW,yy)],fill=(int(24-14*t),int(35-22*t),int(90-58*t)))
    # feathered alpha on the photo's own edges
    m=Image.new('L',im2.size,255); F=60; md=ImageDraw.Draw(m)
    for i in range(F):
        v=int(255*i/F); md.rectangle((i,i,im2.width-1-i,im2.height-1-i),outline=v)
    bg.paste(im2,(ox,oy),m)
    bg.save(f'web3/{k}.jpg',quality=82)
    print(k,'fits' if ox<=0 and oy<=0 and ox+im2.width>=OW and oy+im2.height>=OH else 'padded')

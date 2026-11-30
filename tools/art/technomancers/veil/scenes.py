import numpy as np, math
rng0=np.random.default_rng(7)
W=128
yy,xx=np.mgrid[0:W,0:W]
BAYER=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16.0
def grad(stops, t):
    """dithered band gradient: stops list of (pos, rgb); t array 0..1"""
    out=np.zeros(t.shape+(3,),int)
    ps=[p for p,_ in stops]
    for i in range(len(stops)-1):
        p0,c0=stops[i]; p1,c1=stops[i+1]
        m=(t>=p0)&(t<=p1)
        f=(t[m]-p0)/max(1e-6,p1-p0)
        d=BAYER[yy[m]%4,xx[m]%4]
        pick=(f>d)
        out[m]=np.where(pick[:,None],np.array(c1),np.array(c0))
    return out
def put(img,m,c): img[m]=c

def city(f):
    img=np.zeros((W,W,3),int)
    t=np.clip((yy-36)/70,0,1)
    img[:]=grad([(0,(46,22,78)),(.35,(122,40,120)),(.7,(236,96,130)),(1,(255,170,120))],t)
    # moon
    put(img,(xx-84)**2+(yy-52)**2<36,(255,226,236))
    put(img,(xx-86)**2+(yy-50)**2<20,(255,200,220))
    r=np.random.default_rng(3)
    # far skyline
    x=0
    while x<W:
        w=int(r.integers(6,12)); h=int(r.integers(18,40)); top=104-h
        put(img,(xx>=x)&(xx<x+w)&(yy>=top),(70,34,96))
        x+=w+int(r.integers(0,3))
    # near buildings with windows
    x=0; r2=np.random.default_rng(11)
    while x<W:
        w=int(r2.integers(10,18)); h=int(r2.integers(30,58)); top=118-h
        body=(xx>=x)&(xx<x+w)&(yy>=top)
        put(img,body,(30,18,52)); put(img,body&(xx==x),(58,30,86))
        for wy in range(top+3,118,4):
            for wx in range(x+2,x+w-1,3):
                lit=((wx*7+wy*13+(f//3)*(1 if (wx+wy)%5==0 else 0))%4)
                if lit<2: put(img,(xx==wx)&(yy==wy),(255,214,120) if lit==0 else (120,230,255))
        # neon sign
        if w>12 and h>40:
            on=(f+x)%6!=0
            col=(255,80,170) if x%2 else (90,240,255)
            put(img,(xx>=x+2)&(xx<x+w-2)&(yy>=top+6)&(yy<top+9),col if on else (90,40,90))
        x+=w+int(r2.integers(1,4))
    # street + glow
    put(img,yy>=116,(24,16,40)); put(img,(yy==116),(255,80,170))
    put(img,(yy>=118)&((xx+f*3)%16<6),(70,40,110))
    # rain
    for k in range(40):
        rx=(k*37+f*2)%W; ry=(k*53+f*9)%W
        put(img,(xx==rx)&(yy>=ry)&(yy<ry+3),(170,200,255))
    return img

def aurora(f):
    img=np.zeros((W,W,3),int)
    t=np.clip((yy-36)/80,0,1)
    img[:]=grad([(0,(12,26,60)),(.45,(30,70,110)),(.8,(90,150,170)),(1,(150,200,210))],t)
    r=np.random.default_rng(5)
    for k in range(30):
        sx,sy=int(r.integers(0,W)),int(r.integers(36,80))
        if (k+f)%5: put(img,(xx==sx)&(yy==sy),(230,240,255))
    # aurora curtains
    for band,(col,base,amp) in enumerate([((90,255,170),56,6),((140,120,255),66,5)]):
        y0=base+amp*np.sin(xx/11.0+f*0.5+band*2)
        m=(yy>=y0)&(yy<y0+10+4*np.sin(xx/7.0+f*0.3))
        d=BAYER[yy%4,xx%4]
        fade=1-(yy-y0)/14
        put(img,m&(d<fade*0.75),col)
    # mountains
    ridge=88+10*np.abs(np.sin(xx/17.0))+6*np.sin(xx/7.0+1)
    put(img,yy>=ridge,(60,80,120)); put(img,(yy>=ridge)&(yy<ridge+3),(220,235,250))
    # snow ground
    put(img,yy>=106,(220,232,245)); put(img,(yy>=106)&((xx+yy)%7==0),(180,200,230))
    # pines
    for px in (18,30,92,104):
        h=22 if px%2 else 18
        for i in range(h):
            half=1+i//3
            put(img,(yy==106-h+i)&(np.abs(xx-px)<=half),(26,60,60) if i%4 else (220,235,250))
        put(img,(yy>=106)&(yy<110)&(np.abs(xx-px)<=1),(60,40,40))
    # snowfall
    for k in range(45):
        sx=(k*29+int(3*math.sin(f*0.6+k)))%W; sy=(k*41+f*3)%W
        put(img,(xx==sx)&(yy==sy),(255,255,255))
    return img

def space(f):
    img=np.zeros((W,W,3),int)
    t=np.clip((xx+yy-60)/170,0,1)
    img[:]=grad([(0,(14,10,40)),(.4,(40,20,90)),(.7,(110,40,140)),(1,(200,90,170))],t)
    # nebula swirl
    n=np.sin(xx/9.0)+np.sin(yy/7.0+xx/13.0)+np.sin((xx+yy)/11.0+f*0.25)
    d=BAYER[yy%4,xx%4]
    put(img,(n>1.4)&(d<.6),(255,120,200)); put(img,(n<-1.6)&(d<.5),(80,200,255))
    r=np.random.default_rng(9)
    for k in range(55):
        sx,sy=int(r.integers(0,W)),int(r.integers(30,W))
        tw=(k+f)%6
        c=(255,255,255) if tw<3 else (150,170,255)
        put(img,(xx==sx)&(yy==sy),c)
        if tw==0 and k%4==0: put(img,((xx-sx)**2+(yy-sy)**2==1),(200,210,255))
    # ringed planet
    pd=(xx-84)**2+(yy-62)**2
    put(img,pd<15**2,(240,170,90)); put(img,(pd<15**2)&((yy-62+((xx-84)//3))%6<2),(210,120,70))
    put(img,(pd<15**2)&(xx-84+yy-62>8),(170,90,70))
    ring=((xx-84)/27.0)**2+((yy-62-(xx-84)*0.25)/5.0)**2
    put(img,(ring>0.75)&(ring<1.0)&~((pd<15**2)&(yy<62+(xx-84)*0.25)),(255,220,170))
    # small moon
    put(img,(xx-30)**2+(yy-56)**2<20,(190,200,230)); put(img,(xx-31)**2+(yy-55)**2<5,(150,160,200))
    # asteroid floor glow
    put(img,yy>=114,(50,30,90)); put(img,(yy>=112)&(yy<114)&((xx+f)%5<3),(120,80,180))
    # shooting star
    s=(f*9)%180-30
    for i in range(6): put(img,(xx==s-i)&(yy==40+(s-i)//4),(255,255,220) if i<2 else (180,180,255))
    return img

def sakura(f):
    img=np.zeros((W,W,3),int)
    t=np.clip((yy-36)/70,0,1)
    img[:]=grad([(0,(160,210,245)),(.5,(220,226,250)),(1,(255,226,236))],t)
    # distant hills
    put(img,yy>=92+5*np.sin(xx/14.0),(170,200,170)); put(img,yy>=100+4*np.sin(xx/9.0+2),(120,170,120))
    # pond
    pond=((xx-60)/50.0)**2+((yy-114)/8.0)**2<1
    put(img,pond,(110,180,220)); put(img,pond&((xx+f*2)%11==0),(220,240,255))
    put(img,(yy>=104)&~pond,(110,160,90)); put(img,(yy>=104)&~pond&((xx*3+yy)%9==0),(150,200,110))
    # trees
    for cx,cy,rr in ((24,66,17),(96,62,18)):
        put(img,(np.abs(xx-cx-(yy-cy)//8)<=2)&(yy>=cy)&(yy<106),(110,70,60))
        for k in range(9):
            ox=int(rr*0.7*math.cos(k*0.7)); oy=int(rr*0.45*math.sin(k*1.3))
            blob=(xx-cx-ox)**2+(yy-cy-oy)**2<(rr*0.55)**2
            put(img,blob,(255,170,200)); put(img,blob&((xx*5+yy*3)%7==0),(255,220,235))
            put(img,blob&(yy>cy+oy+rr*0.3),(230,130,170))
    # falling petals
    for k in range(26):
        px=(k*31+int(6*math.sin(f*0.5+k)))%W; py=(k*47+f*2)%W
        put(img,(xx==px)&(yy==py),(255,150,190)); put(img,(xx==px+1)&(yy==py),(255,200,220))
    return img

SCENES=[city,aurora,space,sakura]

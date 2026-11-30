from PIL import Image; import numpy as np
from scipy import ndimage
SHEET='/home/claude/step-quest/tools/art/technomancers/holoillusionist_sheet.png'
im=np.array(Image.open(SHEET).convert('RGBA')).astype(int)
F=lambda r,c: im[r*128:(r+1)*128,c*128:(c+1)*128]
key=lambda p: (p[0]<<16)|(p[1]<<8)|p[2]
def cols(a, m): 
    px=a[m][:, :3]; return set((px[:,0]<<16|px[:,1]<<8|px[:,2]).tolist())
char=set()
for r,n in [(0,8),(3,1)]:
    for j in range(n): a=F(r,j); char|=cols(a,a[...,3]>0)
for j in (0,19): a=F(3,j); char|=cols(a,a[...,3]>0)
a19=F(3,19)[...,3]>0
near=ndimage.binary_dilation(a19, iterations=4)
beach=set()
for i in range(12):
    h=F(4,i); beach|=cols(h,(h[...,3]>0)&~near)
only_char=char-beach
yy,xx=np.mgrid[0:128,0:128]
def charmask(h):
    k=(h[...,0]<<16)|(h[...,1]<<8)|h[...,2]
    inc=np.isin(k,list(char)); onlyc=np.isin(k,list(only_char))
    m=(h[...,3]>0)&(onlyc | (inc & near))
    # widen near: the staff/hair may move; allow only-char colors anywhere
    m=ndimage.binary_opening(m, iterations=0) if False else m
    return m
if __name__=='__main__':
    print(len(char),len(beach),len(only_char))
    out=Image.new('RGBA',(128*12,128),(0,0,0,255))
    for i in range(12):
        h=F(4,i); m=charmask(h)
        v=np.zeros((128,128,4),np.uint8); v[...,3]=255; v[m,:3]=h[m,:3]; v[(h[...,3]>0)&~m]=(40,90,40,255)
        out.paste(Image.fromarray(v),(i*128,0))
    out.resize((128*12,128)).crop((0,0,128*6,128)).resize((128*6*2,256),Image.NEAREST).save('mask.png')

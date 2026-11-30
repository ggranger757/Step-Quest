import sys; from mask import *; from scenes import *
from scipy import ndimage
CX,CY=57,82
ell=((xx-CX)/48.0)**2+((yy-CY)/46.0)**2<=1
def apply(h, scene_img):
    out=h.copy(); a=h[...,3]>0
    cm=charmask(h)
    inner=ndimage.binary_erosion(a, iterations=2, border_value=1)
    sc=inner & ~cm & ell
    out[sc,:3]=scene_img[sc]; out[sc,3]=255
    # holographic halftone sheen near the rim
    band=inner & ~ndimage.binary_erosion(a, iterations=6, border_value=1) & ~cm & ell
    dots=band & ((xx+yy)%2==0)
    out[dots,:3]=(out[dots,:3]*0.55+np.array([200,235,255])*0.45).astype(int)
    return out
def rows():
    res=[]
    for s in SCENES:
        hold=[]; cast=[]
        for i in range(12): hold.append(apply(F(4,i), s(i)))
        for j in range(20):
            a=F(3,j); cast.append(apply(a, s(j)) if 7<=j<=16 else a.copy())
        res.append((cast,hold))
    return res
if __name__=='__main__':
    R=rows()
    out=np.zeros((128*4,128*12,4),np.uint8)
    for k,(cast,hold) in enumerate(R):
        for i in range(12): out[k*128:(k+1)*128,i*128:(i+1)*128]=hold[i]
    Image.fromarray(out).crop((0,0,128*6,512)).resize((128*6*2,1024),Image.NEAREST).save('preview.png')
    c=np.zeros((128*2,128*10,4),np.uint8)
    for i in range(10): c[0:128,i*128:(i+1)*128]=R[0][0][i+7]; c[128:256,i*128:(i+1)*128]=R[2][0][i+7]
    Image.fromarray(c).save('preview_cast.png')

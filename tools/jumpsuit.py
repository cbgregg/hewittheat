import base64,json,struct,numpy as np,io,cv2,sys
from PIL import Image,ImageDraw
src,dst=sys.argv[1],sys.argv[2]
b=base64.b64decode(open(src).read());L=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+L]);bin_=b[20+L+8:]
def acc(i):
  a=j['accessors'][i];bv=j['bufferViews'][a['bufferView']];ct={5126:'f4',5125:'u4',5123:'u2',5121:'u1'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
  off=bv.get('byteOffset',0)+a.get('byteOffset',0);arr=np.frombuffer(bin_,dtype=ct,count=a['count']*n,offset=off);return arr.reshape(a['count'],n) if n>1 else arr
pr=j['meshes'][0]['primitives'][0];at=pr['attributes'];uv=acc(at['TEXCOORD_0']);J=acc(at['JOINTS_0']);W=acc(at['WEIGHTS_0']);idx=acc(pr['indices']).reshape(-1,3)
joints=[j['nodes'][k]['name'] for k in j['skins'][0]['joints']]
img=j['images'][0];bv=j['bufferViews'][img['bufferView']];im=np.array(Image.open(io.BytesIO(bin_[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']])).convert('RGB')).astype(np.float32)
S=im.shape[0]
def wsum(names):
  s={k for k,n in enumerate(joints) if n in names};w=np.zeros(len(uv))
  for c in range(4): w+=W[:,c]*np.isin(J[:,c],list(s))
  return w
def raster(w,thr):
  mk=Image.new('L',(S,S),0);dr=ImageDraw.Draw(mk);tw=w[idx].mean(1)
  for t,f in enumerate(idx):
    if tw[t]>thr: dr.polygon([(uv[k,0]*S,uv[k,1]*S) for k in f],fill=255)
  return np.array(mk)
cl=cv2.dilate(raster(wsum({'Hips','Spine02','Spine01','Spine','LeftShoulder','RightShoulder','LeftArm','RightArm','LeftForeArm','RightForeArm','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg'}),0.75),np.ones((5,5),np.uint8))
head=raster(wsum({'Head','head_end','headfront','neck'}),0.5);hand=raster(wsum({'LeftHand','RightHand'}),0.5)
hsv=cv2.cvtColor(im.astype(np.uint8),cv2.COLOR_RGB2HSV);H,Sa,V=[hsv[...,i].astype(int) for i in range(3)]
skin=(H>=2)&(H<=20)&(Sa>45)&(Sa<185)&(V>90)
mask=((cl>0)&~skin&~(head>0)&~(hand>0)).astype(np.uint8)
mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8)).astype(np.float32);mask=cv2.GaussianBlur(mask,(3,3),0)
Lm=im.mean(2)+1;Lb=cv2.GaussianBlur(Lm,(0,0),9)+1;det=np.clip(Lm/Lb,0.55,1.5)**0.8
new=np.clip(np.array([226,98,30],np.float32)*det[...,None],0,255);out=im*(1-mask[...,None])+new*mask[...,None]
Image.fromarray(out.astype(np.uint8)).save(dst,quality=88);Image.fromarray(out.astype(np.uint8)).resize((384,384)).save(dst+'.prev.jpg')

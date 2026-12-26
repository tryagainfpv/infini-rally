# Packs the light car meshes (one .npz per car, made in Blender) into js/modeldata.js.   python3 tools/pack-cars.py <folder of npz> <folder of cabin npz>
import sys,json,gzip,glob,os,numpy as np
KEYS={1:'cuneo',2:'corvo',3:'aurelia',4:'lierre',5:'borealis',6:'zest',7:'sorano',8:'orrin',9:'solstice',10:'vanguard',11:'calder',12:'halvard',13:'merle',14:'zuffen',15:'kestrel',16:'juno',17:'bastion',18:'pip',19:'solenne',20:'titan'}
HP={'rear wing':8,'left mirror':3.5,'right mirror':3.5,'splitter':5,'sun strip':1e6}
IN=sys.argv[2] if len(sys.argv)>2 else '';cars=[];blob=b''
def pl(a): # each column as steps from one value to the next, low bytes first, then high bytes: it packs to less than half
    a=np.diff(a.astype(np.int32),prepend=0).astype(np.int16);a=((a<<1)^(a>>15)).astype(np.uint16);return (a&255).astype(np.uint8).tobytes()+(a>>8).astype(np.uint8).tobytes()
cols=lambda v:b''.join(pl(v[:,c]) for c in range(7))
for f in sorted(glob.glob(sys.argv[1]+'/*.npz')):
    n=int(f[-6:-4]);z=np.load(f);s=json.loads(str(z['js']));g={};parts=[]
    for k in s['meta']:
        v,i=z[k+'|v'].astype('<i2'),z[k+'|i'].astype('<u2');a=len(blob);blob+=cols(v);b=len(blob);blob+=pl(i);g[k]=[a,len(v),b,len(i)]
        if k not in('B','T','GL','WHEEL'):parts.append([k,'mudflap' if k.startswith('mudflap') else k,s['meta'][k][2],HP.get(k,9)])
    del s['meta'];s['belt'].sort();s['rf'].sort();c=dict(key=KEYS[n],no=n,g=g,parts=parts,s=s);cars.append(c)
    q=f'{IN}/{n:02d}.npz'
    if os.path.exists(q): # its cabin, made by interiors/cab.py
        z=np.load(q);I=json.loads(str(z['js']));c['in']=I;c['gi']=G={}
        for k in I.pop('meta'):
            v,i=z[k+'|v'].astype('<i2'),z[k+'|i'].astype('<u2');a=len(blob);blob+=cols(v);b=len(blob);blob+=pl(i);G[k]=[a,len(v),b,len(i)]
h=json.dumps(dict(cars=cars),separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4);out=np.uint32(len(h)).tobytes()+h+blob
import base64;open('js/modeldata.js','w').write('// the car meshes, written by tools/pack-cars.py: a gzip file as base64 text, so any web host serves it\nexport default "'+base64.b64encode(gzip.compress(out,9,mtime=0)).decode()+'";\n');print(len(cars),'cars',round(len(out)/1e6,2),'MB, packed',round(len(gzip.compress(out,9))/1e6,2),'MB')

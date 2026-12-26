# Packs the light car meshes (one .npz per car, made in Blender) into js/modeldata.js.   python3 tools/pack-cars.py <folder of npz>
import sys,json,gzip,glob,numpy as np
KEYS={1:'cuneo',2:'corvo',3:'aurelia',4:'lierre',5:'borealis',6:'zest',7:'sorano',8:'orrin',9:'solstice',10:'vanguard',11:'calder',12:'halvard',13:'merle',14:'zuffen',15:'kestrel',16:'juno',17:'bastion',18:'pip',19:'solenne',20:'titan'}
HP={'rear wing':8,'left mirror':3.5,'right mirror':3.5,'splitter':5,'sun strip':1e6}
cars=[];blob=b''
for f in sorted(glob.glob(sys.argv[1]+'/*.npz')):
    n=int(f[-6:-4]);z=np.load(f);s=json.loads(str(z['js']));g={};parts=[]
    for k in s['meta']:
        v,i=z[k+'|v'].astype('<i2'),z[k+'|i'].astype('<u2');a=len(blob);blob+=v.tobytes();b=len(blob);blob+=i.tobytes();g[k]=[a,len(v),b,len(i)]
        if k not in('B','T','GL','WHEEL'):parts.append([k,'mudflap' if k.startswith('mudflap') else k,s['meta'][k][2],HP.get(k,9)])
    del s['meta'];s['belt'].sort();s['rf'].sort();cars.append(dict(key=KEYS[n],no=n,g=g,parts=parts,s=s))
h=json.dumps(dict(cars=cars),separators=(',',':')).encode();h+=b' '*(-(len(h)+4)%4);out=np.uint32(len(h)).tobytes()+h+blob
import base64;open('js/modeldata.js','w').write('// the car meshes, written by tools/pack-cars.py: a gzip file as base64 text, so any web host serves it\nexport default "'+base64.b64encode(gzip.compress(out,9,mtime=0)).decode()+'";\n');print(len(cars),'cars',round(len(out)/1e6,2),'MB, packed',round(len(gzip.compress(out,9))/1e6,2),'MB')

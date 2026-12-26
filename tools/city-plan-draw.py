# Draws tools/out/city-plan.json as a plan, north up as on the in-game map.  python3 tools/city-plan-draw.py out.jpg
import json,sys,base64,os,numpy as np,matplotlib
matplotlib.use('Agg');import matplotlib.pyplot as plt,matplotlib.patheffects as pe
from matplotlib.collections import PolyCollection,LineCollection
from matplotlib import font_manager as fm
from scipy.ndimage import distance_transform_edt as edt,gaussian_filter as gf,zoom
from PIL import Image
here=os.path.dirname(os.path.abspath(__file__));P=json.load(open(here+'/out/city-plan.json'));out=sys.argv[1]
for f in fm.findSystemFonts():
    if '/Inter-' in f and f.endswith(('Regular.otf','SemiBold.otf','Medium.otf','Bold.otf','Italic.otf')):fm.fontManager.addfont(f)
plt.rcParams['font.family']='Inter'
UX=(1125,-795);VY=(-690,845);W0,H0=1600,900
ppm=H0/(VY[1]-VY[0]);mw=(UX[0]-UX[1])*ppm
F=plt.figure(figsize=(16,9),dpi=200,facecolor='#f6f3ea');a=F.add_axes([0,0,mw/W0,1]);a.set_xlim(*UX);a.set_ylim(*VY);a.axis('off')
pt=lambda m:m*ppm*.72   # metres to points
L=P['level'];T=np.frombuffer(base64.b64decode(L['b']),'<i2').reshape(L['h'],L['w'])/50.
z=3;Z=zoom(T,z,order=1);g=L['g']/z;u=L['u0']+np.arange(Z.shape[1])*g*(L['w']-1)*z/(Z.shape[1]-1)/ (1);u=np.linspace(L['u0'],L['u0']+(L['w']-1)*L['g'],Z.shape[1]);v=np.linspace(L['v0'],L['v0']+(L['h']-1)*L['g'],Z.shape[0])
# land and hills, quiet
sm=gf(Z,2);gy,gx=np.gradient(sm,g);sh=np.clip(.0+(gx*.7-gy*.7)*.55,-.16,.10);h=np.clip(sm/130,0,1)[...,None]
low,hi=np.array([.905,.918,.830]),np.array([.800,.800,.715]);rgb=low*(1-h)+hi*h+sh[...,None]
USE=dict(tower='#6f86a6',old='#b9835a',lake='#79a6a8',shop='#d9a869',mill='#97705f',ware='#8f918c',house='#c9705e')
TINT=dict(tower='#d3dbe6',old='#ead6c4',lake='#d3e4e3',shop='#f1e0c4',mill='#e0d2ca',ware='#dcdcd6',house='#f0d8cf',park='#a9c78c',square='#e4e0d4')
hexc=lambda s:np.array([int(s[i:i+2],16)/255 for i in(1,3,5)])
near=np.ones(Z.shape,bool)
for e in P['edges']:
    if e.get('up') or e['k']=='dirt' and e.get('old'):continue
    q=np.array(e['pts']);i=np.clip(((q[:,0]-u[0])/(u[1]-u[0])).round().astype(int),0,len(u)-1);j=np.clip(((q[:,1]-v[0])/(v[1]-v[0])).round().astype(int),0,len(v)-1);near[j,i]=False
D=edt(near)*(u[1]-u[0]);from matplotlib.path import Path
UU,VV=np.meshgrid(u,v);pts=np.c_[UU.ravel(),VV.ravel()];todo=np.ones(len(pts),bool)
for d in P['districts']:
    m=Path(d['p']).contains_points(pts)&todo;todo&=~m;m=m.reshape(Z.shape)&(D<(46 if d['use']=='house' else 85));rgb[m]=rgb[m]*.12+hexc(TINT[d['use']])*.88
prom=(VV<-452)&(VV>-476)&(UU<262)&(UU>-440)&(sm>0);rgb[prom]=hexc('#b9cf9c')
water=gf(sm,1.2)<.4;rgb[water]=hexc('#a9cbd6');edge=water&(edt(water)<2.2);rgb[edge]=hexc('#86b3c2')
a.imshow(np.clip(rgb,0,1),extent=(u[0],u[-1],v[0],v[-1]),origin='lower',interpolation='bilinear',zorder=0,aspect='auto');a.set_xlim(*UX);a.set_ylim(*VY)
a.contour(u,v,sm,levels=np.arange(10,180,10),colors='#8f8c74',linewidths=.35,alpha=.55,zorder=1)
# buildings
polys={k:[] for k in USE}
for p in P['plots']:
    c,s=np.cos(p['yaw']),np.sin(p['yaw']);w,d=p['w']/2,p['d']/2
    if p['use']=='house':w*=.52;d*=.34
    else:w-=.3
    polys[p['use']].append([(p['u']+c*x*w+s*y*d,p['v']-s*x*w+c*y*d) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))])
for k,q in polys.items():a.add_collection(PolyCollection(q,facecolor=USE[k],edgecolor='#3d3a35',linewidth=.18,zorder=3))
# streets
E=P['edges'];grp=lambda f:[np.array(e['pts'])[:,:2] for e in E if f(e)]
def road(f,w,edgec,fill,z,extra=1.1):
    q=grp(f);a.add_collection(LineCollection(q,colors=edgec,linewidths=pt(w)+extra,capstyle='round',joinstyle='round',zorder=z));a.add_collection(LineCollection(q,colors=fill,linewidths=pt(w),capstyle='round',joinstyle='round',zorder=z+.1))
road(lambda e:e['k'] in('dirt','track'),6,'#a5875b','#e2c795',2)
road(lambda e:e['k'] in('street','lane','hill') and not e.get('up'),8,'#8b877c','#ffffff',2.2)
road(lambda e:e['k']=='main',9,'#6b675f','#f7f1c9',2.4)
road(lambda e:e['k']=='ave',14,'#6b675f','#fff6d8',2.6)
# on paper the ramps are pushed a little away from the viaduct, or they would vanish under its line
dk=np.array(P['deck']['P'])[:,:2]
for r in P['ramps']:
    q=np.array(r['P'])[:,:2];d=np.array([dk[np.argmin(((dk-p)**2).sum(1))] for p in q]);o=q-d;l=np.hypot(*o.T)[:,None];r['Q']=q+o/np.maximum(l,.1)*np.clip(l/10,0,1)*6.5
rq=[r['Q'] for r in P['ramps']]
a.add_collection(LineCollection(rq,colors='#7a3413',linewidths=pt(7)+1.2,capstyle='round',zorder=5));a.add_collection(LineCollection(rq,colors='#f7bb7c',linewidths=pt(7),capstyle='round',zorder=5.1))
road(lambda e:e['k']=='deck',13,'#7a2f0e','#e2742c',5.4,1.5)
dk=np.array(P['deck']['P'])[:,:2];a.plot(dk[:,0],dk[:,1],color='#fff',lw=.55,dashes=(5,4),zorder=5.7)
halo=[pe.withStroke(linewidth=2.6,foreground='#fffdf6')]
# ramp arrows, pointing down to the street
for r in P['ramps']:
    q=r['Q'];i,j=int(len(q)*.46),int(len(q)*.26);a.annotate('',xy=q[j],xytext=q[i],arrowprops=dict(arrowstyle='-|>',color='#5a240a',lw=1,mutation_scale=7),zorder=6)
# today's city
a.plot([330,330,-330,-330,330],[-270,270,270,-270,-270],color='#26364d',lw=1.5,dashes=(5,3),zorder=6.5,path_effects=[pe.withStroke(linewidth=3,foreground='#ffffffcc')])
def lab(x,y,t,s=8.6,c='#25231f',w='semibold',**k):a.text(x,y,t,fontsize=s,color=c,weight=w,ha='center',va='center',zorder=9,path_effects=halo,linespacing=1.15,**k)
lab(0,0,'Park',9.5,'#2f4a1f');lab(200,38,'Old Town');lab(-212,-38,'Financial\nDistrict');lab(238,-150,'Causeway\nQuarter');lab(-75,-300,'Lake Front');lab(-500,-292,'Works');lab(-410,350,'Foundry\nQuarter');lab(95,300,'Northside');lab(530,140,'Market\nQuarter')
lab(745,290,'West houses',10.5,'#7a2c1f');lab(-300,478,'North houses',9.5,'#7a2c1f');lab(420,-455,'Lake houses',8.2,'#7a2c1f');lab(-650,-345,'East\nhouses',8.2,'#7a2c1f');lab(-640,42,'Hill houses',8.2,'#7a2c1f')
lab(-40,-575,'Lake',9.5,'#3f7386',style='italic');lab(960,-520,'Lake',9.5,'#3f7386',style='italic')
def way(x,y,t,ha='center'):a.text(x,y,t,fontsize=7.4,color='#54493a',weight='medium',style='italic',ha=ha,va='center',zorder=9,path_effects=halo,linespacing=1.15)
way(1112,430,'to the west','left');way(498,800,'forest track','right');way(860,800,'to the north-west','center');way(-690,640,'to the north-east','center');way(-715,165,'mountain pass','center');way(330,-585,'lake causeway\nroad south','left');way(-690,-590,'lake road\neast','center');way(1075,-125,'to the west lake','left')
lab(-455,-560,'Lake Viaduct',9.2,'#8a3410')
a.text(-60,-262,"today's city",fontsize=7.6,color='#26364d',weight='semibold',ha='center',va='bottom',zorder=9,path_effects=halo)
way(110,-470,'Lakeside promenade')
# north and scale
x0,y0=1070,-640;a.plot([x0,x0-500],[y0,y0],color='#25231f',lw=3.2,solid_capstyle='butt',zorder=9);a.plot([x0-250,x0-500],[y0,y0],color='#fffdf6',lw=1.7,solid_capstyle='butt',zorder=9.1)
for d in(0,250,500):a.text(x0-d,y0+13,f'{d} m' if d else '0',fontsize=7.6,ha='center',va='bottom',color='#25231f',zorder=9,path_effects=halo)
a.annotate('',xy=(1070,812),xytext=(1070,742),arrowprops=dict(arrowstyle='-|>',color='#25231f',lw=1.8,mutation_scale=15),zorder=9);a.text(1070,722,'N',fontsize=11,weight='bold',ha='center',va='center',color='#25231f',zorder=9)
# the panel
b=F.add_axes([mw/W0,0,1-mw/W0,1]);pw=W0-mw;b.set_xlim(0,pw);b.set_ylim(H0,0);b.axis('off');b.axvline(0,color='#cfc9b8',lw=1)
s=P['sum'];x=26;tx=lambda y,t,z=9.6,c='#3a362f',w='regular',X=x,**k:b.text(X,y,t,fontsize=z,color=c,weight=w,va='center',**k)
tx(48,'Infina City, larger',19,'#1f1d1a','bold');tx(80,'Plan for approval. North is up, as on the in-game map.',9.4,'#6a655a')
total=s['innerKm2']+s['housesKm2']
rows=[('Built-up area',f"{total:.2f} km², {total/(.66*.54):.1f} times today's"),('Inner city',f"{s['innerKm2']:.2f} km², {s['innerKm2']/(.66*.54):.1f} times today's"),('Houses',f"{s['plots']['house']} plots, {s['west']} of them in the west"),('City streets',f"{sum(v for k,v in s['km'].items() if k in('street','ave','lane','hill','track')):.1f} km, {s['junctions']} junctions"),('Lake Viaduct',f"{s['viaduct']/1000:.1f} km, 4 ramps, 2 interchanges"),('Dead ends','none, and no roundabouts')]
y=124
for k,t in rows:tx(y,k,9.4,'#6a655a');tx(y,t,9.4,'#1f1d1a','semibold',X=x+150);y+=25
y+=14;tx(y,'Roads',11,'#1f1d1a','bold');y+=28
def ln(y,c,f,w,t,dash=None):b.plot([x,x+44],[y,y],color=c,lw=w+1.4,solid_capstyle='butt');b.plot([x,x+44],[y,y],color=f,lw=w,solid_capstyle='butt',**({'dashes':dash} if dash else {}));tx(y,t,9.4,X=x+58)
ln(y,'#7a2f0e','#e2742c',6,'Viaduct, 7 m above the streets');y+=25;ln(y,'#7a3413','#f7bb7c',3.6,'Ramp, arrow points down to the street');y+=25;ln(y,'#6b675f','#fff6d8',6,'Boulevard, four lanes');y+=25;ln(y,'#8b877c','#ffffff',3.8,'Street');y+=25;ln(y,'#6b675f','#f7f1c9',4.2,'Country road, stays as it is');y+=25;ln(y,'#a5875b','#e2c795',3,'Dirt road');y+=25
b.plot([x,x+44],[y,y],color='#26364d',lw=1.6,dashes=(5,3));tx(y,"Outline of today's city",9.4,X=x+58);y+=38
tx(y,'Buildings',11,'#1f1d1a','bold');y+=28
for k,t in[('tower','Offices and banks, 7 to 24 floors'),('old','Old Town, brick and stone, 3 to 6 floors'),('lake','Flats and hotels by the lake'),('shop','Flats over shops'),('mill','Old mills and workshops'),('ware','Warehouses and depots'),('house','Houses with gardens and drives')]:
    b.add_patch(plt.Rectangle((x,y-8),44,16,facecolor=TINT[k],edgecolor='#8b877c',lw=.6));b.add_patch(plt.Rectangle((x+12,y-5),20,10,facecolor=USE[k],edgecolor='#3d3a35',lw=.5));tx(y,t,9.4,X=x+58);y+=25
y+=16;tx(y,'District and street names are working names.',8.6,'#6a655a')
tmp='/tmp/_plan.png';F.savefig(tmp,dpi=200);Image.open(tmp).convert('RGB').resize((W0,H0),Image.LANCZOS).save(out,quality=92,subsampling=0)

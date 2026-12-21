import bpy as B, bmesh, math, random, sys, os
from mathutils import Vector as V
from math import pi,sin,cos
from pathlib import Path
root=Path(__file__).resolve().parent
os.chdir(root)
B.ops.wm.read_factory_settings(use_empty=True)
s=B.context.scene
random.seed(24)
def group(n):
 global col
 col=B.data.collections.new(n);s.collection.children.link(col)
def color(c):return tuple(((int(c[j:j+2],16)/255+.055)/1.055)**2.4 for j in (0,2,4))+(1,)
def mat(n,c,emit=0):
 m=B.data.materials.new(n);m.use_nodes=True;m.diffuse_color=color(c)
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=color(c);p.inputs['Roughness'].default_value=.61
 if emit:p.inputs['Emission Color'].default_value=color(c);p.inputs['Emission Strength'].default_value=emit
 return m
cream,fold,ivory,oak,wood,dark,red,plum,lilac,ink,glass,rose,blush,clay,lemon,blue,base,metal,peach=[mat(n,c) for n,c in zip('Custard Foil Milk Maple Cedar Espresso Persimmon Mulberry Orchid Cocoa Dusk Mochi Cheek Pot Honey Iris Pavement Pewter Apricot'.split(),'ffdd97 ffd27b ffeed8 c38c5d 895143 563536 e95039 74495b aa8086 372632 534656 fff0e6 f6a897 c76c43 ffcf79 8878ac caa6aa b99b92 e97842'.split())]
greens=[mat('Leaf '+str(i),c) for i,c in enumerate(['879143','afaa44','c9bd59','707b3c','a9ac57'])]
bulb=mat('Warm bulbs','ffcf76',3)
cache={}
def obj(n,data,p,m=None,rot=(0,0,0)):
 o=B.data.objects.new(n,data);col.objects.link(o);o.location=p;o.rotation_euler=rot
 if m and not data.materials:data.materials.append(m)
 return o
def mesh(n,v,f):
 d=B.data.meshes.new(n);d.from_pydata(v,[],f);d.update();return d
def bevel(o,r):
 if r:
  b=o.modifiers.new('Soft edges','BEVEL');b.width=r;b.segments=5;b.harden_normals=True
  o.modifiers.new('Planar normals','WEIGHTED_NORMAL')
 return o
def box(n,p,d,m,r=.025,rot=(0,0,0)):
 key=('b',d,m)
 if key not in cache:
  bm=bmesh.new();bmesh.ops.create_cube(bm,size=1)
  for v in bm.verts:v.co=V([a*b for a,b in zip(v.co,d)])
  me=B.data.meshes.new(n);bm.to_mesh(me);bm.free();cache[key]=me
 return bevel(obj(n,cache[key],p,m,rot),min(r,min(d)*.49))
def ball(n,p,d,m,rot=(0,0,0)):
 if m not in cache:
  bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=24,v_segments=14,radius=1)
  me=B.data.meshes.new(n);bm.to_mesh(me);bm.free()
  for f in me.polygons:f.use_smooth=True
  cache[m]=me
 o=obj(n,cache[m],p,m,rot);o.scale=d;return o
def cyl(n,p,r,h,m,rot=(0,0,0),r2=None):
 k=(r,h,m,r2)
 if k not in cache:
  bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,cap_tris=False,segments=40,radius1=r,radius2=r if r2==None else r2,depth=h)
  me=B.data.meshes.new(n);bm.to_mesh(me);bm.free();cache[k]=me
  for f in me.polygons:f.use_smooth=len(f.vertices)==4
 return bevel(obj(n,cache[k],p,m,rot),min(.012,r*.15,h*.23))
def line(n,pts,r,m,smooth=True):
 c=B.data.curves.new(n,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=3;c.resolution_u=10;c.use_fill_caps=True
 a=c.splines.new('BEZIER' if smooth else 'POLY')
 if smooth:
  a.bezier_points.add(len(pts)-1)
  for v,p in zip(a.bezier_points,pts):v.co=p;v.handle_left_type=v.handle_right_type='AUTO'
 else:
  a.points.add(len(pts)-1)
  for v,p in zip(a.points,pts):v.co=(*p,1)
 return obj(n,c,(0,0,0),m)
def rod(n,a,b,r,m):return line(n,[a,b],r,m,False)
def plate(n,x,yz,m,t):
 v=[(x+dx,y,z) for dx in (-t/2,t/2) for y,z in yz];k=len(yz)
 f=[tuple(reversed(range(k))),tuple(range(k,k*2))]+[(i,(i+1)%k,k+(i+1)%k,i+k) for i in range(k)]
 return bevel(obj(n,mesh(n,v,f),(0,0,0),m),.026)
X=(pi/2,0,0);Y=(0,pi/2,0)
font=B.data.fonts.load('C:/Windows/Fonts/YuGothB.ttc')
def text(t,p,h,m,ang=0):
 c=B.data.curves.new('Lettering','FONT');c.font=font;c.body=t;c.align_x='CENTER';c.align_y='CENTER';c.size=h;c.extrude=.004;c.bevel_depth=.002;c.resolution_u=5
 return obj(t,c,p,m,(pi/2,0,ang))
group('01   •   Sculta carton and pavement')
v=[];f=[]
for l in Path('shell.obj').read_text().splitlines():
 if l.startswith('v '):v.append(tuple(map(float,l.split()[1:])))
 if l.startswith('f '):f.append(tuple(int(a.split('/')[0])-1 for a in l.split()[1:]))
shell=mesh('Sculta manifold',v,f)

obj('Carton • shell.sculta',shell,(0,0,2.8),cream)
box('Island',(0,-.45,-.075),(5.56,5.22,.15),base,.072)
for x in [-2.38,-1.62,.26,1.22,2.29]:box('Curb joint',(x,-3.057,-.07),(.36,.014,.025),lilac)
for y in [-2.27,-1.3,.24,1.26]:box('Drainage',(2.57,y,0),(.024,.56,.009),lilac)
box('Folded seal',(0,0,5.58),(4.02,2.79,.091),fold,.045)
for side in (1,-1):
 plate('Tucked corner',side*2.012,[(-1.38,5.55),(-.19,4.63),(.02,4.64),(1.38,5.55),(1.31,5.61),(-1.31,5.61)],fold,.073)
 cyl('Rivet',(2.057*side,-.08,4.76),.046,.035,ivory,Y)
box('Print stripe',(-1.02,.16,5.635),(1.75,.17,.018),blue)
box('Hatch',(.96,.55,5.72),(1.03,1.25,.21),lilac,.094)
for y in [.23,.31]:box('Hatch grooves',(.96,y,5.824),(.87,.019,.012),wood)
box('Hatch label',(1.16,.81,5.83),(.39,.26,.019),ivory)
for x in [1.10,1.21]:cyl('Vent',(x,.81,5.844),.044,.01,lilac)
# Sweep a hollow bent drinking straw with fluted elbow.
a=[(-.64,5.62,0,.188),(-.64,6.18,0,.188)]
for i in range(1,37):
 u=pi*i/72;a.append((-.30-.34*cos(u),6.18+.34*sin(u),u,.19+.018*sin(12*u)**2))
a.extend([(1.01,6.52,pi/2,.188),(1.04,6.52,pi/2,.179)])
v=[];f=[];N=48
for x,z,u,r in a+[(x,z,u,.145) for x,z,u,r in reversed(a)]:
 for j in range(N):
  th=j*2*pi/N;v.append((x+r*cos(th)*cos(u),.39+r*sin(th),z-r*cos(th)*sin(u)))
for k in range(0,len(v),N):
 for j in range(N):f.append((k+j,k+(j+1)%N,(k+N+(j+1)%N)%len(v),(k+N+j)%len(v)))
straw=mesh('Bent tube',v,f)
for face in straw.polygons:face.use_smooth=True
obj('Milk straw',straw,(0,0,0),ivory)
cyl('Straw socket',(-.64,.39,5.642),.232,.048,oak)
group('02   •   Tea room')
box('Floor',(0,0,3.68),(3.72,2.58,.044),oak)
box('Threshold',(-.09,-1.365,3.68),(3.04,.15,.044),oak)
for x in [-1.605,-.86,-.1,.66,1.427]:box('Mullion',(x,-1.456,4.26),(.061,.096,1.22),oak,.012)
for z in [3.66,4.85]:box('Sill',(-.09,-1.46,z),(3.12,.124,.069),oak)
for i in range(10):box('Sunshade tile',(-1.52+i*.317,-1.532,4.928),(.315,.265,.059),oak,.018,(.3,0,0))
for x in [-1.22,-.47,.28,1.04]:
 rod('Flex',(x,-1.161,4.86),(x,-1.161,4.47),.009,wood);ball('Pendant',(x,-1.161,4.454),(.052,)*3,bulb)
for x in [-1.26,-.03,1.06]:
 box('Booth seat',(x,-.88,3.807),(.37,.51,.196),peach,.069)
 box('Seat back',(x,-.68,3.956),(.385,.12,.44),peach,.058)
for x in [-.67,.517]:
 cyl('Pedestal',(x,-.82,3.88),.043,.38,wood);cyl('Table',(x,-.82,4.066),.28,.048,ivory)
 cyl('Tea',(x,-.82,4.14),.049,.11,red)
for x in [-1.24,-.57,.17,.92]:
 cyl('Stool',(x,.027,4.016),.155,.065,oak)
 for j in [-1,1]:rod('Stool leg',(x+j*.13,.027,3.69),(x+j*.08,.027,4),.024,wood)
box('Counter',(-.1,.37,4.16),(2.97,.34,.082),oak)
for i in range(8):cyl('Tea tin',(-1.21+i*.31,.34,4.32),.09,.24,[red,cream,greens[0]][i%3])
group('03   •   Shopfront')
for z in [3.217,3.414]:box('Accent',(-1.15,-1.454,z),(1.07,.021,.099),ivory)
for x,z in [(-.38,2.64),(-.19,2.99),(0,3.34)]:
 for dx in [-.181,.181]:box('Carton ink',(x+dx,-1.46,z),(.093,.019,.33),blue,.008,(0,.49,0))
 box('Carton ink',(x-.074,-1.46,z-.125),(.38,.019,.079),blue,.008,(0,.13,0))
box('Milk stripe',(.29,-1.46,5.213),(1.39,.023,.138),ivory)
box('Tape',(.77,-1.48,5.22),(.139,.024,.45),blue,.01,(0,-.5,0))
ball('Brand',(-1.34,-1.449,5.17),(.327,.036,.177),red)
for x in [-1.49,-1.34,-1.19]:ball('Dots',(x,-1.489,5.164),(.034,.011,.034),ivory)
box('Cafe sign',(-.65,-1.545,2.91),(2.28,.19,.414),oak,.045)
text('飲みものカフェ',(-.65,-1.649,2.91),.348,dark)
box('Canopy',(1.064,-1.738,2.95),(1.293,.69,.237),red,.094,(.125,0,0))
for x in [.747,1.381]:box('Noren',(x,-2.022,2.455),(.64,.144,1.009),red,.067)
text('茶',(1.064,-2.103,2.49),1.005,mat('Tea ink','923026'))
box('Return',(1.644,-1.73,2.58),(.08,.516,.799),red)
for i in range(12):
 z=.167*(i+1);y=-1.35+i*.184
 box('Riser',(1.04,y-.075,z-.083),(.99,.034,.167),wood,.012)
 box('Tread',(1.04,y,z),(1.018,.216,.046),oak,.015)
for x in [.529,1.542]:box('Jamb',(x,-1.46,1.16),(.079,.11,2.32),oak)
box('Shutter rail',(-.71,-1.388,2.17),(1.88,.116,.37),wood)
for i in range(4):box('Shutter slat',(-.71,-1.469,2.324-i*.102),(1.855,.095,.094),oak,.016)
rod('Hanger',(-1.95,-1.234,3.21),(-2.26,-1.594,3.21),.054,ivory)
box('Blade sign',(-2.26,-1.98,3.19),(.281,.827,.955),plum,.09)
for side in [-1,1]:
 text('茶',(-2.26+side*.148,-1.98,3.19),.61,ivory,side*pi/2)

group('04   •   Mulberry delivery van')
cx=-.71
def van(n,p,d,m,b=.028,rot=(0,0,0)):return box(n,(p[0]+cx,p[1],p[2]),d,m,b,rot)
van('Body',(0,-1.377,.51),(1.474,2.37,.588),plum,.123)
van('Hood',(0,-2.245,.79),(1.453,.586,.18),plum,.073)
van('Parcel box',(0,-.674,1.081),(1.469,.91,1.194),lilac,.082)
van('Cab roof',(0,-1.62,1.565),(1.48,1.084,.124),plum,.061)
van('Cab liner',(0,-1.2,1.066),(1.415,.096,.969),dark)
van('Dashboard',(0,-2.001,.883),(1.278,.25,.079),dark)
for k in [-1,1]:
 for yy in [-1.997,-.743]:
  cyl('Tyre',(cx+.688*k,yy,.26),.263,.188,ink,Y)
  cyl('Wheel',(cx+.791*k,yy,.26),.15,.037,plum,Y)
  cyl('Cap',(cx+.818*k,yy,.26),.088,.024,metal,Y)
 van('Seat',(.326*k,-1.497,1.05),(.522,.245,.723),lilac,.118,(-.11,0,0))
 van('Headrest',(.326*k,-1.484,1.364),(.348,.183,.193),lilac,.076)
 van('A pillar',(.672*k,-2.09,1.154),(.103,.11,.815),plum,.032,(-.196,0,0))
 van('B pillar',(.672*k,-1.241,1.146),(.112,.15,.81),plum)
 van('Door',(.723*k,-1.67,.787),(.051,.814,.306),plum)
 van('Handle',(.756*k,-1.407,.874),(.033,.15,.036),metal)
 van('Mirror',(.793*k,-2,1.125),(.158,.119,.245),plum,.05)
 van('Light',(.554*k,-2.565,.573),(.284,.09,.174),lemon,.041)
van('Bumper',(0,-2.542,.376),(1.52,.148,.18),oak,.053)
for i in range(4):van('Grille',(0,-2.57,.506+i*.064),(.76,.066,.038),metal)
van('Number plate',(0,-2.635,.346),(.541,.045,.19),ivory)
for x in (-.106,.106):ball('Plate eye',(cx+x,-2.662,.361),(.016,.009,.022),dark)
line('Smile',[(cx-.049,-2.664,.348),(cx,-2.666,.316),(cx+.049,-2.664,.348)],.009,dark)
line('Wheel',[(cx-.31+.138*cos(i*pi/12),-1.85,.943+.127*sin(i*pi/12)) for i in range(25)],.018,ink)
group('05   •   Service elevations')
def window(k,y,z,w,h,pair=True):
 x=k*2.008
 for side in (-1,1):
  box('Sash',(x,y+side*(w-.057)/2,z),(.069,.057,h),wood,.009)
  box('Sash',(x,y,z+side*(h-.06)/2),(.069,w-.114,.06),wood,.009)
 box('Glazing',(x+k*.041,y,z),(.026,w-.114,h-.12),glass)
 box('Ledge',(x+k*.039,y,z-h/2),(.126,w+.021,.063),oak)
 if pair:box('Divider',(x+k*.07,y,z),(.059,.065,h),wood)
window(1,.007,4.208,1.73,1.224)
window(1,.672,1.21,.529,.875,False)
window(-1,.402,4.194,1.36,1.142)
box('Rear door',(.95,1.471,1.116),(1.12,.105,2.232),wood,.047)
box('Rear panel',(.95,1.538,1.117),(.976,.052,2.112),oak)
for z in [.22,.293,.366,1.73,1.81,1.89]:box('Slot',(.95,1.572,z),(.58,.035,.032),dark)
ball('Knob',(.576,1.615,1.1),(.065,)*3,lemon)
for side in (-1,1):
 box('Rear casing',(-.81+side*.7425,1.48,4.097),(.095,.13,.968),wood,.012)
 box('Rear casing',(-.81,1.48,4.097+side*.448),(1.39,.13,.072),wood,.012)
box('Divider',(-.81,1.55,4.097),(.055,.042,.824),wood)
for x in [-1.169,-.452]:box('Frosted glass',(x,1.55,4.097),(.666,.043,.824),metal)
line('Downpipe',[(-1.764,1.425,5.2),(-1.764,1.608,5.07),(-1.764,1.608,4.51),(-1.764,1.608,.48),(-1.764,1.628,.213),(-1.764,1.765,.139)],.055,ivory)
for z in [.65,2.97,4.75]:box('Bracket',(-1.764,1.571,z),(.194,.183,.069),oak)
box('Louver',(-2.014,.455,.85),(.087,1.018,.686),wood)
for j in range(6):box('Vent',(-2.078,.455,.593+j*.1),(.09,.896,.052),oak)
line('Conduit',[(-1.826,-1.405,4.249),(-2.083,-1.31,4.205),(-2.084,-.901,4.03),(-2.084,-.89,3.62),(-2.084,-.89,2.57),(-2.084,-.863,2.404),(-2.084,-.509,2.197),(-2.084,-.496,1.78),(-2.084,-.496,.065)],.052,ivory)
for z in [3.08,3.69]:box('Clamp',(-2.076,-.89,z),(.146,.18,.063),oak)
box('Switch',(-2.087,-.499,1.602),(.187,.396,.392),metal)
box('AC shelf',(2.197,.623,2.33),(.554,1.136,.073),wood)
box('Compressor',(2.209,.623,2.655),(.396,.931,.592),metal,.058)
cyl('Fan recess',(2.411,.502,2.665),.208,.017,dark,Y)
for i in range(5):box('Fan grille',(2.43,.502,2.665),(.019,.395,.018),ivory,.008,(i*pi/5,0,0))
cyl('Motor',(2.459,.502,2.665),.071,.043,metal,Y)
for j in range(4):box('Vent',(2.412,.918,2.535+j*.068),(.022,.168,.031),wood)
line('Cooling line',[(2.17,.867,2.959),(2.133,1.06,3.021),(2.103,1.06,3.448),(2.098,.853,3.669)],.044,ivory)
for y,z in [(-1.13,3.05),(1.09,5.05),(-.36,.48),(.18,2.7)]:
 for j in [0,.071]:rod('Ink dash',(2.006,y+j,z),(2.006,y+j+.041,z+.116),.011,oak)
for x,z in [(-1.78,1.032),(-1.758,3.759),(1.799,2.034),(.095,5.426),(-.58,5.26)]:
 for j in [0,.057]:rod('Crease',(x+j,-1.46,z),(x+j+.034,-1.46,z+.102),.01,oak)
for z in (1.202,1.299,1.396,1.493):
 box('Door trim',(.95,1.578,z),(.73,.02,.015),wood)
group('06   •   Garden and ivy')
def leaf(p,tip,w):
 a,b=V(p),V(tip);d=b-a
 o=ball('Leaf',(a+b)/2,(w,w*.58,d.length/2),random.choice(greens))
 o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
def sprig(p,r):
 for i in range(8):
  a=2.4*i;u=random.uniform(.46,1)
  leaf(p,V(p)+V((cos(a)*.79,sin(a)*.79,u))*r,r*.166)
def pot(x,y,r,h):
 cyl('Planter',(x,y,r*.63),.67*r,1.26*r,clay,r2=r)
 cyl('Pot lip',(x,y,r*1.19),1.06*r,.21*r,clay)
 cyl('Soil',(x,y,r*1.303),r*.87,.021,dark)
 z=r*1.31
 line('Stem',[(x,y,z),(x+.083,y,z+h*.55),(x-.039,y,z+h)],.013,wood)
 for i in range(10):
  a=i*2.4;f=i/11
  d=min(.36,h*.42)
  p=(x+.068*sin(f*4),y,z+f*h)
  leaf(p,V(p)+V((cos(a),sin(a),.52))*d,.164*d)
 sprig((x-.034,y,z+h),min(.217,h*.23))
for a in [(2.263,-.944,.203,1.539),(2.312,-1.355,.155,.58),(2.081,-1.678,.129,.24),(-.124,1.778,.17,.64),(-.604,1.769,.122,.266),(-2.337,.876,.176,.963)]:pot(*a)
for x,y,z,r in [(-1.919,-1.669,0,.289),(.301,-1.802,0,.25),(2.368,-1.683,0,.202),(2.08,.918,0,.181),(-2.22,.19,0,.287),(-1.679,-.874,5.63,.2),(-1.173,-.954,5.63,.109),(1.655,.711,5.638,.219),(-2.27,-1.93,3.676,.177),(2.237,.897,2.958,.153),(1.819,-2.567,0,.14)]:sprig((x,y,z),r)
for x,y,z,n in [(1.574,-1.565,4.214,25),(1.727,-1.631,3.509,21),(1.445,-1.739,3.314,7),(.684,-1.842,3.293,7),(-1.724,-1.656,3.252,16)]:
 line('Vine',[(x,-1.426,z-.1),(x,y,z),(x,y,z-n*.054)],.02,greens[3])
 for i in range(n):
  p=(x+.046*sin(i),y-.024*cos(i),z-i*.054)
  for k in [-1,1]:
   leaf(p,V(p)+V((k*random.uniform(.066,.152),-.074,random.uniform(-.149,.032))),.051)
for x,z in [(1.42,3.109),(.67,3.086),(1.188,3.103)]:sprig((x,-1.83,z),.173)
group('07   •   Mochi rabbits')
def bun(x,y,z,r,a):
 def part(n,p,d,m,tilt=0):
  u,v,w=p
  ball(n,(x+r*(cos(a)*u-sin(a)*v),y+r*(sin(a)*u+cos(a)*v),z+r*w),tuple(r*q for q in d),m,(0,tilt,a))
 part('Mochi',(0,0,.62),(1,.824,.719),rose)
 part('Pom',(0,.821,.44),(.286,)*3,rose)
 for k in [-1,1]:
  part('Paw',(k*.594,-.517,.158),(.249,.222,.153),rose)
  part('Ear',(k*.299,.037,1.36),(.173,.181,.426),rose,k*.31)
  part('Pink',(k*.308,-.109,1.4),(.09,.054,.26),blush,k*.31)
  part('Cheek',(k*.497,-.701,.569),(.113,.049,.065),blush)
  part('Eye',(k*.316,-.779,.74),(.059,.046,.064),ink)
 part('Nose',(0,-.825,.6),(.061,.025,.041),wood)
for params in [(-.102,-.954,5.63,.203,.91),(.571,-.555,5.63,.185,-.65),(1.093,-1.05,5.63,.268,-.63),(-.602,-1.726,1.632,.194,-.374),(-1.366,-2.871,.003,.164,.994),(.915,-2.185,0,.186,-2.22)]:bun(*params)
group('08   •   Pavement menu')
for x in [1.719,2.088]:
 for k in [-1,1]:rod('A frame',(x,-2.307+k*.201,.013),(x,-2.307,.908),.031,oak)
box('Chalkboard',(1.904,-2.432,.529),(.543,.074,.743),ivory,.035,(-.214,0,0))
for i,t in enumerate(['お茶','珈琲','牛乳']):
 o=text(t,(1.901,-2.478-i*.038,.722-i*.167),.16,wood);o.rotation_euler.x-=.214

group('09   •   Photography')
box('Sweep',(0,0,-.27),(180,180,.23),mat('Custard backdrop','f3d89e',.64),0)
def aim(o,target):o.rotation_euler=(V(target)-o.location).to_track_quat('-Z','Y').to_euler()
def area(n,p,power,size,c):
 l=B.data.lights.new(n,'AREA');l.energy=power;l.shape='DISK';l.size=size;l.color=c
 aim(obj(n,l,p),(0,0,2.5))
area('Morning',(-5,-4,10),1350,4,(1,.84,.67))
area('Fill',(4,-6,6),389,6,(1,.86,.85))
area('Rim',(-1,4,9),780,4,(1,.82,.62))
for x in [-.86,.717]:
 l=B.data.lights.new('Cafe glow','POINT');l.energy=10;l.color=(1,.55,.203);l.shadow_soft_size=.35
 obj('Glow',l,(x,-.879,4.462))
s.world=B.data.worlds.new('Apricot sky');s.world.color=(.51,.421,.406)
cam=B.data.cameras.new('Portrait');cam.type='ORTHO';cam.ortho_scale=9.39
s.camera=obj('Hero',cam,(9,-13,8.34));aim(s.camera,(0,-.45,2.98))
s.render.engine='CYCLES'
try:
 prefs=B.context.preferences.addons['cycles'].preferences;prefs.compute_device_type='OPTIX';prefs.get_devices()
 for d in prefs.devices:d.use=d.type=='OPTIX'
 if any(d.use for d in prefs.devices):s.cycles.device='GPU'
except Exception:pass
s.cycles.samples=12;s.cycles.max_bounces=4;s.cycles.use_denoising=True
s.render.resolution_x=s.render.resolution_y=720;s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'

s.render.filepath='//hero.png'
s.render.resolution_x=s.render.resolution_y=1440
s.cycles.samples=48
B.context.preferences.filepaths.save_version=0
for screen in B.data.screens:
 for area in screen.areas:
  if area.type=='VIEW_3D':
   view=area.spaces.active
   view.region_3d.view_perspective='CAMERA'
   view.region_3d.view_camera_zoom=8
   view.overlay.show_overlays=False
   view.shading.color_type='MATERIAL'
   view.shading.show_cavity=True
   view.shading.show_shadows=True
B.context.view_layer.update()
# Convert only the lettering to meshes so the file is independent of local fonts.
for o in list(s.objects):
 if o.type=='FONT':o.select_set(True);B.context.view_layer.objects.active=o
B.ops.object.convert(target='MESH')
B.ops.object.select_all(action='DESELECT')
B.ops.wm.save_as_mainfile(filepath=str(root/'CartonCafe.blend'))
def render(n,size,samples):
 s.render.resolution_x=s.render.resolution_y=size;s.cycles.samples=samples
 s.render.filepath=str(root/(n+'.png'));B.ops.render.render(write_still=True)
render('hero',1440,40)
cam.ortho_scale=7.86
B.data.objects['Sweep'].hide_render=True
s.world.use_nodes=True
nodes=s.world.node_tree.nodes;links=s.world.node_tree.links
env=nodes.get('Background')
env.inputs[0].default_value=(.51,.421,.406,1)
bg=nodes.new('ShaderNodeBackground');bg.inputs[0].default_value=(1.35,1.022,.645,1)
mix=nodes.new('ShaderNodeMixShader')
links.new(nodes.new('ShaderNodeLightPath').outputs[0],mix.inputs[0])
links.new(env.outputs[0],mix.inputs[1]);links.new(bg.outputs[0],mix.inputs[2])
links.new(mix.outputs[0],nodes.get('World Output').inputs[0])
for n,x,y in [('front',0,-14),('right',14,0),('rear',0,14),('left',-14,0)]:
 s.camera.location=(x,y-.45,3.28);aim(s.camera,(0,-.45,3.28));render(n,900,18)
for o in list(s.objects):
 if o.type in {'MESH','CURVE'} and o.name!='Sweep':o.select_set(True);B.context.view_layer.objects.active=o
B.ops.object.convert(target='MESH')
print('Exporting',len(B.context.selected_objects),'objects')
B.ops.export_scene.gltf(filepath=str(root/'CartonCafe.glb'),export_format='GLB',use_selection=True,export_apply=True,export_animations=False)




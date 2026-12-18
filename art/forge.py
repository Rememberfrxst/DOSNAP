"""Procedural DOSNAP fleet. Dimensions in metres. +Y forward, Z up."""
import bpy as b, math, os, bmesh
from math import sin,cos,pi,sqrt,exp
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
root=os.path.dirname(os.path.abspath(__file__))
mats={}
for name,col in dict(paint='ff4811',glass='102039',rubber='151523',carbon='242333',black='070914',alloy='adb5c5',led='ff1133',white='fdffff',brake='ffc735',tint='640815').items():
    m=b.data.materials.new(name)
    m.diffuse_color=[(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    mats[name]=m

def mesh(vertices,faces,mat,smooth=False):
    me=b.data.meshes.new(mat)
    me.from_pydata(vertices,[],faces)
    me.materials.append(mats[mat])
    bm=bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for f in bm.faces: f.smooth=smooth
    bm.to_mesh(me)
    bm.free()
    o=b.data.objects.new(mat,me)
    b.context.collection.objects.link(o)
    return o

def loft(rows,mat,smooth=True,caps=True):
    n=len(rows[0])
    faces=[]
    for j in range(len(rows)-1):
        for i in range(n):
            a=j*n+i
            c=j*n+(i+1)%n
            faces.append((a,c,c+n,a+n))
    if caps:
        faces.extend([tuple(range(n)),tuple(range(n*(len(rows)-1),n*len(rows)))])
    return mesh(sum(rows,[]),faces,mat,smooth)

def strip(path,r,mat,n=6):
    pts=[Vector(p) for p in path]
    rows=[]
    for i,p in enumerate(pts):
        d=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        if i==0: norm=d.orthogonal().normalized()
        v=d.cross(norm).normalized()
        norm=v.cross(d)
        rows.append([p+norm*(r*cos(2*pi*k/n))+v*(r*sin(2*pi*k/n)) for k in range(n)])
    loft(rows,mat)

def box(p,size,mat,r=.009,rot=(0,0,0)):
    from mathutils import Euler
    matrix=Euler(rot).to_matrix()
    x,y,z=[a*.5 for a in size]
    o=loft([[Vector(p)+matrix@Vector((i*x,j*y,k*z)) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]] for k in [-1,1]],mat,False)
    if r:
        mod=o.modifiers.new('Fillet','BEVEL')
        mod.width=r
        mod.segments=2
        o.modifiers.new('Weighted','WEIGHTED_NORMAL')

def join(name):
    b.ops.object.select_all(action='SELECT')
    for o in b.context.scene.objects:
        o.select_set(False)
        if not o.name.startswith('part_'):
            o.select_set(True)
            b.context.view_layer.objects.active=o
    b.ops.object.convert(target='MESH')
    b.ops.object.join()
    b.context.object.name='part_'+name
    return b.context.object

def interp(y,points):
    for (l,a),(r,v) in zip(points,points[1:]):
        if y<=r:
            return a+(v-a)*(y-l)/(r-l)
    return points[-1][1]

def wheel(kind):
    def turn(profile,mat):
        rows=[[(x,r*cos(i*pi/20),r*sin(i*pi/20)) for i in range(40)] for x,r in profile]
        loft(rows,mat,True,False)
    turn([(-.14,.28),(-.143,.344),(-.136,.373),(-.116,.387),(-.1,.39),(.107,.39),(.131,.381),(.141,.353),(.145,.318),(.137,.29)],'rubber')
    for r in [.319,.35,.358]:
        turn([(.141,r),(.146,r+.002),(.141,r+.005)],'carbon')
    turn([(-.13,.3),(.129,.3),(.147,.31),(.155,.307),(.154,.293),(.141,.283),(.03,.284)],'alloy')
    turn([(.08,.001),(.08,.26),(.09,.263),(.093,.258),(.093,.001)],'carbon')
    turn([(.094,.001),(.094,.239),(.096,.246),(.096,.088)],'alloy')
    turn([(.13,.002),(.147,.069),(.157,.071),(.165,.052),(.165,.001)],'black')
    turn([(.164,.028),(.168,.034),(.162,.038)],'alloy')
    # Cross-drilled rotor faces, with a fixed caliper on the chassis.
    holes=[]
    for r,phase in [(.182,0),(.218,.087)]:
        for j in range(18):
            a=j*pi/9+phase
            holes.extend([(.097,r*cos(a)+.009*cos(k*pi/3),r*sin(a)+.009*sin(k*pi/3)) for k in range(6)])
    mesh(holes,[tuple(range(i,i+6)) for i in range(0,len(holes),6)],'black')
    for x in [-.072,-.022,.022,.072]:
        turn([(x-.006,.389),(x,.391),(x+.006,.389)],'black')
    turn([(.155,.273),(.16,.28),(.158,.288)],'black')
    n=[5,10,6,7,9,5,12][kind]
    for i in range(n):
        a=i*2*pi/n
        for j in ([-1,1] if kind!=1 else [1]):
            rows=[]
            for rad,depth,w,ang in [(.044,.154,.021,0),(.13,.116,.018,.038*j),(.275,.149,.012,.161*j),(.3,.143,.016,.193*j)]:
                ang+=a+.18*kind*rad
                rows.append([(depth+x,rad*cos(ang)-q*sin(ang),rad*sin(ang)+q*cos(ang)) for x,q in [(-.018,-w),(.003,-w),(.009,-w*.6),(.009,w*.6),(.003,w),(-.018,w)]])
            loft(rows,'alloy' if j>0 or kind==2 else 'carbon',False)
    for i in range(5):
        a=i*2*pi/5
        box((.166,.052*cos(a),.052*sin(a)),(.012,.014,.013),'alloy',0)
    return join('rim')

def make(kind,name):
    # Sport coupe, all-wheel drive sportback, mid-engine berlinetta, track estate
    roof=[1.403,1.433,1.212,1.555,1.245,1.369,1.545][kind]
    shoulder=[1.003,1.042,.888,1.09,.902,1.047,1.045][kind]
    base=[1.397,1.466,1.353,1.49,1.372,1.462,1.355][kind]
    rear=[-1.48,-1.875,-1.85,-2.16,.33,-1.866,-2.24][kind]
    apex=[-.72,-.886,-.444,-1.665,.415,-.675,-1.672][kind]
    front=[.96,1.21,1.43,1.25,1.17,.92,1.23][kind]
    end=[.2,.26,.36,.295,.46,.063,.4][kind]
    width=[.994,1.01,1.045,1.025,1.044,1.072,.983][kind]
    def w(y):
        return width-.053+(.085 if y<0 else .075)*exp(-((abs(y)-base)/.585)**2)-.093*max(0,(abs(y)-1.98)/.34)**2
    def top(y):
        return interp(y,[(-2.31,shoulder-.132),(-2.258,shoulder-.042),(-2.07,shoulder),(-1.65,shoulder+.009),(-.43,shoulder-.011),(.82,shoulder-.043),(1.45,shoulder-.07),(2.09,shoulder-.148),(2.246,shoulder-.211),(2.31,shoulder-.315)])
    def arch(y):
        d=abs(abs(y)-base)
        return .149+min(1,max(0,(.465-d)*70))*(.244+sqrt(max(0,.458**2-d*d)))
    ys=sorted(set([round(i*.05,4) for i in range(-45,46)]+[-2.31,-2.295,-2.278,2.31,2.295,2.278]+[round(s*base+.464*cos(i*pi/26),5) for s in (-1,1) for i in range(27)]))
    rows=[]
    for y in ys:
        h=top(y)
        a=arch(y)
        flare=exp(-((abs(y)-base)/.52)**2)
        crown=max(h-.035+flare*(.089 if y<0 else .064),a+.056)
        x=w(y)
        side=[(.745,a-.022),(x-.046,a),(x-.009,a+.018),(x-.004,a+.064*(crown-a)),(x-.026,a+.28*(crown-a)),(x-.024,a+.45*(crown-a)),(x-.003,a+.72*(crown-a)),(x+.002,a+.74*(crown-a)),(x-.002,a+.805*(crown-a)),(x-.015,a+.925*(crown-a)),(x-.047,crown-.011),(x-.112,crown),(.742,h+.004),(.63,h+.001),(.61,h-.011),(.48,h-.006),(.26,h+.006)]
        # Form a waist above the rocker, broad rear haunches and two ridges
        # that taper from the A pillars towards the front grille.
        waist=exp(-((y+.19)/.72)**2)
        for k in [4,5]:
            side[k]=(side[k][0]-.041*waist,side[k][1])
        hood=max(0,min(1,(y-.84)/.41,(2.24-y)/.27))
        crease=(2.25-y)*.147
        for k,u,v in [(13,.45,.02),(14,.42,.003),(15,.336,-.009)]:
            a1,z1=side[k]
            side[k]=(a1+hood*(u+crease-a1),z1+hood*v)
        rows.append([(i,y,z) for i,z in side]+[(-i,y,z) for i,z in reversed(side)])
    loft(rows,'paint')
    box((0,0,.247),(1.59,4.39,.254),'black',.036)
    # Undertray, suspension links, heat shields and exhaust routing are
    # exposed when the car rolls. Use the existing chassis draw batches.
    box((0,0,.114),(.63,3.58,.029),'carbon',0)
    for axle in [-base,base]:
        box((0,axle,.141),(.66,.47,.124),'carbon',.031)
        for s in [-1,1]:
            for j in [-1,1]:
                strip([(s*.328,axle+j*.27,.089),(s*.792,axle,.175)],.029,'alloy')
    for s in [-1,1]:
        box((s*.574,0,.111),(.314,1.93,.038),'carbon',.012)
        box((s*.24,-.558,.102),(.166,.578,.092),'carbon',.037)
        strip([(s*x,y,z) for x,y,z in [(.668,-2.26,.29),(.398,-1.9,.102),(.24,-1.17,.082),(.24,-.286,.083),(.125,.19,.082),(.125,1.15,.084),(.309,1.55,.102)]],.037,'alloy',8)
        for j in range(-1,2):
            box((s*.564,j*.69,.087),(.418,.04,.029),'black',0)
    # Roof, B pillars and glass canopy
    def canopy(y):
        t=max(0,min(1,(y-rear)/(apex-rear),(front-y)/(front-end)))
        t=t*(1.55-.55*t)
        z=top(y)
        return z+(roof-z)*t+.018*cos((y+.17)*2),.889-t*.203
    points=sorted(set([rear,apex,end,front]+[rear+(front-rear)*i/38 for i in range(1,38)]))
    rows=[]
    for y in points:
        h,x=canopy(y)
        z=top(y)-.032
        side=[(.878,z),(.863,z+.048),(x+.047,h-.071),(x+.021,h-.028),(x-.012,h-.007),(.52,h+.01),(.29,h+.022)]
        rows.append([(i,y,v) for i,v in side]+[(-i,y,v) for i,v in reversed(side)])
    loft(rows,'glass')
    rows=[]
    for i in range(13):
        y=apex+(end-apex)*i/12
        h,x=canopy(y)
        side=[(.699,h-.04),(.688,h+.006),(.59,h+.019),(.32,h+.035)]
        rows.append([(u,y,v) for u,v in side]+[(-u,y,v) for u,v in reversed(side)])
    loft(rows,'carbon' if kind in (0,2,4) else 'paint')
    # Third stop lamp, recessed rear glass border and fine heating elements.
    if kind not in (2,4):
        y=apex-(apex-rear)*.084
        h=canopy(y)[0]
        box((0,y,h+.026),(.49,.049,.026),'black',.008)
        box((0,y-.021,h+.031),(.421,.019,.015),'led',.005)
        for i in range(1,7):
            y=rear+(apex-rear)*(.14+.104*i)
            h,x=canopy(y)
            strip([(u,y,h+z) for u,z in [(-.59,.009),(-.29,.024),(.29,.024),(.59,.009)]],.0018,'carbon',4)
    for y in [front-.026]+([rear+.036] if kind!=4 else []):
        h,x=canopy(y)
        strip([(u,y,h+z) for u,z in [(-.829,-.007),(-.52,.01),(-.29,.022),(.29,.022),(.52,.01),(.829,-.007)]],.011,'black')
    # Cabin, bucket seats, steering column and dashboard. The helmet and wheel
    # are articulated under the player chassis at runtime.
    box((0,-.148,shoulder+.023),(1.552,1.347,.073),'black',.032)
    box((0,.498,shoulder+.064),(1.505,.29,.096),'carbon',.031)
    for side in [-1,1]:
        box((side*.392,-.481,shoulder+.123),(.452,.189,.284),'carbon',.071,(-.2,0,0))
        box((side*.392,-.522,shoulder+.245),(.263,.141,.192),'black',.061)
        if kind==4:
            strip([(side*(.415+.239*cos(i*pi/18)),-.66,.927+.393*sin(i*pi/18)) for i in range(19)],.035,'alloy',10)
            loft([[(side*.408+dx,y,.909+dz*h) for dx,dz in [(-.26,0),(-.19,.145),(-.123,.208),(0,.234),(.123,.208),(.19,.145),(.26,0)]] for y,h in [(-1.94,.15),(-1.31,.58),(-.754,1)]],'paint')
            box((side*.212,-1.915,1.012),(.269,.34,.03),'carbon',.01,(-.22,0,0))
        elif kind==5:
            for l,r in [(-2.23,-1.87),(.963,2.277)]:
                strip([(side*.22,y,top(y)+.005) for y in ys if l<y<r],.011,'alloy')
                rows=[]
                for y in ys:
                    if l<y<r:rows.append([(side*x,y,top(y)+z) for x,z in [(.042,.011),(.188,.011),(.188,.017),(.042,.017)]])
                loft(rows,'black',False)
            box((side*.119,-.31,roof+.057),(.159,.71,.018),'carbon')
            box((side*.285,1.325,top(1.325)+.039),(.24,.478,.097),'black',.026,(-.082,0,0))
        elif kind==6:
            box((side*.686,-1.72,roof+.035),(.052,.3,.158),'black',.01)
            box((side*.938,-.15,.359),(.071,1.6,.139),'white',.015,(-.165,0,0))
            for j in range(3):
                box((side*.954,-.402+j*.179,.445),(.073,.097,.275),'tint',.01,(.57,0,0))
    if kind==6:
        box((0,-1.794,roof+.115),(1.774,.32,.059),'paint',.018,(-.16,0,0))
        box((0,-.19,roof+.091),(.491,.397,.097),'carbon',.039)
        for i in range(4):
            x=(i-1.5)*.251
            for radius,m,d in [(.125,'black',2.39),(.092,'white',2.398)]:
                loft([[(x+radius*cos(j*pi/12),y,.724+radius*sin(j*pi/12)) for j in range(24)] for y in [2.19,d]],m,False)
    if kind==5:
        box((0,-2.317,.826),(1.762,.059,.229),'black',.031)
        box((0,-2.188,1.066),(1.871,.164,.095),'paint',.041,(-.22,0,0))
    if kind==4:
        strip([(x,-2.234+.113*x*x,.898+.098*x*x) for x in [-.966,-.84,-.6,0,.6,.84,.966]],.04,'paint')
        box((0,-2.339,.735),(1.77,.034,.031),'led')

    for s in [-1,1]:
        strip([(s*canopy(y)[1],y,canopy(y)[0]-.018) for y in points],.033,'paint')
        strip([(s*.872,y,top(y)+.011) for y in points],.013,'alloy' if kind in (1,3) else 'black')
        for y in ([] if kind==4 else [-.27,apex] if kind in (1,3,6) else [-.55]):
            strip([(s*.861,y,top(y)),(s*.728,y-.12,canopy(y-.12)[0]-.046)],.043,'black')
        if kind==3:
            strip([(s*.57,-1.69,roof),(s*.57,-1.46,roof+.073),(s*.57,.1,roof+.078),(s*.57,.29,roof)],.019,'alloy')
        for center in [-base,base]:
            strip([(s*(w(y)+.004),y,arch(y)+.01) for y in ys if abs(y-center)<.463],.016,'carbon' if kind==3 else 'paint')
            box((s*(width-.015),center-.197,.402),(.041,.082,.21),'brake',.019)
        # Fender shut line, skirt crease and the lower brake cooling duct.
        strip([(s*(w(y)-.021),y,top(y)-.094) for y in ys if 1.85<y<2.23],.004,'carbon')
        strip([(s*(w(y)-.003),y,.197+.061*(y-.33)**2) for y in [-.881,-.71,-.46,-.12,.27,.59,.85]],.011,'carbon')
        for j in range(3):
            y=.579+.076*j
            box((s*(w(y)-.025),y,.526+.019*j),(.026,.035,.164),'black',.009,(-.39,0,0))
        box((s*.931,0,.153),(.152,2*base-.62,.112),'carbon',.034)
        strip([(s*.993,-.985,.175),(s*.997,.55,.158),(s*1.002,.963,.216)],.016,'paint')
        for y in ([-.85,-.18,.835] if kind in (1,3) else [-.798,.839]):
            strip([(s*(w(y)-dx),y+off,z) for dx,off,z in [(0,0,top(y)-.058),(-.003,0,.78),(.034,.015,.57),(.032,.026,.31),(0,.048,.19)]],.006,'black')
        for y in ([-.68,-.053] if kind in (1,3) else [-.652]):
            box((s*w(y),y,shoulder-.237),(.023,.162,.029),'carbon',.012)
        strip([(s*.839,.625,shoulder),(s*.979,.558,shoulder+.09)],.028,'black')
        box((s*1.039,.554,shoulder+.122),(.229,.14,.107),'paint' if kind!=1 else 'alloy',.049)
        box((s*1.041,.482,shoulder+.124),(.179,.01,.065),'glass',.013)
        strip([(s*.993,.62,shoulder+.115),(s*1.094,.616,shoulder+.115),(s*1.139,.578,shoulder+.115)],.007,'white')
        if kind==2:
            strip([(s*.977,-.663,.309),(s*.984,-.575,.606),(s*.968,-.268,.706)],.069,'black')
        # Front bumper, radiator and running lights
        z=top(2.31)
        box((s*.671,2.282,z+.018),(.424,.099,.136),'black',.05)
        strip([(s*.474,2.339,z+.021),(s*.535,2.345,z-.021),(s*.821,2.335,z+.012),(s*.874,2.275,z+.056)],.016,'white')
        for j in range(2): box((s*(.595+.123*j),2.34,z+.031),(.075,.018,.025),'white')
        box((s*.704,2.295,.36),(.316,.089,.187),'black',.047)
        for j in range(3):
            box((s*.704,2.34,.308+.052*j),(.25,.022,.014),'carbon',.004)
        strip([(s*.51,2.351,.224),(s*.878,2.339,.228),(s*.964,2.164,.238)],.016,'paint')
        strip([(s*(.32+(2.28-y)*.176),y,top(y)+.002) for y in ys if front<y<2.26],.005,'carbon')
        if kind==0:
            box((s*.217,2.305,.477),(.382,.084,.395),'black',.084)
            for j in range(6):box((s*(.08+j*.054),2.354,.475),(.015,.023,.302),'carbon',0)
        h=shoulder-.2
        box((s*.654,-2.303,h),(.49,.064,.15),'black',.04)
        box((s*.654,-2.337,h),(.461,.019,.128),'tint',.029)
        if kind==5:
            for j in range(3):box((s*(.504+j*.131),-2.365,h),(.09,.032,.145),'led',.017,(0,.15*s,0))
        elif kind==0:
            strip([(s*.445,-2.354,h+.034),(s*.772,-2.354,h+.034),(s*.834,-2.354,h-.032),(s*.611,-2.354,h-.032)],.018,'led')
        elif kind==2:
            for j in range(2):
                strip([(s*(.546+.205*j+.067*cos(i*pi/12)),-2.354,h+.067*sin(i*pi/12)) for i in range(25)],.014,'led')
        else:
            for j in range(7): box((s*(.477+.059*j),-2.353,h),(.035,.019,.075),'led',.003,(0,.39*s,0))
        strip([(s*.853,-2.339,h+.03),(s*.907,-2.242,h+.031),(s*(w(-2.07)+.002),-2.07,h+.076)],.013,'led')
        # Recessed heat extractor, horizontal vanes and a bumper reflector.
        box((s*.792,-2.309,.556),(.205,.059,.182),'black',.029)
        for j in range(3):
            box((s*.792,-2.343,.509+.044*j),(.18,.021,.013),'carbon',.004,(-.24,0,0))
        box((s*.793,-2.329,.457),(.219,.051,.037),'tint')
        box((s*.793,-2.357,.458),(.166,.01,.015),'led',.004)
        strip([(s*.371,-2.312,.439),(s*.494,-2.329,.386),(s*.65,-2.366,.418),(s*.886,-2.35,.424),(s*.956,-2.212,.404)],.019,'paint')
        strip([(s*.28,-2.321,shoulder-.119),(s*.633,-2.323,shoulder-.115),(s*.862,-2.292,shoulder-.108),(s*.94,-2.148,shoulder-.076)],.011,'carbon')
        strip([(s*.716,-2.315,h-.069),(s*.693,-2.316,.645),(s*.562,-2.315,.449),(s*.495,-2.315,.434),(0,-2.315,.434)],.006,'black')
        strip([(s*.685,-2.322,.42),(s*.744,-2.323,.413),(s*.901,-2.318,.408)],.014,'carbon')
        box((s*.71,-2.315,.31),(.508,.131,.218),'black',.052)
        for j in range(2):
            x=s*(.615+j*.207)
            def ring(rad,y):
                return [(x+rad*cos(i*pi/12),y,.305+rad*sin(i*pi/12)) for i in range(24)]
            loft([ring(r,y) for r,y in [(.097,-2.337),(.097,-2.399),(.092,-2.408),(.08,-2.408),(.076,-2.401),(.076,-2.378)]],'alloy',True,False)
            loft([ring(.08,-2.36),ring(.08,-2.391)],'black',False)
        for j in range(3):box((s*(.093+j*.159),-2.264,.166),(.029,.401,.15),'carbon',.007,(.24,0,0))
    if kind!=0:
        box((0,2.294,.418),(1.007,.117,.39 if kind!=2 else .266),'black',.088)
        for j in range(5):box((0,2.355,.323+j*.044),(.897,.018,.012),'carbon',0)
    if kind in (1,3):box((0,-2.345,shoulder-.148),(1.696,.022,.025),'led')
    box((0,2.216,.155),(1.92,.321,.075),'carbon',.034)
    box((0,-2.25,.244),(1.927,.223,.22),'carbon',.062)
    box((0,-2.329,.312),(.939,.091,.121),'black',.029)
    for j in range(-9,10):
        box((j*.045,-2.378,.311),(.014,.017,.076),'carbon',0,(0,.3,0))
    box((0,-2.378,.309),(.172,.019,.051),'tint')
    for j in range(-2,3):box((j*.026,-2.39,.309),(.013,.006,.031),'led',0)
    for s in [-1,1]:
        box((s*.176,-2.369,.642),(.068,.031,.012),'white',.004)
    box((0,-2.331,.54),(.604,.055,.191),'black',.022)
    box((0,-2.363,.54),(.549,.019,.149),'alloy',.01)
    for i in range(3):box(((i-1)*.037,-2.323,shoulder-.212),(.023,.023,.068),'alloy',.006,(0,.3,0))
    if kind==2:
        for s in [-1,1]:box((s*.653,-1.994,.989),(.042,.258,.275),'carbon',.018,(-.32,0,0))
        box((0,-2.08,1.136),(2.12,.284,.054),'carbon',.026,(-.11,0,0))
        for i in range(6):box((0,-1.73+.124*i,canopy(-1.73+.124*i)[0]+.045),(1.27,.05,.036),'black')
    elif kind==3: box((0,-1.769,roof+.024),(1.52,.25,.042),'black')
    elif kind in (0,1):
        # A curved integrated deck lip, following the boot instead of a bar.
        for mat,offset in [('paint',0),('carbon',.021)]:
            loft([[(x,-2.21+.083*x*x+y,shoulder+offset+.041*x*x+z) for y,z in [(-.069,.004),(-.073,.029),(-.029,.032),(.097,-.01),(.093,-.037)]]
                 for x in [-.862,-.816,-.686,-.38,0,.38,.686,.816,.862]],mat)
    body=join('body')
    if kind==6:
        # Short rear overhang for the compact hatch.
        for v in body.data.vertices:
            if v.co.y < -1.84: v.co.y=-1.84+(v.co.y+1.84)*.59

    tire=wheel(kind)
    for s in [-1,1]:
        for axle in [-1,1]:
            o=tire.copy()
            b.context.collection.objects.link(o)
            o.name='part_wheel_'+str(s)+('_front' if axle==1 else '_back')
            o.location=(s*(width-.126),base*axle,.392)
            o.rotation_euler.z=pi if s==-1 else 0
    b.data.objects.remove(tire,do_unlink=True)
    b.ops.export_scene.gltf(filepath=os.path.join(root,name+'.glb'),export_format='GLB',export_yup=True,export_texcoords=False)
    b.ops.object.select_all(action='SELECT')
    b.ops.object.delete()

for i,name in enumerate(['r6','s8','vela','avant','rossa','iron','nova']):make(i,name)

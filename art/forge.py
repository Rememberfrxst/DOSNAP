"""Procedural DOSNAP fleet. Dimensions in metres. +Y forward, Z up."""
import bpy as b, math, os, bmesh
from math import sin,cos,pi,sqrt,exp
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
root=os.path.dirname(os.path.abspath(__file__))
mats={}
for name,col in dict(paint='ff4811',glass='102039',rubber='151523',carbon='242333',black='070914',alloy='adb5c5',led='ff1133',white='fdffff',rotor='535760',brake='ffc735',tint='640815').items():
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
    turn([(.094,.001),(.094,.239),(.096,.246),(.096,.088)],'rotor')
    for r in [.127,.153,.207,.231]:
        turn([(.096,r),(.097,r+.002),(.096,r+.004)],'carbon')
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
        for j in ([-1,1] if kind in (0,2,3,5) else [1]):
            rows=[]
            for rad,depth,w,ang in [(.044,.154,.029,0),(.13,.116,.024,.038*j),(.275,.149,.017,.161*j),(.3,.143,.021,.193*j)]:
                ang+=a+.18*kind*rad
                rows.append([(depth+x,rad*cos(ang)-q*sin(ang),rad*sin(ang)+q*cos(ang)) for x,q in [(-.018,-w),(.003,-w),(.009,-w*.6),(.009,w*.6),(.003,w),(-.018,w)]])
            loft(rows,'alloy' if j>0 or kind==2 else 'carbon',False)
    # Satin clear coat on the rim shoulder, alternating spokes and centre lock.
    turn([(.16,.04),(.169,.041),(.168,.036)],'brake')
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
    low_roof=kind in (2,4)
    def w(y):
        return width-.053+(.085 if y<0 else .075)*exp(-((abs(y)-base)/.585)**2)-.032*max(0,(abs(y)-2.142)/.168)**2
    def top(y):
        return interp(y,[(-2.31,shoulder-.069),(-2.258,shoulder-.026),(-2.07,shoulder),(-1.65,shoulder+.009),(-.43,shoulder-.011),(.82,shoulder-.043),(1.45,shoulder-.07),(2.09,shoulder-.108),(2.246,shoulder-.131),(2.31,shoulder-.178)])
    def arch(y):
        d=abs(abs(y)-base)
        return .149+min(1,max(0,(.434-d)*82))*(.244+sqrt(max(0,.427**2-d*d)))
    ys=sorted(set([round(i*.05,4) for i in range(-45,46)]+[-2.31,-2.295,-2.278,2.31,2.295,2.278]+[round(s*base+.435*cos(i*pi/26),5) for s in (-1,1) for i in range(27)]))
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
    # Interpolate the shut lines on the actual door skin and skirt. Defining
    # them from the outer width alone leaves gaps at the waist of the door.
    def skin(y,z,profile_rows=rows):
        from bisect import bisect_left
        idx=min(len(ys)-1,max(1,bisect_left(ys,y)))
        def lateral(i):
            profile=[(v,x) for x,_,v in profile_rows[i][1:11]]
            return interp(max(profile[0][0],z),profile)
        t=(y-ys[idx-1])/(ys[idx]-ys[idx-1])
        return lateral(idx-1)*(1-t)+lateral(idx)*t
    shell=loft(rows,'paint')
    # Cut the two wide cap polygons into strips before bending the ends.
    # This prevents a single long triangle from cutting through a curved grille.
    bm=bmesh.new()
    bm.from_mesh(shell.data)
    for x in [-.84,-.76,-.67,-.55,-.41,-.26,0,.26,.41,.55,.67,.76,.84]:
        faces=[f for f in bm.faces if all(abs(v.co.y)>2.308 for v in f.verts)]
        edges=set(e for f in faces for e in f.edges)
        bmesh.ops.bisect_plane(bm,geom=faces+list(edges),dist=.0001,plane_co=(x,0,0),plane_no=(1,0,0))
    bm.to_mesh(shell.data)
    bm.free()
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
    # Third stop lamp, recessed rear glass border.
    if kind not in (2,4):
        y=apex-(apex-rear)*.084
        h=canopy(y)[0]
        box((0,y,h+.026),(.49,.049,.026),'black',.008)
        box((0,y-.021,h+.031),(.421,.019,.015),'led',.005)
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
        box((0,-2.188,1.066),(1.871,.164,.095),'paint',.041,(-.22,0,0))
    if kind==4:
        strip([(x,-2.234+.113*x*x,.898+.098*x*x) for x in [-.966,-.84,-.6,0,.6,.84,.966]],.04,'paint')

    for s in [-1,1]:
        strip([(s*canopy(y)[1],y,canopy(y)[0]-.018) for y in points],.033,'paint')
        strip([(s*.872,y,top(y)+.011) for y in points],.013,'alloy' if kind in (1,3) else 'black')
        for y in ([] if kind==4 else [-.27,apex] if kind in (1,3,6) else [-.55]):
            strip([(s*.861,y,top(y)),(s*.728,y-.12,canopy(y-.12)[0]-.046)],.043,'black')
        if kind==3:
            strip([(s*.57,-1.69,roof),(s*.57,-1.46,roof+.073),(s*.57,.1,roof+.078),(s*.57,.29,roof)],.019,'alloy')
        for center in [-base,base]:
            strip([(s*(w(y)+.004),y,arch(y)+.01) for y in ys if abs(y-center)<.434],.016,'carbon' if kind==3 else 'paint')
            box((s*(width-.015),center-.197,.402),(.041,.082,.21),'brake',.019)
        # Fender shut line, skirt crease and the lower brake cooling duct.
        strip([(s*(w(y)-.003),y,.197+.061*(y-.33)**2) for y in [-.881,-.71,-.46,-.12,.27,.59,.85]],.011,'carbon')
        # Shark gills on the coupe, a single horizontal outlet on the touring cars.
        if kind==0:
            for j in range(3):
                y=.579+.076*j
                strip([(s*(skin(y+dz*.36,.567+.019*j+dz)+.005),y+dz*.36,.567+.019*j+dz) for dz in [-.069,0,.069]],.014,'black')
        elif kind in (1,3,5):
            box((s*w(.764),.764,shoulder-.268),(.018,.309,.046),'carbon',.011)
            box((s*(w(.764)+.012),.771,shoulder-.262),(.008,.223,.013),'alloy',0)
        elif kind in (2,4):
            # Deep swept side intake with painted leading lip.
            duct=[(-.849,.293,.641),(-.741,.265,.662),(-.618,.301,.665),
                  (-.482,.466,.676),(-.232,.632,.687)]
            loft([[(s*(skin(y,z)+off),y,z) for z,off in [(l,-.06),(l,.026),
                  ((l+h)*.5,.037),(h,.02),(h,-.055)]] for y,l,h in duct],'black',False)
            strip([(s*(skin(y,l)+.028),y,l) for y,l,h in duct],.019,'paint')
        # Fuel lid follows the rear shoulder.
        if s==1 and not low_roof:
            strip([(s*(w(-1.237+.077*cos(t))-.008),-1.237+.077*cos(t),
                    shoulder-.074+.067*sin(t)) for t in [i*pi/10 for i in range(21)]],.003,'carbon',4)
        box((s*.931,0,.153),(.152,2*base-.62,.112),'carbon',.034)
        strip([(s*.978,-.868,.175),(s*.98,.55,.158),(s*.989,.907,.216)],.016,'paint')
        for y in ([-.86,-.18,.835] if kind in (1,3,6) else [-.868,.839]):
            if low_roof and y<0:y=-.866
            line=[]
            for i in range(18):
                z=.217+(top(y)-.307)*i/17
                pos=y+.046*(1-i/17)**2
                line.append((s*skin(pos,z),pos,z))
            strip(line,.004,'black',4)
        for y in ([-.68,-.053] if kind in (1,3,6) else [-.652]):
            z=shoulder-.193
            box((s*skin(y,z),y,z),(.026,.165,.026),'carbon',.011)
            box((s*(skin(y,z)+.013),y,z+.006),(.009,.117,.009),'alloy',0)
        strip([(s*.839,.625,shoulder),(s*.979,.558,shoulder+.09)],.028,'black')
        box((s*1.039,.554,shoulder+.122),(.229,.14,.107),'paint' if kind!=1 else 'alloy',.049)
        box((s*1.041,.482,shoulder+.124),(.179,.01,.065),'glass',.013)
        strip([(s*.993,.62,shoulder+.115),(s*1.094,.616,shoulder+.115),(s*1.139,.578,shoulder+.115)],.007,'white')

    # Swept mouldings. Each station gives the two edges of the lamp or
    # grille, before the whole bumper is wrapped around the fenders.
    def panel(s, stations, depth, material, front=False, thickness=.018):
        def row(x, low, high):
            z=min(.009,(high-low)*.22)
            return [(x*s,(depth+d)*(1 if front else -1),k) for d,k in
                    [(-thickness,low),(-.004,low),(0,low+z),(0,high-z),
                     (-.004,high),(-thickness,high)]]
        loft([row(*p) for p in stations], material, False)

    def edge(s, points, depth, mat, radius=.011, front=False):
        strip([(x*s,depth*(1 if front else -1),z) for x,z in points],radius,mat)

    def barrel(s, x, z, a, b, profile, mat, front=False):
        loft([[(s*(x+a*r*cos(i*pi/14)),depth*(1 if front else -1),z+b*r*sin(i*pi/14))
               for i in range(28)] for depth,r in profile],mat,True,False)

    # The fascia, headlight graphic, outer intakes and rocker extensions
    # all follow the same deformation as the painted shell.
    lamp=shoulder-[.328,.329,.293,.335,.306,.312,.32][kind]
    head=[.422,.399,.508,.416,.525,.446,.437][kind]
    low=kind in (2,4)
    pipes=[[(.58,.081,.082),(.755,.081,.082)],[(.7,.158,.08)],
           [(.167,.109,.097)],[(.597,.081,.07),(.77,.081,.07)],
           [(.632,.145,.071)],[(.673,.112,.098)],[(.622,.094,.084)]][kind]
    tail=shoulder-.2
    # Turn-in of the outer panels is kept clear of the suspension travel.
    def wrap(x,y):
        k=max(0,min(1,(abs(y)-1.95)/.36))
        curve=[.143,.171,.236,.128,.247,.088,.139][kind] if y>0 else [.12,.161,.135,.087,.193,.088,.09][kind]
        tip=max(0,abs(x)-.76)
        d=curve*abs(x)**2.4+.94*tip*tip
        return y-(1 if y>0 else -1)*d*k*k*(3-2*k)

    # Variable radiator opening, lower lip, diffuser and deep mesh back panel.
    outer=[.473,.55,.566,.551,.491,.646,.47][kind]
    lower,upper=[(.255,.5),(.236,.654),(.208,.42),(.248,.676),
                 (.213,.475),(.54,.773),(.238,.516)][kind]
    for s in [-1,1]:
        for factor in [1,.95]:
            depth=2.331 if factor==1 else 2.341
            pad=(1-factor)*.77
            panel(s,[(x*factor,l+pad,h-pad) for x,l,h in [
                (0,lower,upper),(.22,lower+.003,upper-.003),
                (outer*.77,lower+.009,upper-.009),
                (outer*.94,lower+.034,upper-.029),
                (outer,lower+.108,upper-.071)]],depth,
                ('alloy' if kind in (1,3) else 'carbon') if factor==1 else 'black',True,.056)
        if kind in (0,1,3,6):
            for j in range(9):
                x=(j+.5)*outer*.091
                box((s*x,2.343,(upper+lower)/2),(.009,.009,upper-lower-.093),
                    'carbon',0,(0,.08*s,0))
        for j in range(3 if low else 5):
            h=lower+.052+j*(upper-lower-.104)/(2 if low else 4)
            edge(s,[(0,h),(.24,h),(.81*outer,h+.008)],2.346,'carbon',.006,True)
        if kind==5:
            panel(s,[(0,.208,.421),(.351,.23,.425),(.565,.264,.394)],2.339,'black',True,.06)
        panel(s,[(0,.114,.166),(.43,.116,.173),(.688,.118,.187),
              (.846,.11,.183),(.907,.115,.163)],2.382,'carbon',True,.205)
        edge(s,[(0,.173),(.427,.18),(.683,.202),(.881,.184)],2.366,'paint',.013,True)
        # Rear transom. Recessed black surround on the GT and the muscle car.
        if kind in (2,4,5):
            panel(s,[(0,tail-.082,tail+.076),(.319,tail-.086,tail+.08),
                  (.68,tail-.104,tail+.095),(.892,tail-.097,tail+.09)],2.329,'black',False,.094)
        panel(s,[(0,.134,.375),(.433,.145,.384),(.519,.126,.425),
                 (.725,.132,.413),(.87,.145,.404),(.904,.2,.335)],2.349,'carbon',False,.18)
        edge(s,[(0,.382),(.356,.389),(.539,.437),(.73,.428),(.89,.408)],
             2.348,'paint',.016)
        panel(s,[(0,.161,.35),(.214,.159,.356),(.467,.175,.363)],2.363,'black',False,.05)
        for off in [.075,.209,.356]:
            if kind==2 and off<.3:continue
            loft([[(s*(off+j),y,z) for j,z in [(-.011,l),(.011,l),(.009,h),(-.009,h)]]
                  for y,l,h in [(-2.435,.129,.217),(-2.29,.091,.278),(-1.906,.088,.117)]],'carbon',False)
        if kind!=2:
            panel(s,[(.476,.246,.363),(.555,.171,.392),(.738,.18,.399),(.867,.219,.384),(.901,.254,.353)],2.369,'black',False,.075)
        for x,a,c in pipes:
            # A rolled lip with a dark inner bore. GT has twin central pipes.
            z=.287
            barrel(s,x,z,a,c,[(2.351,1.02),(2.416,1.02),(2.427,.96),
                      (2.427,.855),(2.421,.82)],'alloy')
            barrel(s,x,z,a,c,[(2.422,.824),(2.388,.773),(2.38,.002)],'black')
        if kind==0:
            panel(s,[(0,.516,.663),(.173,.515,.674),(.334,.525,.675),
                  (.391,.541,.648)],2.333,'black',True,.029)
            for j in range(7):
                x=.028+.05*j
                edge(s,[(x,.536),(x,.65)],2.341,'carbon',.008,True)
            edge(s,[(.017,.514),(.017,.659),(.169,.67),(.332,.67),(.392,.654)],2.344,'alloy',.007,True)
        if kind==1:
            edge(s,[(.422,.544),(.691,.555),(.868,.54)],2.341,'alloy',.009,True)
        if kind in (2,4):
            # Splitter end plates and cooling ribs inside the air scoops.
            for j in range(3):
                x=.707+.049*j
                edge(s,[(x,.281),(x+.048,.46)],2.341,'carbon',.009,True)
            panel(s,[(.764,.123,.148),(.883,.114,.179),(.94,.105,.234)],2.373,'carbon',True,.133)
        # Hood lines converge at the leading edge. Each car has a different light cut.
        strip([(s*(.34+(2.28-y)*.183),y,top(y)+.005) for y in ys if front<y<2.26],.004,'carbon')
        sweeps=[.042,.067,.072,.027,.065,.002,.046]
        up=sweeps[kind]
        thick=[.075,.072,.059,.088,.067,.09,.084][kind]
        panel(s,[(head,lamp-.013,lamp+.043),(head+.065,lamp-thick,lamp+thick),
                 (.68,lamp-thick+.012,lamp+thick+.014),
                 (.807,lamp-thick+up*.66,lamp+thick+up*.68),
                 (.896,lamp+up-.011,lamp+up+.052)],2.34,'black',True,.079)
        if kind==5:
            barrel(s,.711,lamp,.084,.084,[(2.342,1),(2.351,.95),(2.351,.72)],'white',True)
            barrel(s,.711,lamp,.063,.063,[(2.35,.99),(2.35,.001)],'carbon',True)
        else:
            for j in range(2):
                x=head+.113+j*.107
                z=lamp+.013+j*up*.28
                barrel(s,x,z,.041,.033,[(2.345,1),(2.354,.86),(2.356,.52)],'alloy',True)
                barrel(s,x,z,.023,.019,[(2.357,1),(2.358,.001)],'white',True)
        signature=[
            [(head+.03,.019),(.507,-.045),(.606,-.043),(.642,-.008),(.686,-.032),(.784,-.024),(.861,.045)],
            [(.437,.045),(.593,.068),(.736,.086),(.85,.094),(.814,.04)],
            [(.533,-.002),(.59,-.034),(.728,.009),(.856,.109)],
            [(.454,.015),(.51,-.049),(.702,-.043),(.84,.005)],
            [(.548,.023),(.711,.082),(.862,.109),(.773,.054)],
            [(.46,-.055),(.46,.059),(.598,.055)],
            [(.462,.028),(.506,-.04),(.754,-.016),(.855,.074)]][kind]
        edge(s,[(x,lamp+v) for x,v in signature],2.358,'white',.012,True)
        # Wraparound lens returning into the fender, with side markers.
        # The side lens shrinks into the wing without crossing the wheel opening.
        blade=[(.797,2.337,lamp+up*.55,.048),(.882,2.319,lamp+up,.041),
               (w(2.296)-.017,2.296,lamp+up+.017,.036),
               (w(2.22)-.003,2.22,lamp+up+.047,.027),
               (w(2.073),2.073,lamp+up+.068,.006)]
        loft([[(s*(x+dx),y+dy,z+dz) for dx,dy,dz in
              [(-.043,-.053,-r),(.004,.004,-r),(.008,.004,r),(-.04,-.054,r)]]
              for x,y,z,r in blade],'black',False)
        strip([(s*(x+.011),y+.008,z+r*.58) for x,y,z,r in blade[1:]],.007,'white')
        duct=.564 if low else .55
        panel(s,[(duct,.234,.365),(duct+.076,.222,.485 if low else .507),
                 (.767,.238,.536),(.868,.268,.498),(.906,.314,.404)],2.338,'black',True,.087)
        if low:
            edge(s,[(.623,.249),(.738,.289),(.899,.511)],2.36,'paint',.029,True)
        else:
            for j in range(3):
                z=.287+j*.065
                edge(s,[(.627,z),(.772,z+.01),(.854,z+.02)],2.349,'carbon',.015,True)
        edge(s,[(.582,.211),(.777,.224),(.905,.243)],2.367,'paint',.014,True)

        # Light blade, outer lens, LED guides and reverse elements.
        h=tail
        inner=[.35,.29,.346,.352,.24,.37,.416][kind]
        size=[.075,.066,.094,.096,.06,.095,.116][kind]
        panel(s,[(inner,h-.018,h+.042),(inner+.067,h-size*.87,h+size*.83),
              (.621,h-size,h+size),(.799,h-size+.016,h+size+.027),
              (.889,h-.018,h+size+.046)],2.352,'tint',False,.094)
        if kind==0:
            edge(s,[(.379,h+.022),(.559,h+.036),(.723,h+.053),(.84,h+.082),
                    (.816,h+.011),(.713,h-.029),(.567,h-.033)],2.363,'led',.015)
        elif kind==1 or kind==3:
            edge(s,[(0,h+.022),(.291,h+.022),(.607,h+.045),(.84,h+.065)],2.363,'led',.012)
            for j in range(6):
                x=.473+j*.056
                edge(s,[(x,h-.036+.004*j),(x+.037,h+.006+.004*j)],2.364,'led',.012)
            if kind==3:edge(s,[(.802,h+.063),(.83,h+.212)],2.34,'led',.021)
        elif kind==2:
            for x in [.501,.726]:
                barrel(s,x,h,.095,.083,[(2.355,1),(2.369,.98),(2.37,.73)],'led')
                barrel(s,x,h,.068,.056,[(2.367,.99),(2.369,.02)],'black')
        elif kind==4:
            for dz in [-.012,.026]:
                edge(s,[(0,h+dz),(.356,h+dz),(.585,h+dz+.012),(.791,h+dz+.036),
                     (.853,h+dz+.057)],2.364,'led',.009)
        elif kind==5:
            for j in range(3):
                x=.459+.141*j
                panel(s,[(x,h-.074,h+.071),(x+.059,h-.071,h+.078)],2.369,'led')
        else:
            edge(s,[(.479,h+.036),(.68,h+.061),(.822,h+.094),(.831,h-.06),(.691,h-.063)],2.367,'led',.019)
        edge(s,[(.45,h-.041),(.535,h-.044)],2.361,'alloy',.006)
        strip([(s*.825,-2.352,h+.039),(s*.896,-2.312,h+.053),
               (s*(w(-2.193)+.001),-2.193,h+.077),(s*(w(-2.045)+.003),-2.045,h+.091)],.022,'tint')
        strip([(s*.829,-2.367,h+.066),(s*.905,-2.315,h+.074),
               (s*(w(-2.18)+.016),-2.18,h+.083),(s*(w(-2.064)+.018),-2.064,h+.093)],.01,'led')
        if low or kind==0:
            panel(s,[(.688,.475,.547),(.767,.468,.601),(.868,.475,.594),
                     (.897,.49,.536)],2.34,'black',False,.074)
            for j in range(3):
                x=.748+j*.043
                edge(s,[(x,.481),(x+.025,.574)],2.35,'carbon',.009)
        edge(s,[(.647,.454),(.784,.459),(.884,.476)],2.353,'tint',.016)
        # Rear shut line and sculpted inset around the licence plate.
        edge(s,[(.408,h-.06),(.387,.481),(.33,.435),(0,.435)],2.317,'black',.004)


    if kind!=2:
        box((0,-2.369,.295),(.228,.029,.046),'tint')
        for j in range(-3,4):box((j*.029,-2.389,.295),(.018,.009,.026),'led',0)
    box((0,-2.323,.537),(.735,.056,.202),'carbon',.026)
    box((0,-2.36,.54),(.563,.021,.158),'black',.01)
    for x in [-.174,.174]:
        box((x,-2.352,.628),(.069,.043,.009),'white',0)
    for i in range(3):
        box(((i-1)*.031,-2.37,tail+.002),(.016,.014,.045),'alloy',.003,(0,.3,0))
    if kind==2:
        for s in [-1,1]:box((s*.653,-1.994,.989),(.042,.258,.275),'carbon',.018,(-.32,0,0))
        box((0,-2.08,1.136),(2.12,.284,.054),'carbon',.026,(-.11,0,0))
        for i in range(6):box((0,-1.73+.124*i,canopy(-1.73+.124*i)[0]+.045),(1.27,.05,.036),'black')
    elif kind==3: box((0,-1.769,roof+.024),(1.52,.25,.042),'black')
    elif kind in (0,1):
        # A curved integrated deck lip, following the boot instead of a bar.
        for mat,offset in [('paint',-.028),('carbon',-.007)]:
            loft([[(x,-2.21+.083*x*x+y,shoulder+offset+.041*x*x+z) for y,z in [(-.069,-.018),(-.073,.029),(-.029,.032),(.097,-.01),(.093,-.057)]]
                 for x in [-.862,-.816,-.686,-.38,0,.38,.686,.816,.862]],mat)
    # Settle the deck lip on the painted shoulder, add a fin, washer arms
    # and the seals at the base of the windscreen.
    if kind not in (2,4,5):
        y=apex+.19
        z=canopy(y)[0]+.027
        loft([[(x,y+dy,z+v) for x,v in [(-dx,0),(-dx*.51,h),(dx*.51,h),(dx,0)]]
              for dy,dx,h in [(-.099,.037,.035),(-.074,.04,.081),(.071,.031,.016),(.103,.011,.006)]],'paint')
    for u in [-.36,.343]:
        strip([(u+dx,front-back,canopy(front-back)[0]+v) for dx,back,v in [
              (-.327,.079,.002),(-.135,.089,.034),(.111,.101,.034),(.303,.103,.014)]],.009,'black')
    # A shaped aero pack for each silhouette. Keep fins clear of the rear tyres.
    for side in [-1,1]:
        for off in ([.32,.44,.87] if low else [.32,.46]):
            loft([[(side*(off+dx),y,z) for y,z in [
                 (-1.85,.149),(-2.379,.221),(-2.388,.126),(-2.235,.096),(-1.85,.11)]]
                for dx in [-.009,.009]],'carbon',False)
        if kind in (0,2,4,5,6):
            # An upturned splitter and bright lower rim.
            for z,lipRadius,finish in [(.121,.043,'carbon'),(.12,.009,'paint')]:
                a=.016 if finish=='paint' else 0
                strip([(side*x,2.387+a-.075*x*x,z+dz) for x,dz in [
                     (0,0),(.48,0),(.64,.008),(.83,.016),(.918,.049),(.933,.076)]],
                     lipRadius,finish,6)
        if kind==2:
            box((side*1.043,-2.068,1.15),(.028,.342,.145),'paint',.012,(-.16,0,0))
            strip([(side*1.05,-2.197,1.166),(side*1.05,-1.947,1.125)],.01,'carbon')
        if kind in (1,3):
            # Brushed roof rails for the long roof cars.
            length=1.42 if kind==3 else 1.08
            rail=[(side*.591,apex+.25-length*t/12,canopy(apex+.25-length*t/12)[0]-.02+.056*sin(pi*t/12)) for t in range(13)]
            strip(rail,.015,'alloy')
        if kind==6:
            box((side*.612,-1.763,roof-.017),(.055,.299,.2),'carbon',.02,(-.29,0,0))
        if kind in (0,5):
            box((side*.566,-2.058,shoulder+.044),(.052,.19,.21),'carbon',.016,(-.35,0,0))
    if kind in (0,5,6):
        level=roof+.085 if kind==6 else shoulder+.138
        back=-1.83 if kind==6 else -2.122
        span=[.96,0,0,0,0,1.007,.846][kind]
        loft([[(x*span,back+.127*x*x+y,level+.049*x*x+z) for y,z in [
              (-.104,.041),(-.081,.054),(.108,.009),(.114,-.023),(.095,-.031),(-.098,.009)]]
              for x in [-1,-.91,-.78,-.53,-.24,0,.24,.53,.78,.91,1]],'carbon')
        for side in [-1,1]:
            box((side*span,back+.127,level+.059),(.025,.234,.11),'paint',.012,(-.15,0,0))
        box((0,back-.109,level+.033),(.462,.009,.017),'led',.003)
    if kind==4:
        # Paired roll fairings terminate in a low tail spoiler.
        loft([[(x,-2.204+.118*x*x+y,shoulder+.054*x*x+z) for y,z in [
               (-.071,.049),(.071,.01),(.066,-.047),(-.08,.011)]]
              for x in [-.89,-.67,-.29,0,.29,.67,.89]],'carbon')
    body=join('body')
    for v in body.data.vertices:
        # Shape the nose as a unit, including the fascia, lamps and trim.
        # The varying overhang starts in front of the front tyres.
        x,y,z=v.co
        nose=max(0,min(1,(y-1.955)/.35))
        nose=nose*nose*(3-2*nose)
        v.co.y=wrap(x,y)+nose*[.033,.076,.113,.049,.065,.127,-.128][kind]
        v.co.z-=nose*[.009,.017,.112,.003,.089,0,.024][kind]*max(0,z-.139)
        if y>0 and kind in (2,4):
            v.co.z-=max(0,min(1,(y-.82)/1.3))*.045*max(0,z-.159)
        if kind==5 and z>.928:
            v.co.x*=1+.053*min(1,(z-.928)/.4)
    # Export transforms for the renderer so nitro follows the real pipe exits.
    body['outlets']=[value for x,a,c in pipes for value in (x,.287,-wrap(x,-2.427))]
    body['plateZ']=2.377
    bulb=.711 if kind==5 else head+.146
    bright=lamp+.016
    bright-=[.009,.017,.112,.003,.089,0,.024][kind]*(bright-.139)
    if low: bright-=.045*(bright-.159)
    body['bulb']=[bulb,bright,-wrap(bulb,2.381)-[.033,.076,.113,.049,.065,.127,-.128][kind]]

    if kind==6:
        # Short rear overhang for the compact hatch.
        def shorten(y):
            return 1.84+(y-1.84)*.59
        for v in body.data.vertices:
            if v.co.y < -1.84: v.co.y=-shorten(-v.co.y)
        body['plateZ']=shorten(body['plateZ'])
        body['outlets']=[v if i%3!=2 else shorten(v) for i,v in enumerate(body['outlets'])]

    tire=wheel(kind)
    for s in [-1,1]:
        for axle in [-1,1]:
            o=tire.copy()
            b.context.collection.objects.link(o)
            o.name='part_wheel_'+str(s)+('_front' if axle==1 else '_back')
            o.location=(s*(width-.126),base*axle,.392)
            o.rotation_euler.z=pi if s==-1 else 0
    b.data.objects.remove(tire,do_unlink=True)
    b.ops.export_scene.gltf(filepath=os.path.join(root,name+'.glb'),export_format='GLB',export_yup=True,export_texcoords=False,export_extras=True)
    b.ops.object.select_all(action='SELECT')
    b.ops.object.delete()

for i,name in enumerate(['r6','s8','vela','avant','rossa','iron','nova']):make(i,name)

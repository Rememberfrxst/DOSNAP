"""Generate the original Vela GT in Blender. X across, Y forward, Z up."""
import bpy as b, math, os
from math import sin,cos,pi
b.ops.wm.read_factory_settings(use_empty=True)
mats={}
for name,col in dict(paint='ff4811',glass='112039',rubber='151523',carbon='242333',black='070914',alloy='adb5c5',led='ff1133',white='fdffff',brake='ffc735').items():
    m=b.data.materials.new(name)
    m.diffuse_color=[(int(col[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    mats[name]=m

def finish(obj,mat,r=0):
    obj.data.materials.append(mats[mat])
    if r:
        mod=obj.modifiers.new('Fillet','BEVEL')
        mod.width=r
        mod.segments=2
        obj.modifiers.new('Normals','WEIGHTED_NORMAL')
    return obj

def box(p,size,mat,r=.012,rot=(0,0,0)):
    b.ops.mesh.primitive_cube_add(size=1,location=p,rotation=rot)
    o=b.context.object
    o.dimensions=size
    b.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,mat,r)

def cylinder(p,r,w,mat,axis=0):
    b.ops.mesh.primitive_cylinder_add(vertices=40,radius=r,depth=w,location=p,rotation=(0,pi/2,0) if axis==0 else (pi/2,0,0))
    return finish(b.context.object,mat,min(r*.12,.014))

def shell(rows,mat,bevel=.018):
    n=len(rows[0])
    faces=[tuple(range(n)),tuple(range(n*(len(rows)-1),n*len(rows)))]
    for j in range(len(rows)-1):
        for i in range(n):
            k=j*n+i
            l=j*n+(i+1)%n
            faces.append((k,l,l+n,k+n))
    mesh=b.data.meshes.new('surface')
    mesh.from_pydata(sum(rows,[]),[],faces)
    o=b.data.objects.new(mat,mesh)
    b.context.collection.objects.link(o)
    b.context.view_layer.objects.active=o
    import bmesh
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    finish(o,mat,bevel)

def loft(sections,mat):
    rows=[]
    for y,w,base,top in sections:
        side=[(w*.91,y,base),(w,y,base+.16),(w,y,top-.09),(w*.84,y,top+.015),(w*.58,y,top)]
        rows.append(side+[(-x,y,z) for x,y,z in reversed(side)])
    shell(rows,mat,.044)

loft([(-2.22,1.01,.28,.92),(-1.86,1.086,.19,.99),(-1.38,1.1,.17,1.025),(-.65,1,.15,.91),(.65,.98,.15,.85),(1.36,1.06,.16,.9),(1.8,1.04,.18,.806),(2.27,.96,.24,.64)],'paint')
loft([(-1.6,.86,.8,1),(-.55,.814,.81,1.36),(.23,.78,.79,1.352),(1.26,.84,.69,.866)],'glass')
box((0,-.18,1.35),(1.37,.86,.058),'carbon',.028)
box((0,-2.214,.624),(1.966,.094,.464),'black',.046)
box((0,-2.23,.335),(1.98,.1,.183),'carbon',.028)
box((0,-2.221,.188),(2.14,.26,.104),'black',.036)
box((0,-2.281,.515),(.573,.039,.188),'alloy')
box((0,-2.31,.515),(.55,.032,.164),'black')
for z in [.455,.51,.565,.62]:
    box((0,-2.264,z),(1.84,.01,.011),'carbon',.001)
box((0,-2.269,.747),(1.8,.022,.028),'led')
box((0,-2.01,1.11),(2.22,.244,.056),'carbon',.024,(-.11,0,0))
for i in range(6):
    box((0,-1.54+.122*i,1.045+.039*i),(1.28,.058,.028),'black',.009)
for s in (-1,1):
    box((s*.67,-2,1.004),(.047,.18,.22),'black',.01,(-.34,0,0))
    box((s*1.1,-2.01,1.11),(.036,.31,.14),'paint')
    box((s*.694,-.16,1.34),(.071,.92,.055),'paint')
    box((s*.73,.723,1.11),(.057,1.205,.064),'paint',.02,(-.473,0,0))
    box((s*.78,-1.04,1.147),(.128,1.266,.092),'paint',.026,(.35,0,0))
    box((s*.991,0,.161),(.157,2.12,.127),'carbon')
    box((s*1.024,0,.215),(.104,2.1,.027),'paint')
    box((s*1.014,-.67,.544),(.071,.52,.41),'black',.034,(.27,0,0))
    box((s*.941,.613,.986),(.345,.059,.046),'carbon')
    box((s*1.092,.63,1.04),(.247,.19,.108),'paint',.044)
    box((s*.71,2.212,.562),(.45,.17,.073),'white',.026)
    box((s*.65,-2.273,.79),(.55,.033,.04),'led')
    for i in range(5):
        box((s*(.62+.066*i),-2.279,.695),(.039,.024,.063),'led',.006,(0,.32*s,0))
    for i in range(2):
        x=s*(.615+i*.207)
        cylinder((x,-2.29,.357),.096,.147,'alloy',1)
        cylinder((x,-2.323,.357),.079,.093,'black',1)
    for i in range(3):
        box((s*(.107+i*.161),-2.223,.224),(.032,.318,.212),'carbon',.008,(.27,0,0))
    for y in (-1.432,1.446):
        start=set(b.data.objects)
        for x,r,w,m in [(1.001,.411,.292,'rubber'),(1.144,.324,.03,'carbon'),(1.157,.298,.02,'black'),(1.171,.076,.052,'alloy'),(1.201,.042,.02,'black')]:
            cylinder((s*x,y,.412),r,w,m)
        for i in range(10):
            a=pi*i/5
            box((s*1.172,y+.172*sin(a),.412+.172*cos(a)),(.031,.035,.247),'alloy',.009,(-a+.16,0,0))
        for obj in set(b.data.objects)-start:
            obj.name='wheel_'+str(s)+'_'+('back' if y<0 else 'front')
# Bake modifiers and batch each wheel separately for rotation.
b.ops.object.select_all(action='SELECT')
b.ops.object.convert(target='MESH')
for prefix in ['wheel_'+str(s)+'_'+('back' if y<0 else 'front') for s in (-1,1) for y in (-1.432,1.446)]+['chassis']:
    b.ops.object.select_all(action='DESELECT')
    for o in b.context.scene.objects:
        if o.name.startswith(prefix) or (prefix=='chassis' and not o.name.startswith('wheel')):
            o.select_set(True)
            b.context.view_layer.objects.active=o
    b.ops.object.join()
    b.ops.object.transform_apply(location=False,rotation=True,scale=True)
    b.ops.object.origin_set(type='ORIGIN_GEOMETRY',center='BOUNDS')
    b.context.object.name=prefix
b.ops.export_scene.gltf(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'vela.glb'),export_format='GLB',export_yup=True)

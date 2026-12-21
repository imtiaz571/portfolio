import bpy as b
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent
b.ops.wm.open_mainfile(filepath=str(root/'CartonCafe.blend'),load_ui=False)
def inspect():
 b.context.view_layer.update()
 objs=[o for o in b.context.scene.objects if o.type in {'MESH','CURVE'} and o.name!='Sweep']
 pts=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
 dims=[max(v[i] for v in pts)-min(v[i] for v in pts) for i in range(3)]
 print('Model:',len(objs),'parts',dims)
 assert len(objs)>400 and 6.8<dims[2]<7.0
 return len(objs),dims
assert b.context.scene.camera and len(b.context.scene.collection.children)==9
n,d=inspect()
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=str(root/'CartonCafe.glb'))
n2,d2=inspect()
assert n==n2 and max(abs(a-b) for a,b in zip(d,d2))<.03
print('Verified both models')


# Blender script: a 3D model's surface directions as colours, for tools/store/model/model_trace.py.
#   blender -b -P tools/store/model/model_render.py -- <model.glb> <out.png> <view> <cut z>
# view: front | near | q34 | q34l (a camera direction); cut z: everything below this height is cut away (a display base).
import bpy, bmesh, sys
from mathutils import Vector
src, out, view, cut = sys.argv[sys.argv.index("--") + 1:][:4]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob = [o for o in bpy.context.scene.objects if o.type == "MESH"][0]
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm = bmesh.new(); bm.from_mesh(ob.data)
bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, float(cut)), plane_no=(0, 0, 1), clear_inner=True)
bm.to_mesh(ob.data); bm.free()
sc = bpy.context.scene
sc.render.engine = "BLENDER_WORKBENCH"
sh = sc.display.shading
sh.light = "MATCAP"; sh.studio_light = "check_normal+y.exr"; sh.color_type = "SINGLE"; sh.single_color = (1, 1, 1)
sh.show_cavity = False; sh.show_object_outline = False; sh.show_specular_highlight = False
sc.display.render_aa = "32"
sc.render.film_transparent = True
sc.view_settings.view_transform = "Standard"
pts = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))); hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
ctr, size = (lo + hi) / 2, hi - lo
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
d = Vector({"front": (0, -1, 0), "q34": (0.6, -1, 0.3), "near": (0.22, -1, 0.14), "q34l": (0.45, -1, 0.22)}[view]).normalized()
cam.location = ctr + d * max(size) * 4
cam.rotation_euler = (ctr - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.type = "ORTHO"; cam.data.ortho_scale = max(size.x, size.z) * 1.04 if view == "front" else max(size) * (1.08 if view == "near" else 1.2)
sc.render.resolution_x = 3600; sc.render.resolution_y = int(3600 * (size.z / size.x) * 1.08) if view == "front" else (2200 if view == "near" else 2500)
sc.render.filepath = out
bpy.ops.render.render(write_still=True)

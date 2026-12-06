# Blender script: a 3D model made small enough for a web page (the bridge page's 3D viewer).
#   blender -b -P tools/store/model/model_web.py -- <model.glb> <out.glb> [triangles] [texture px]
# Decimates the mesh to about <triangles> (default 250,000), scales every texture down to <texture px> (default 2048,
# normal and roughness maps to half that, all saved as JPEG) and writes a plain GLB: no Draco or meshopt, because the
# sites' security policy allows no WebAssembly, which their decoders need.
import bpy, sys
args = sys.argv[sys.argv.index("--") + 1:]
src, out = args[0], args[1]
tris = int(args[2]) if len(args) > 2 else 250000
px = int(args[3]) if len(args) > 3 else 2048
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for ob in [o for o in bpy.context.scene.objects if o.type == "MESH"]:
    n = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    if n > tris:
        bpy.context.view_layer.objects.active = ob
        m = ob.modifiers.new("dec", "DECIMATE"); m.ratio = tris / n
        bpy.ops.object.modifier_apply(modifier="dec")
    print("MESH", ob.name, n, "->", sum(len(p.vertices) - 2 for p in ob.data.polygons))
base = set()   # the colour pictures keep <texture px>; normal and roughness maps get half of it
for mat in bpy.data.materials:
    for n in (mat.node_tree.nodes if mat.node_tree else []):
        if n.type == "BSDF_PRINCIPLED" and n.inputs["Base Color"].is_linked:
            src_node = n.inputs["Base Color"].links[0].from_node
            if src_node.type == "TEX_IMAGE" and src_node.image: base.add(src_node.image.name)
for img in bpy.data.images:
    lim = px if img.name in base else px // 2
    if img.size[0] > lim or img.size[1] > lim:
        img.scale(min(lim, img.size[0]), min(lim, img.size[1]))
    print("IMG", img.name, tuple(img.size))
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_draco_mesh_compression_enable=False,
                          export_image_format="JPEG", export_jpeg_quality=82)

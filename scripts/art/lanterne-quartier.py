"""Blender 4.3+: blender -b -t 2 --python-exit-code 1 -P scripts/art/lanterne-quartier.py -- <repo> <atelier>
The runtime uses the edited turned profiles, not an exported GLB or any rendered image.
"""
import json
import math
from pathlib import Path
import sys
import bpy

root, output = [Path(p).resolve() for p in sys.argv[sys.argv.index("--") + 1:]]
output.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

# Y up and Z wall-forward in Three.js. Convert to Blender's Z up.
# Four sides, radii measured from the centre to a corner.
profiles = [
    dict(paint="lantern", sides=4, rings=[[-.188,.145],[.148,.201]]),
    dict(paint="gold", sides=4, rings=[[.149,.219],[.171,.219],[.249,.097],[.263,.08]]),
    dict(paint="ink", sides=4, rings=[[-.221,.155],[-.211,.171],[-.182,.171],[-.173,.157]]),
    dict(paint="gold", sides=8, rings=[[.253,.075],[.263,.081],[.281,.061],[.298,.063],[.32,.031]]),
    dict(paint="gold", sides=8, rings=[[-.272,0.008],[-.256,.033],[-.236,.05],[-.219,.047]]),
]
bars = []
for sx in [-1, 1]:
    for sz in [-1, 1]:
        bars.append([sx*.106, -.19, sz*.106, sx*.146, .152, sz*.146, .025])
    bars.append([-.13, -.027, sx*.128, .13, -.027, sx*.128, .019])
    bars.append([sx*.128, -.027, -.13, sx*.128, -.027, .13, .019])
# Mesh cylindrical profile is simple enough that transmitting its rings is cheaper.
def pigment(key, color, roughness, metallic=0.0):
    mat = bpy.data.materials.new(key)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    pbr = mat.node_tree.nodes.get('Principled BSDF')
    pbr.inputs["Base Color"].default_value = (*color, 1)
    pbr.inputs["Roughness"].default_value = roughness
    pbr.inputs["Metallic"].default_value = metallic
    return mat

paints = {
    "lantern": pigment("Verre dépoli ambré", (.90,.64,.27), .38),
    "gold": pigment("Laiton patiné", (.54,.30,.087), .43, .32),
    "ink": pigment("Ferrure sombre", (.055,.039,.028), .69, .14),
}
for index, p in enumerate(profiles):
    n = p["sides"]
    verts = [(r*math.cos(math.pi/4+i*math.tau/n), r*math.sin(math.pi/4+i*math.tau/n), y)
             for y, r in p["rings"] for i in range(n)]
    faces = [tuple(reversed(range(n)))]
    for j in range(len(p["rings"])-1):
        for i in range(n):
            k = (i+1) % n
            faces.append((j*n+i,j*n+k,(j+1)*n+k,(j+1)*n+i))
    faces.append(tuple(range(len(verts)-n,len(verts))))
    mesh = bpy.data.meshes.new("lantern-%02d" % index)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    assert not mesh.validate(), mesh.name
    ob = bpy.data.objects.new(mesh.name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(paints[p["paint"]])
from mathutils import Vector
for x,y,z, X,Y,Z, width in bars:
    a, b = Vector((x,z,y)), Vector((X,Z,Y))
    bpy.ops.mesh.primitive_cube_add(size=1, location=(a+b)/2)
    ob=bpy.context.object
    ob.name="Ferrure"
    ob.dimensions=(width,width,(b-a).length)
    ob.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    ob.data.materials.append(paints["ink"])
bpy.ops.wm.save_as_mainfile(filepath=str(output/"lanterne-quartier.blend"))
dest = root/"src/components/placard/world/lanterne-quartier.mesh.json"
dest.write_text(json.dumps({"profiles": profiles, "bars": bars}, separators=(",",":"))+"\n", encoding="utf-8")

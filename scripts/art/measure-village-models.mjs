/** Compare the real village mesh data at the same factory calls, not GPU memory or render timings. */
import * as THREE from "three";
import { resolve } from "node:path";
import { createServer } from "vite";

const root = resolve(process.argv[2] ?? ".");
const app = await createServer({ root, configFile: false, publicDir:false,
  server: { middlewareMode:true, watch:null },
  resolve: { alias: {"@":resolve(root,"src") } } });
try {
  const {createVillageBuilding} = await app.ssrLoadModule("/src/components/placard/world/village-buildings.ts");
  const rows = [];
  for (const kind of ["warehouse","bank","office","market","shop","arena","missions","collection"]) {
    const building = createVillageBuilding(kind);
    let meshes=0, triangles=0, geometryBytes=0, pixels=0;
    const geometries = new Set(), data = new Set();
    building.traverseVisible(mesh=>{
      if (!(mesh instanceof THREE.Mesh)) return;
      meshes++;
      const g = mesh.geometry;
      triangles += (g.index?.count ?? g.getAttribute("position").count)/3;
      if (!geometries.has(g)) {
        geometries.add(g);
        geometryBytes += g.index?.array.byteLength ?? 0;
        for (const attr of Object.values(g.attributes)) geometryBytes += attr.array.byteLength;
      }
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const image = m.map?.source?.data;
        if (image?.data && !data.has(image)) { data.add(image); pixels += image.data.byteLength; }
      }
    });
    rows.push({kind,meshes,triangles,geometryBytes,pigmentBytesWithinBuilding:pixels});
  }
  console.log(JSON.stringify(rows,null,2));
} finally { await app.close(); }

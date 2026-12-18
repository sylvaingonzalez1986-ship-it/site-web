import * as THREE from "three";
import { createGrowWorker } from "../kq-grow-worker-model";
import { Assembly } from "./village-character-art";

/** A visitor at the reading desk, independent of staff, tournament seats and saves. */
export function createLibraryReader() {
  const reader = createGrowWorker(undefined, { tools: false });
  const head = reader.object.getObjectByName("chanvrier-head")!;
  const hand = reader.object.getObjectByName("working-hand")!;
  const torso = reader.object.getObjectByName("chanvrier-torso")!;
  reader.object.name = "visiteur-bibliotheque";
  reader.object.position.set(4.35, .061, -.205);

  // The lens sits ahead of the knuckles, over the botanical plate.
  const brass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .24 });
  const rim = new Assembly();
  rim.rod([0, -.04, -.022], [0, .068, .038], .015, "#754529");
  rim.rod([0, .068, .038], [0, .068, .095], .012, "#ecac52");
  rim.add(new THREE.TorusGeometry(.098, .014, 6, 24).rotateX(Math.PI / 2), "#df9833", [0, .068, .19]);
  const lens = rim.finish("loupe-de-lecture", hand, brass);
  lens.castShadow = false; // The static shadow map only contains furniture.

  function read(progress: number) {
    // Look up towards the globe between passes over the page.
    const lean = Math.sin(Math.PI * progress) ** 2;
    reader.pose(0, 0, "inspect", .5 - .231 * lean, 4, undefined, progress * 3);
    torso.rotation.y += .18 - .32 * lean;
    head.rotation.x += -.23 + .78 * lean;
    head.rotation.y += .74 - .56 * lean;
  }
  read(0);
  return { object: reader.object, read, dispose() {
    lens.removeFromParent();
    lens.geometry.dispose();
    brass.dispose();
    reader.dispose();
  } };
}

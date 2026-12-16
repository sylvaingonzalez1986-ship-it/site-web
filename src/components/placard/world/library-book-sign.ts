import * as THREE from "three";
import { BOOK_FACE_PIXELS, BOOK_FACE_WIDTH, BOOK_FACE_HEIGHT, BOOK_FACE_OUTLINE } from "./library-book-sign-data";

/** The ImageGen artwork supplies both the sign's ink and the shape of its wooden relief.
 * Runtime decoding is synchronous so paused scenes and low-end mobiles need no render wake.
 */
export function createLibraryBookSign() {
  const packed = globalThis.atob(BOOK_FACE_PIXELS);
  const bytes = new Uint8Array(BOOK_FACE_WIDTH * BOOK_FACE_HEIGHT * 4);
  for (let k = 0, j = 0; k < packed.length; k += 2, j += 4) {
    const rg = packed.charCodeAt(k), ba = packed.charCodeAt(k + 1);
    bytes[j] = (rg >> 4) * 17;
    bytes[j + 1] = (rg & 15) * 17;
    bytes[j + 2] = (ba >> 4) * 17;
    bytes[j + 3] = (ba & 15) * 17;
  }
  const map = new THREE.DataTexture(bytes, BOOK_FACE_WIDTH, BOOK_FACE_HEIGHT);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;

  const width = 2.14, height = width * BOOK_FACE_HEIGHT / BOOK_FACE_WIDTH;
  const shape = new THREE.Shape();
  BOOK_FACE_OUTLINE.forEach(([u, v], i) => {
    const x = (u - 0.5) * width, y = (v - 0.5) * height;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  });
  shape.closePath();

  const timber = new THREE.MeshStandardMaterial({ color: "#194742", roughness: 0.86 });
  const relief = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.115, bevelEnabled: false, curveSegments: 1 }), timber);
  relief.name = "library-book-relief";
  relief.castShadow = true;

  const pigment = new THREE.MeshStandardMaterial({
    map, roughness: 0.96, transparent: true, depthWrite: false,
  });
  pigment.addEventListener("dispose", () => map.dispose());
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), pigment);
  face.name = "library-book-face";
  face.position.z = 0.119;

  const sign = new THREE.Group();
  sign.name = "library-book-sign";
  sign.position.set(0, 2.99, 1.604);
  sign.add(relief, face);
  return sign;
}

import * as THREE from "three";
import { mainlandToGround, VILLAGE_SEA_LEVEL } from "./village-layout";
import { sampleVillageWaves } from "./village-marine";
import { villageBreezeStrength } from "./village-wind";

type Point = [number, number, number];
const oak = "#975730", pine = "#dc9a56", rope = "#ffda8b", ink = "#123447";
const vermilion = "#dd4124", canvas = "#fff1bd", brass = "#ffbd3c";

const updates = new WeakMap<THREE.Group, (time: number) => void>();

/** Sample the very same absolute clock as the sea, including its still pose. */
export function updateVillageHarbour(terrain: THREE.Group, time: number, reduced: boolean): void {
  updates.get(terrain)?.(reduced ? 0 : time);
}

/** One material, four draws. The piers never move, each boat is rigid, and
 * only the short mooring lines and pennants need dynamic vertex uploads. */
export function addVillageHarbour(terrain: THREE.Group): void {
  if (updates.has(terrain)) return;
  const harbour = new THREE.Group();
  harbour.name = "village-harbour";
  harbour.position.y = VILLAGE_SEA_LEVEL;
  harbour.rotation.y = Math.PI/4;
  terrain.add(harbour);
  const material = new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.88});
  const vertices: number[] = [], colors: number[] = [];
  const boats: {
    mesh: THREE.Mesh; x: number; z: number; stern: THREE.Vector3; top: THREE.Vector3;
    post: THREE.Vector3; restSquared: number;
  }[] = [];
  const poles: THREE.Vector3[] = [];
  function batch(name: string) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry,material);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.castShadow = name === "harbour-piers";
    mesh.raycast = () => {};
    harbour.add(mesh);
    terrain.userData.triangles = (terrain.userData.triangles ?? 0) + vertices.length/9;
    vertices.length = colors.length = 0;
    return mesh;
  }
  const paint = new THREE.Color();
  function face(color: string, a: Point, b: Point, c: Point, d?: Point) {
    paint.set(color);
    vertices.push(...a, ...b, ...c);
    if (d) vertices.push(...a, ...c, ...d);
    for (let i = 0; i < (d ? 6 : 3); i++) colors.push(paint.r, paint.g, paint.b);
  }
  function box(color: string, [x, y, z]: Point, w: number, h: number, l: number) {
    const p = (i: number, j: number, k: number): Point => [x + w * i / 2, y + h * j / 2, z + l * k / 2];
    for (const s of [-1, 1]) {
      face(color, p(s,-1,-1), p(s,1,-1), p(s,1,1), p(s,-1,1));
      face(color, p(-1,s,-1), p(1,s,-1), p(1,s,1), p(-1,s,1));
      face(color, p(-1,-1,s), p(1,-1,s), p(1,1,s), p(-1,1,s));
    }
  }
  // Square-section struts also keep ropes readable when the camera rotates.
  function spar(color: string, a: Point, b: Point, radius: number) {
    const direction = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).normalize();
    const u = new THREE.Vector3(0, 1, 0);
    if (Math.abs(direction.y) > .98) u.set(0, 0, 1);
    u.cross(direction).setLength(radius);
    const v = direction.clone().cross(u);
    const edge = (at: Point, i: number): Point => {
      const offset = (i % 2 ? u : v).clone().multiplyScalar(i % 4 < 2 ? 1 : -1);
      return offset.add(new THREE.Vector3(...at)).toArray();
    };
    for (let i = 0; i < 4; i++) face(color, edge(a,i), edge(a,i+1), edge(b,i+1), edge(b,i));
  }
  function ropeLine(a: Point, b: Point, sag: number, color = rope) {
    const middle: Point = [(a[0]+b[0])/2, (a[1]+b[1])/2-sag, (a[2]+b[2])/2];
    spar(color, a, middle, .029);
    spar(color, middle, b, .029);
  }
  function pier(x: number, start: number, end: number) {
    const length = Math.abs(end-start), count = Math.ceil(length/.32);
    for (let i = 0; i < count; i++) {
      box([pine, "#c07e43", "#efb568"][i % 3], [x,.51,start+(end-start)*(i+.5)/count], 1.53,.14,length/count-.018);
    }
    for (const side of [-1,1]) {
      const post = x + side*.69;
      box(oak,[post,.38,(start+end)/2],.19,.17,length);
      for (let i = 0; i <= 2; i++) {
        const d = start+(end-start)*i/2;
        box(oak,[post,.38,d],.24,1.42,.24);
        box(ink,[post,.91,d],.26,.15,.26);
        box(rope,[post,1.08,d],.26,.08,.26);
        if (i) ropeLine([post,.92,d],[post,.92,d-(end-start)/2],.22);
      }
    }
    const pole = x - .69;
    spar(oak,[pole,1,end],[pole,2.77,end],.076);
    box(brass,[pole,2.76,end],.18,.18,.18);
    poles.push(new THREE.Vector3(pole,2.72,end));
    // Openwork lobster creels with a dark mesh inside the slats.
    for (const t of [.33,.68]) {
      const d = start+(end-start)*t;
      box("#275758",[x,.8,d],.81,.42,.55);
      for (const k of [-1,0,1]) box(pine,[x+k*.34,.81,d],.07,.5,.61);
      for (const k of [-1,1]) box(brass,[x,.79+k*.17,d],.86,.066,.64);
    }
  }

  function cutter(name: string, across: number, depth: number, yaw: number, scale: number, sail: string, hull: string, mooring: Point) {
    const at = (x: number, y: number, z = 0): Point => [
      scale*(x*Math.cos(yaw)-z*Math.sin(yaw)), y*scale,
      scale*(z*Math.cos(yaw)+x*Math.sin(yaw)),
    ];
    // Flared topsides, painted rubbing strake and raised stem.
    const stations = [[-2.36,.52,.78],[-1.85,.78,.68],[-.65,.91,.59],[.5,.87,.61],[1.55,.61,.72],[2.25,.25,.87],[2.62,.02,1.08]];
    for (let i=1; i<stations.length; i++) {
      const [x,w,h] = stations[i-1], [xx,ww,hh] = stations[i];
      face(i%2 ? pine : "#d7914b",at(x,h,w),at(xx,hh,ww),at(xx,hh,-ww),at(x,h,-w));
      for (const side of [-1,1]) {
        const a = side*w, b = side*ww;
        face(hull,at(x,-.3,a*.5),at(xx,-.3,b*.5),at(xx,hh-.17,b),at(x,h-.17,a));
        face(canvas,at(x,h-.17,a),at(xx,hh-.17,b),at(xx,hh,b),at(x,h,a));
        spar(ink,at(x,h,a),at(xx,hh,b),.071*scale);
      }
    }
    face(hull,at(-2.36,-.3,-.26),at(-2.36,-.3,.26),at(-2.36,.78,.52),at(-2.36,.78,-.52));
    for (const x of [-1.6,-.78,.74]) spar(oak,at(x,.76,-.76),at(x,.76,.76),.12*scale);
    const top = at(.24,5.95);
    spar(oak,at(.24,.57),top,.099*scale);
    spar(oak,at(.24,1.15),at(-2.5,1.52,.38),.067*scale);
    spar(oak,at(1.59,.78),at(3.21,1.16),.067*scale);
    spar(ink,at(-2.36,.8),at(.24,5.56),.028*scale);
    spar(ink,at(3.21,1.16),at(.24,5.56),.028*scale);
    for (const side of [-1,1]) spar(rope,at(-.52,.66,.89*side),at(.24,5.35),.026*scale);
    // Sewn panels follow a convex sail rather than a flat triangle. A raised
    // clew and an inset head leave the wooden mast and stays visible.
    function canvasPanels(main: boolean, color: string) {
      const point = (s: number, t: number): Point => {
        const tack = main ? .09 : .4, clew = main ? -2.45 : 3.02;
        const x = tack+(clew-tack)*s*(1-t);
        const y = 1.21 + (main ? 4.23 : 4.03)*t + (main ? .39 : .02)*s*(1-t);
        return at(x,y,(1-t)*((main ? .38 : -.04)*s + .45*Math.sin(Math.PI*s)));
      };
      for (let col = 0; col < 5; col++) {
        const l = col/5, r = (col+1)/5;
        const tint = col%2 ? color : color === canvas ? "#ffdb90" : "#f65d28";
        face(color,point(l,0),point(r,0),point(r,.045),point(l,.045));
        face(color === canvas ? vermilion : canvas,point(l,.045),point(r,.045),point(r,.105),point(l,.105));
        face(tint,point(l,.105),point(r,.105),point(r,.78),point(l,.78));
        face(color,point(l,.78),point(r,.78),point(0,1));
        spar(rope,point(l,0),point(r,0),.028*scale);
      }
    }
    canvasPanels(true,sail);
    canvasPanels(false,sail === canvas ? vermilion : canvas);
    for (const side of [-1,1]) {
      // Small fenders hang from the gunwales, not from the water plane.
      for (const x of [-.65,.5]) {
        spar(ink,at(x,.65,side*.88),at(x,.44,side*.94),.03*scale);
        spar(brass,at(x,.46,side*.94),at(x,.21,side*.94),.094*scale);
      }
    }
    const mesh = batch(name);
    mesh.position.set(across,0,depth);
    const [x,z] = mainlandToGround(across,depth);
    const stern = new THREE.Vector3(...at(-2.36,.78)), post = new THREE.Vector3(...mooring);
    const restSquared = stern.clone().add(mesh.position).distanceToSquared(post) + 4*.24**2;
    boats.push({mesh,x,z,stern,top:new THREE.Vector3(...top),post,restSquared});
  }

  // Both moorings lie inshore of the fishing boat's closed spline. The
  // northern inlet is narrower, so its cutter is slightly smaller.
  pier(-4.57,22.23,25.9);
  pier(3.82,-12.71,-14.41);
  for (const [x,z] of [[-13.0,23.88],[4.43,22.22],[10.31,-13.3]]) {
    box(ink,[x,.13,z],.55,.48,.55);
    box(vermilion,[x,.46,z],.39,.38,.39);
    box(canvas,[x,.71,z],.31,.16,.31);
    box(vermilion,[x,.91,z],.21,.26,.21);
  }
  batch("harbour-piers");
  cutter("harbour-cutter-south",-8.68,25.12,Math.PI - .08,1.04,vermilion,"#087d82",[-5.26,.97,25.9]);
  cutter("harbour-cutter-north",7.15,-14.22,-.1,.84,canvas,"#bd3827",[4.51,.97,-14.41]);
  // The ropes consist of crossed ribbons. Both ends are shared centreline
  // points. The changing sag takes up slack without stretching the line.
  const up = new THREE.Vector3(0,1,0), normal = new THREE.Vector3();
  const cleat = new THREE.Vector3(), middle = new THREE.Vector3(), head = new THREE.Vector3();
  const point: Point = [0,0,0];
  for (let boat=0; boat<boats.length; boat++) {
    for (let i=0; i<4; i++) face(rope,point,point,point,point);
    face(brass,point,point,point,point);
    face(brass,point,point,point);
  }
  for (let pole=0; pole<poles.length; pole++) {
    face(vermilion,point,point,point,point);
    face(vermilion,point,point,point);
  }
  const lines = batch("harbour-rigging");
  const buffer = lines.geometry.getAttribute("position") as THREE.BufferAttribute;
  buffer.setUsage(THREE.DynamicDrawUsage);
  let cursor = 0;
  function ribbon(a: THREE.Vector3, b: THREE.Vector3, dy: number, dz: number) {
    buffer.setXYZ(cursor++,a.x,a.y-dy,a.z-dz);
    buffer.setXYZ(cursor++,a.x,a.y+dy,a.z+dz);
    buffer.setXYZ(cursor++,b.x,b.y+dy,b.z+dz);
    buffer.setXYZ(cursor++,a.x,a.y-dy,a.z-dz);
    buffer.setXYZ(cursor++,b.x,b.y+dy,b.z+dz);
    buffer.setXYZ(cursor++,b.x,b.y-dy,b.z-dz);
  }
  function pennant(at: THREE.Vector3, phase: number, wind: number) {
    const {x,y,z} = at;
    const fold = .16 * Math.sin(phase) * wind;
    const tip = .28 * Math.sin(phase-1.6) * wind;
    const lift = .09 * Math.cos(phase-1.6);
    buffer.setXYZ(cursor++,x,y,z);
    buffer.setXYZ(cursor++,x,y-.45,z);
    buffer.setXYZ(cursor++,x-.46,y-.31,z+fold);
    buffer.setXYZ(cursor++,x,y,z);
    buffer.setXYZ(cursor++,x-.46,y-.31,z+fold);
    buffer.setXYZ(cursor++,x-.46,y-.07,z+fold);
    buffer.setXYZ(cursor++,x-.46,y-.07,z+fold);
    buffer.setXYZ(cursor++,x-.46,y-.31,z+fold);
    buffer.setXYZ(cursor++,x-.95-.18*wind,y-.16+lift,z+tip);
  }
  let previous = NaN;
  function update(time: number) {
    if (time === previous) return;
    previous = time;
    cursor = 0;
    const wind = villageBreezeStrength(time);
    for (const {mesh,x,z,stern,top,post,restSquared} of boats) {
      const wave = sampleVillageWaves(x,z,time);
      mesh.position.y = wave.height - VILLAGE_SEA_LEVEL;
      // Rotate the sea gradient into the harbour frame, with a little
      // damping for the keel. Absolute pose prevents cumulative drift.
      const k = .8*Math.SQRT1_2;
      normal.set(-(wave.dx-wave.dz)*k,1,-(wave.dx+wave.dz)*k).normalize();
      mesh.quaternion.setFromUnitVectors(up,normal);
      cleat.copy(stern).applyQuaternion(mesh.quaternion).add(mesh.position);
      middle.lerpVectors(cleat,post,.5);
      const slack = restSquared-cleat.distanceToSquared(post);
      const slope = (cleat.y-post.y)**2/restSquared;
      middle.y -= .5*Math.sqrt(Math.max(0,slack/(1-slope)));
      ribbon(cleat,middle,.031,0);
      ribbon(cleat,middle,0,.031);
      ribbon(middle,post,.031,0);
      ribbon(middle,post,0,.031);
      head.copy(top).applyQuaternion(mesh.quaternion).add(mesh.position);
      pennant(head,time*4.4+head.x,wind);
    }
    for (const pole of poles) pennant(pole,time*4.4+pole.x,wind);
    buffer.needsUpdate = true;
    lines.geometry.computeVertexNormals();
  }
  update(0);
  lines.geometry.computeBoundingSphere();
  lines.geometry.boundingSphere!.radius += 1;
  updates.set(terrain,update);
}

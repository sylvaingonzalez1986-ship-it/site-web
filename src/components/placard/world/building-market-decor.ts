import { ExtrudeGeometry, Group, Mesh, Shape, ShapeGeometry } from "three";
import type { Art } from "./interior-art";
import { MAP_ENTRANCES } from "../KqPlacardMap.scene";
import { Assembly, CHARACTER_COLORS, characterMaterial } from "./village-character-art";
import { createVillageLoicHead } from "./village-loic";
import { garmentPanel, garmentVolume, type ClothSection } from "./village-npc-tailoring";

type Pigment = Parameters<Art["box"]>[6];

function silhouette(a: Art, points: readonly [number, number][], x: number, y: number, z: number, paint: Pigment) {
  const shape = new Shape();
  shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point);
  shape.closePath();
  a.add(new ShapeGeometry(shape), paint, [x, y, z]);
}

function loic(room: Art, x: number, z: number, pose: "parcel" | "cards") {
  const a = room.pivot("daytime-resident", [0, 0, 0]);
  const material = characterMaterial();
  for (const side of [-1, 1]) {
    const leg = x + .18 * side;
    a.sphere(.218, leg, .435, z, "guideTeal", [.89, 1.72, .87]);
    a.sphere(.22, leg, .125, z + .112, "earth", [.88, .52, 1.29]);
    a.sphere(.182, leg, .09, z + .126, "knitRib", [1.09, .26, 1.54]);
  }
  const knit: readonly ClothSection[] = [
    [.632, .228, .169], [.675, .282, .201], [.73, .337, .228], [.82, .357, .236],
    [.976, .37, .239], [1.128, .371, .232], [1.203, .326, .203], [1.256, .24, .157],
    [1.292, .134, .11], [1.31, .106, .096],
  ];
  const folds = (y: number, direction: number) => Math.sin(14 * y + direction * 6) * .008;
  const clothing = new Group();
  clothing.position.set(x, 0, z);
  const knitArt = new Assembly();
  knitArt.add(garmentVolume(knit, 24, undefined, folds), CHARACTER_COLORS.tan);
  knitArt.add(garmentVolume([[1.278, .149, .119], [1.29, .134, .11], [1.311, .107, .096]], 18), "#a87350");
  a.sphere(.121, x, 1.286, z, "skin", [1, .78, .97]);
  const apronRows = knit.slice(1, 6);
  knitArt.add(garmentPanel(apronRows, 12, y => {
    const width = y > 1 ? .76 : y > .85 ? .87 : 1.05;
    return [-width, width];
  }, (y, direction) => .017 + folds(y, direction)), "#08635f");
  knitArt.finish("loic-knit-and-apron", clothing, material).raycast = Mesh.prototype.raycast;
  a.attach(clothing);
  for (const side of [-1, 1]) {
    a.rod([x + .207 * side, 1.234, z + .129], [x + .238 * side, 1.083, z + .229], .082, "guideTeal");
    a.sphere(.038, x + .212 * side, 1.073, z + .221, "gold", [1, 1, .57]);
  }
  a.sphere(.055, x + .124, 1.177, z + .225, "guideTeal", [1, 1, .25]);
  a.rod([x + .105, 1.195, z + .24], [x + .134, 1.195, z + .24], .009, "cream");
  a.rod([x + .134, 1.195, z + .24], [x + .122, 1.176, z + .24], .009, "cream");
  a.sphere(.0068, x + .12, 1.155, z + .24, "gold");

  const key = pose === "parcel" ? "market-loic" : "shop-loic";
  const portrait = new Group();
  const face = createVillageLoicHead(portrait, material);
  face.head.scale.setScalar(1.16);
  face.head.rotation.set(-.19, .48, 0, "YXZ");
  face.setExpression(0, true, 0, 0, .36);
  face.head.traverse(part => {
    if (part instanceof Mesh) part.raycast = Mesh.prototype.raycast;
  });
  a.pivot(`${key}-head`, [x, 1.31, z]).attach(portrait);

  a.rod([x - .31, 1.16, z], [x - .44, .99, z + .24], .24, "sandKnit");
  a.sphere(.113, x - .435, .993, z + .241, "sandKnit");
  a.rod([x - .44, .99, z + .24], [x - .30, 1.04, z + .467], .21, "sandKnit");
  a.rod([x - .30, 1.04, z + .467], [x - .273, 1.047, z + .507], .164, "knitRib");
  a.sphere(.116, x - .24, 1.06, z + .54, "skin", [.94, .76, 1.13]);
  const palm: [number, number, number] = pose === "cards" ? [.06, .4, .11] : [-.2, .01, .32];
  a.rod([x + .31, 1.16, z], [x + .47, 1.03, z + .18], .24, "sandKnit");
  a.sphere(.109, x + .47, 1.03, z + .18, "sandKnit");
  const hand = a.pivot(`${key}-hand`, [x + .47, 1.03, z + .18]);
  const cuff = palm.map(value => value * .83) as [number, number, number];
  hand.rod([0, 0, 0], cuff, .21, "sandKnit");
  hand.rod(cuff, palm, .158, "knitRib");
  hand.sphere(.111, ...palm, "skin", [.91, 1.01, .82]);
  if (pose === "cards") {
    card(hand, .01, .59, .11, "teal", "star", .85);
    card(hand, .17, .57, .14, "gold", "sail", .85);
  } else hand.rod([-.21, .02, .29], [-.26, .15, .45], .033, "wood");
}

function card(a: Art, x: number, y: number, z: number, paint: Pigment, mark: "star" | "sail", scale = 1) {
  a.bevelBox(.3 * scale, .42 * scale, .034, .013, x, y, z, "paper");
  a.box(.26 * scale, .38 * scale, .014, x, y, z + .018, paint);
  if (mark === "sail") {
    silhouette(a, [[-.072 * scale, -.045 * scale], [.007 * scale, .113 * scale], [.073 * scale, -.045 * scale]], x, y, z + .027, "paper");
    a.box(.19 * scale, .025 * scale, .01, x, y - .08 * scale, z + .028, "darkTeal");
  } else {
    const points = Array.from({ length: 10 }, (_, i): [number, number] => {
      const angle = Math.PI / 2 + i * Math.PI / 5;
      const radius = (i % 2 ? .043 : .1) * scale;
      return [Math.cos(angle) * radius, Math.sin(angle) * radius];
    });
    silhouette(a, points, x, y, z + .027, "paper");
  }
}

function crate(a: Art, x: number, y: number, z: number, w: number, d: number) {
  a.box(w,.085,d,x,y+.043,z,"walnut");
  for(const side of [-1,1]){
    for(let row=0;row<2;row++) {
      a.box(w,.101,.066,x,y+.088+row*.108,z+side*d/2,"honey",[0,0,0],.87+row*.12);
      a.box(.066,.101,d,x+side*w/2,y+.088+row*.108,z,"wood",[0,0,0],1-row*.09);
    }
    for(const dx of [-w*.40,w*.40]){
      a.box(.057,.215,.03,x+dx,y+.143,z+side*(d/2+.033),"walnut");
      for(const row of [-1,1]) a.box(.029,.026,.008,x+dx,y+.143+row*.06,z+side*(d/2+.05),"forgedIron",[0,0,Math.PI/4]);
    }
  }
}

function flowers(a: Art, x: number, y: number, z: number, color: "blue" | "gold", scale: number) {
  a.cylinder(.2 * scale, .27 * scale, x, y + .135 * scale, z, "honey", .25 * scale);
  a.cylinder(.255 * scale, .05 * scale, x, y + .27 * scale, z, "wood");
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.4;
    const dx = Math.sin(angle) * .22 * scale;
    const dz = Math.cos(angle) * .22 * scale;
    const h = (.48 + i % 3 * .095) * scale;
    a.rod([x, y + .26 * scale, z], [x + dx, y + h, z + dz], .032, "green");
    a.sphere(.13 * scale, x + dx * .75, y + h - .13 * scale, z + dz * .75, "green", [1.35, .35, 1.1]);
    for (let n = 0; n < 5; n++) {
      const theta = n * Math.PI * .4;
      a.sphere(.072 * scale, x + dx + Math.cos(theta) * .07 * scale, y + h + Math.sin(theta) * .07 * scale, z + dz, color);
    }
    a.sphere(.036 * scale, x + dx, y + h, z + dz + .06 * scale, "paper");
  }
}

function shopWindow(a: Art) {
  const x = .08, y = 2.12, z = -4.37;
  const arch = (radius: number, height: number): [number, number][] => [
    [-radius, -height], [radius, -height],
    ...Array.from({ length: 17 }, (_, i): [number, number] => [Math.cos(i * Math.PI / 16) * radius, Math.sin(i * Math.PI / 16) * radius]),
  ];
  const jamb = new Shape();
  arch(1.01, .76).forEach(([xx, yy], i) => { if (i === 0) jamb.moveTo(xx, yy); else jamb.lineTo(xx, yy); });
  jamb.closePath();
  a.add(new ExtrudeGeometry(jamb, { depth: .09, bevelThickness: .033, bevelSize: .025, bevelSegments: 1, steps: 1 }), "stone", [x, y, z - .11]);
  silhouette(a, arch(.83, .67), x, y, z + .028, "darkTeal");
  silhouette(a, arch(.72, .6), x, y, z + .04, "windowGlass");
  a.box(1.42, .12, .018, x, y - .53, z + .054, "blue");
  silhouette(a, [[-.71, -.47], [-.71, -.29], [-.47, -.21], [-.2, -.33], [.12, -.26], [.35, -.1], [.56, -.15], [.71, -.31], [.71, -.52]], x, y, z + .061, "green");
  a.box(.1, .37, .023, x + .37, y - .12, z + .078, "paper");
  // The headland and its lighthouse stay visible through the shop's arched window.
  const treeX = x - .38, treeY = y + .02, treeZ = z + .084;
  a.rod([treeX, treeY - .33, treeZ], [treeX, treeY + .15, treeZ], .018, "wood");
  for (const side of [-1, 1]) a.rod([treeX, treeY - .1, treeZ],
    [treeX + side * .17, treeY + .12, treeZ], .012, "wood");
  const foliage = a.pivot("window-headland-foliage", [treeX, treeY + .13, treeZ]);
  silhouette(foliage, [[-.29, -.05], [-.24, .12], [-.13, .13], [-.06, .23], [.09, .24],
    [.19, .13], [.25, .12], [.29, 0], [.11, -.09], [-.12, -.1]], 0, 0, 0, "glass");
  a.box(.13, .09, .024, x + .37, y + .08, z + .08, "ink");
  silhouette(a, [[-.084, 0], [.084, 0], [0, .103]], x + .37, y + .125, z + .096, "red");
  a.box(.055, 1.28, .08, x, y + .02, z + .099, "teal");
  a.box(1.46, .055, .08, x, y - .24, z + .099, "teal");
  a.bevelBox(2.02, .15, .36, .035, x, y - .73, z + .17, "limestone");
  for (let i = 1; i < 8; i++) {
    const at = i * Math.PI / 8;
    a.rod([x + Math.cos(at) * .85, y + Math.sin(at) * .85, z + .033],
      [x + Math.cos(at) * 1.01, y + Math.sin(at) * 1.01, z + .033], .026, "earth");
  }
}

// The chart uses the actual village's landmark anchors. It is an illustrated
// orientation aid, never a new activity, status display or player record.
function harbourChart(room: Art) {
  const a = room.pivot("harbour-chart", [-3.23, 2.12, -4.25]);
  a.bevelBox(3.55, 2.32, .16, .055, 0, 0, 0, "walnut");
  a.box(3.34, 2.11, .047, 0, 0, .105, "paper");
  a.box(3.20, 1.98, .02, 0, 0, .14, "blue");
  // Schematic coastline, quays and streets; markers are projected from the
  // source anchors rather than inventing locations or a second village.
  silhouette(a, [[-1.58,.95],[1.56,.95],[1.56,-.44],[1.12,-.57],[.77,-.7],[.32,-.64],[-.16,-.77],[-.51,-.66],[-.91,-.76],[-1.27,-.55],[-1.58,-.32]],0,0,.165,"cream");
  for (const y of [-.87,-.79]) for (const x of [-1.25,-.68,.22,.93]) a.box(.25,.023,.013,x,y,.177,"windowGlass");
  const project = ([x,y]: readonly [number,number]): [number,number] => [(x-768)/1536*2.85, (.53-y/1024)*1.6];
  const here=project(MAP_ENTRANCES.shop);
  for (const [id, point] of Object.entries(MAP_ENTRANCES)) {
    const [x,y]=project(point); const isPort=id==="shop";
    if (!isPort) a.rod([here[0],here[1],.186],[x,y,.186],.027,"stone");
    a.cylinder(isPort ? .105 : .073,.032,x,y,.202,isPort?"gold":"darkTeal",isPort ? .105 : .073,[Math.PI/2,0,0]);
    a.sphere(isPort ? .046 : .032,x,y,.235,"paper",[1,1,.28]);
  }
  a.torus(.18,.016,1.26,.68,.193,"darkTeal");
  for(let n=0;n<4;n++){const th=n*Math.PI/2;a.rod([1.26,.68,.2],[1.26+Math.cos(th)*.24,.68+Math.sin(th)*.24,.2],.03,n%2?"darkTeal":"gold");}
}

function decorateShop(a: Art) {
  shopWindow(a);
  harbourChart(a);
  // Blue woven entry runner leads to the harbour officer's reception desk.
  a.bevelBox(2.35,.034,2.52,.012,-.65,.027,1.24,"darkTeal");
  for (const x of [-1.7,.4]) a.box(.04,.009,2.37,x,.052,1.24,"gold");
  for (const z of [.08,2.40]) a.box(2.13,.009,.045,-.65,.052,z,"paper");
  // A single, low archive cabinet replaces the two oversized card displays.
  const x = 3.75, z = -4.07;
  a.bevelBox(2.2,1.72,.59,.049,x,.88,z,"darkTeal");
  for(const yy of [.27,.86,1.5]) a.box(2.25,.085,.65,x,yy,z,"honey");
  for(const xx of [x-1.0,x+1.0]) a.box(.12,1.67,.66,xx,.89,z,"teal");
  for(let row=0;row<2;row++) for(let i=0;i<5;i++) {
    const xx=x-.81+i*.39, yy=.55+row*.63;
    a.bevelBox(.29,.47,.32,.018,xx,yy,z,"wood");
    a.box(.25,.41,.026,xx,yy,z+.176,row?"teal":"gold");
    a.box(.13,.04,.031,xx,yy+.065,z+.195,"paper");
  }
  a.box(2.32,.12,.74,x,1.77,z,"walnut");
  // Nautical instruments on the archive counter and left wall.
  a.torus(.28,.057,x-.52,2.09,z+.12,"brass");
  a.cylinder(.217,.065,x-.52,2.09,z+.12,"paper",.217,[Math.PI/2,0,0]);
  a.rod([x-.52,1.96,z+.19],[x-.42,2.19,z+.19],.044,"darkTeal");
  a.box(.61,.08,.42,x+.41,1.9,z,"paper",[0,.21,0]);
  a.cylinder(.08,.27,x+.73,1.98,z+.21,"gold");
  // A lifebuoy and coiled rope, kept against the wall, never covering a hit target.
  const ring=a.pivot("harbour-lifebuoy",[-5.25,1.54,1.65]);
  ring.torus(.43,.11,0,0,0,"paper",[0,Math.PI/2,0]);
  for(let i=0;i<4;i++){const t=i*Math.PI/2;ring.box(.19,.21,.23,.015,Math.cos(t)*.43,Math.sin(t)*.43,"red",[t,0,0]);}
  a.rod([-5.34,2.02,1.65],[-5.17,1.93,1.65],.055,"wood");
  const rope=a.pivot("harbour-rope",[-4.82,.065,2.92]);
  for(let i=0;i<5;i++)rope.torus(.34-i*.046,.053,0,.055+i*.018,0,"honey",[Math.PI/2,0,0]);
  a.cylinder(.33,.56,4.65,.28,-.48,"wood",.38);
  for(const yy of [.12,.47])a.cylinder(.39,.07,4.65,yy,-.48,"slate");
  a.torus(.27,.055,4.65,.59,-.48,"honey",[Math.PI/2,0,0]);
  // Preserve the Breton flag, its named animation pivot and Loïc's original
  // gestures. Loïc now greets players behind the central album counter.
  const flagZ=-4.25;
  a.rod([1.48,3.54,flagZ],[2.62,3.54,flagZ],.071,"wood");
  const cloth=a.pivot("shop-flag",[1.576,3.54,flagZ]);
  for(let row=0;row<9;row++)for(let col=0;col<8;col++){
    const fold=Math.cos(col*1.46+row*.18);
    cloth.box(.13,.087,.025,col*.124,-.09-row*.083,fold*.035,row%2?"ink":"paper",[0,fold*.15,0],1+fold*.095);
  }
  cloth.box(.42,.41,.041,.149,-.24,.023,"paper");
  for(let i=0;i<8;i++){const xx=-.006+i%3*.15,yy=-.11-Math.floor(i/3)*.12;silhouette(cloth,[[0,.043],[.015,.01],[.044,-.025],[0,-.013],[-.044,-.025],[-.015,.01]],xx,yy,.047,"ink");}
  loic(a,-.65,-.27,"cards");
}

function lamp(a: Art, x: number, y: number, z: number, paint: Pigment) {
  a.cylinder(.36, .28, x, y, z, paint, .15);
  a.cylinder(.37, .035, x, y - .15, z, "earth");
  a.cylinder(.322, .019, x, y - .176, z, "paper");
  a.sphere(.095, x, y - .19, z, "paper");
  a.cylinder(.115, .19, x, y + .22, z, paint);
}

function jar(a: Art, x: number, y: number, z: number, tone: "green" | "leaf" | "gold") {
  a.cylinder(.134, .29, x, y + .155, z, "windowGlass");
  a.cylinder(.12, .25, x, y + .134, z + .018, tone);
  a.cylinder(.146, .06, x, y + .318, z, "bronze");
  a.rod([x + .068, y + .082, z + .113], [x + .068, y + .25, z + .119], .012, "paper");
  a.box(.135, .105, .02, x, y + .138, z + .13, "paper");
}

function parcel(a: Art, x: number, y: number, z: number, size: number) {
  a.box(size, size * .67, size * .82, x, y + size * .335, z, "honey");
  a.box(size * 1.008, size * .678, size * .24, x, y + size * .335, z, "paper");
  a.box(size * .18, size * .682, size * .828, x, y + size * .335, z, "paper");
  a.torus(size * .15, .017, x - size * .12, y + size * .74, z, "earth", [0, .3, .4]);
  a.torus(size * .15, .017, x + size * .12, y + size * .74, z, "earth", [0, -.3, -.4]);
}

function decorateMarket(a: Art) {
  // The commerce reads as a public shop at the front and a service garage behind.
  // Back room concrete finish and a yellow parking bay under the combi.
  a.box(11.8,.025,5.25,0,.026,-2.76,"stone");
  for(let n=0;n<10;n++) a.box(.018,.006,5.19,-5.9+(n+1)*1.07,.043,-2.76,"slate");
  for(let n=0;n<5;n++) a.box(11.75,.006,.02,0,.043,-5.33+n*1.04,"slate");
  for(const x of [-4.75,-1.65]) a.box(.065,.01,4.35,x,.052,-2.85,"gold");
  for(const z of [-5.03,-.67]) a.box(3.12,.01,.065,-3.2,.052,z,"gold");
  // Shutter and garage frame, mounted to the actual rear wall.
  a.box(3.8,3.05,.13,-3.2,1.53,-5.35,"slate");
  a.frame(3.87,3.12,-3.2,1.56,-5.24,"darkTeal",.14);
  for(let n=0;n<13;n++) a.box(3.52,.17,.035,-3.2,.25+n*.215,-5.235,"steel",[0,0,0],.78+n%3*.08);
  a.box(.65,.12,.08,-3.2,.27,-5.19,"ink");
  // Low dividing wall and archway: no closed partition blocking the camera's view.
  for(const x of [-3.88,3.88]) {a.box(4.03,.82,.16,x,.44,-.36,"darkTeal");a.box(4.10,.12,.27,x,.90,-.36,"honey");}
  for(const x of [-1.84,1.84]) {a.box(.24,2.4,.28,x,1.20,-.36,"wood");a.box(.31,.14,.34,x,2.40,-.36,"honey");}
  a.box(3.85,.15,.25,0,2.52,-.36,"wood");
  // Front: shop display cabinets along the left wall, packed with jars and packages.
  const shelfX=-5.66;
  for(const z of [1.01,3.59]) {
    a.box(.14,2.72,2.25,shelfX,1.42,z,"darkTeal");
    for(const dz of [-1.1,1.1])a.box(.61,2.83,.13,shelfX+.23,1.46,z+dz,"teal");
    for(const y of [.29,.88,1.47,2.06,2.65]){
      a.box(.64,.10,2.28,shelfX+.25,y,z,"honey");
      for(let i=0;i<5;i++){const dz=(i-2)*.40;if(i%3===0) parcel(a,shelfX+.34,y+.055,z+dz,.26);else jar(a,shelfX+.34,y+.055,z+dz,i%2?"gold":"leaf");}
    }
  }
  // Front customer aisle: warm tiled runner and a welcome rug.
  a.box(2.30,.014,4.79,.15,.024,2.43,"velvet");
  for(const x of [-.88,1.18])a.box(.045,.008,4.62,x,.032,2.43,"gold");
  for(const z of [.25,4.55])a.box(1.95,.008,.045,.15,.033,z,"honey");
  for(const x of [-3.4,3.3]) {a.rod([x,3.80,-.51],[x,3.48,.46],.075,"wood");lamp(a,x,3.31,.46,"honey");}
  // Right side of shop: a little open shelf with display parcels and a lamp.
  a.box(.69,1.9,1.62,5.48,1.0,1.63,"darkTeal");for(const y of [.38,.95,1.52]){a.box(.71,.09,1.65,5.45,y,1.63,"honey");for(const dz of [-.55,0,.55])jar(a,5.30,y+.05,1.63+dz,dz===0?"leaf":"gold");}
  flowers(a,5.34,0,4.17,"gold",.9);
  // Decorative garage supplies outside the vehicle footprint.
  crate(a,-5.33,0,-.93,.62,.56);parcel(a,-5.34,.08,-.93,.40);
  a.box(.54,1.64,.7,-5.58,.85,-3.62,"darkTeal");for(const y of [.40,.78,1.14,1.50])a.box(.035,.045,.37,-5.26,y,-3.62,"gold");
  // Display a store host at the checkout, not in the vehicle aisle.
  loic(a, 3.25, 1.22, "parcel");
}

export function furnishMarket(a: Art, room: "market" | "shop") {
  if (room === "market") decorateMarket(a);
  else decorateShop(a);
}

function counter(a: Art, w: number, d: number, pigment: "darkTeal" | "teal" | "wood") {
  a.box(w * .88, .79, d * .86, 0, .49, 0, pigment);
  a.bevelBox(w,.139,d,.04,0,.944,0,"honey");
  for(let i=0;i<4;i++) a.box(w*.942,.011,d*.217,0,1.016,(i-1.5)*d*.221,"honey",[0,0,0],[.88,1,.93,.97][i]);
  a.bevelBox(w * .95, .13, d * .9, .026, 0, .083, 0, "walnut");
  for (const x of [-w * .43, 0, w * .43]) a.box(.1, .75, .07, x, .48, d * .442, "wood");
  for (const sign of [-1, 1]) {
    a.box(w * .39, .48, .035, sign * w * .225, .485, d * .443, pigment);
    a.frame(w*.38,.48,sign*w*.225,.485,d*.465,"honey",.034);
    const x=sign*w*.225;
    for(const f of [-1,1]) a.box(w*.315,.019,.020,x,.485+f*.189,d*.483,"walnut");
    for(const fx of [-1,1]) a.box(.025,.369,.021,x+fx*w*.154,.485,d*.483,"walnut");
  }
}

export function furnishMarketStation(a: Art, objectId: string, w: number, d: number): boolean {
  if (objectId === "commerce-prospect") {
    // Hand-built miniature based on the game's existing illustrated rural utility van:
    // pale mustard corrugated steel, green rounded roof, sloping cab and vertical grille.
    const vw=w*.81, vd=d*.91, f=vd*.49;
    const body = new Shape();
    body.moveTo(-vd*.46,.39);body.lineTo(f-.03,.39);body.lineTo(f,.93);
    body.lineTo(vd*.36,1.58);body.quadraticCurveTo(vd*.32,1.67,vd*.25,1.70);
    body.lineTo(-vd*.45,1.70);body.quadraticCurveTo(-vd*.49,1.50,-vd*.49,1.19);body.closePath();
    a.add(new ExtrudeGeometry(body,{depth:vw*.87,bevelEnabled:true,bevelThickness:.065,bevelSize:.045,bevelSegments:2,steps:1}),"marketVanCream",[vw*.435,0,0],[0,-Math.PI/2,0]);
    // The soft arched green roof continues over the cab, instead of a separate white camper cap.
    const roof = new Shape();
    roof.moveTo(-vw*.47,1.66);roof.quadraticCurveTo(-vw*.43,1.89,-vw*.14,1.97);
    roof.quadraticCurveTo(0,2.0,vw*.14,1.97);roof.quadraticCurveTo(vw*.43,1.89,vw*.47,1.66);roof.closePath();
    a.add(new ExtrudeGeometry(roof,{depth:vd*.80,bevelEnabled:true,bevelThickness:.09,bevelSize:.055,bevelSegments:3,steps:1}),"marketVanRoof",[0,0,-vd*.46]);
    a.box(vw*.94,.034,vd*.79,0,1.67,-vd*.065,"marketVanRib");
    const sx=vw*.465;
    for(const sign of [-1,1]){
      const outer=sign*(sx+.023);
      // A solid rear cargo side, a single cab window, ribbed sheet metal and panel seams.
      a.box(.035,.68,vd*.56,outer,1.27,-vd*.17,"marketVanCream");
      for(const y of [.96,1.61]) a.box(.037,.022,vd*.57,outer+sign*.007,y,-vd*.17,"marketVanRib");
      for(const z of [-vd*.45,vd*.11])a.box(.036,.67,.023,outer+sign*.007,1.28,z,"marketVanRib");
      for(let i=0;i<8;i++){const y=.53+i*.062;a.box(.048,.023,vd*.54,outer,y,-vd*.175,"marketVanRib");a.box(.037,.011,vd*.53,outer+sign*.023,y+.014,-vd*.175,"marketVanCream");}
      // Fluted door below a single side window.
      for(let i=0;i<6;i++)a.box(.046,.021,vd*.21,outer,.59+i*.073,vd*.225,"marketVanRib");
      a.bevelBox(.065,.48,vd*.20,.045,outer,1.38,vd*.225,"ink");
      a.bevelBox(.070,.40,vd*.164,.035,outer+sign*.021,1.38,vd*.225,"slate");
      a.box(.02,.30,.055,outer+sign*.057,1.40,vd*.27,"windowGlass",[.13,0,0]);
      for(const z of [vd*.112,vd*.348])a.box(.037,.60,.024,outer,1.04,z,"marketVanRib");
      a.box(.078,.039,.14,outer+sign*.04,1.04,vd*.19,"marketVanMetal");
      a.rod([outer+sign*.023,1.25,vd*.33],[outer+sign*.20,1.37,vd*.40],.042,"marketVanMetal");
      a.sphere(.105,outer+sign*.20,1.39,vd*.40,"marketVanMetal",[.55,1,.85]);
      // Rounded wheel guards, dark rubber, yellow hubs capped with a muted metal hubcap.
      for(const z of [-vd*.31,vd*.31]){
        a.cylinder(.35,.25,sign*(sx+.005),.35,z,"ink",.35,[0,0,Math.PI/2]);
        a.cylinder(.229,.264,sign*(sx+.014),.35,z,"marketVanCream",.229,[0,0,Math.PI/2]);
        a.cylinder(.13,.28,sign*(sx+.018),.35,z,"marketVanMetal",.13,[0,0,Math.PI/2]);
        for(let i=0;i<8;i++){const at=Math.PI*i/7;const z1=z+Math.cos(at)*.402,y1=.35+Math.sin(at)*.402;const at2=Math.PI*(i+1)/7;if(i<7)a.rod([outer+sign*.045,y1,z1],[outer+sign*.045,.35+Math.sin(at2)*.402,z+Math.cos(at2)*.402],.052,"marketVanRib");}
      }
    }
    // Split, inclined windscreen with two wipers and a central divider.
    const windZ=vd*.403, windY=1.38;
    for(const x of [-vw*.207,vw*.207]){
      a.bevelBox(vw*.40,.48,.085,.045,x,windY,windZ,"ink",[-.55,0,0]);
      a.bevelBox(vw*.34,.40,.09,.04,x,windY+.004,windZ+.04,"slate",[-.55,0,0]);
      a.rod([x-.20,1.28,windZ+.15],[x+.07,1.38,windZ+.09],.029,"ink");
      a.rod([x+.12,1.28,windZ+.15],[x+.19,1.52,windZ+.01],.028,"windowGlass");
    }
    a.rod([0,1.14,windZ+.16],[0,1.63,windZ-.14],.072,"marketVanCream");
    // Distinctive narrow vertical front grille, horizontal chevron slats, round lights.
    a.bevelBox(vw*.44,.65,.13,.06,0,.76,f+.004,"marketVanRib");
    a.bevelBox(vw*.35,.56,.14,.045,0,.76,f+.025,"ink");
    for(let i=0;i<7;i++){const y=.53+i*.072;a.rod([-vw*.15,y+.018,f+.108],[0,y+.045,f+.109],.026,"marketVanCream");a.rod([0,y+.045,f+.109],[vw*.15,y+.018,f+.108],.026,"marketVanCream");}
    for(const x of [-vw*.34,vw*.34]){
      a.cylinder(.165,.102,x,.77,f+.018,"marketVanRib",.165,[Math.PI/2,0,0]);
      a.cylinder(.133,.118,x,.77,f+.047,"marketVanCream",.133,[Math.PI/2,0,0]);
      a.cylinder(.102,.13,x,.77,f+.066,"glass",.102,[Math.PI/2,0,0]);
      a.cylinder(.055,.058,x,.53,f+.053,"gold",.055,[Math.PI/2,0,0]);
      for(let i=0;i<4;i++)a.box(.30,.021,.046,x,.99+i*.05,f-.035-i*.016,"marketVanRib");
    }
    a.bevelBox(vw*.98,.13,.19,.05,0,.31,f+.13,"marketVanMetal");
    a.bevelBox(vw*.89,.13,.18,.04,0,.31,-vd*.49-.09,"marketVanMetal");
    a.box(.30,.10,.041,0,.40,f+.14,"paper");
    // Rear double solid doors, vertical seam with matching corrugated lower panels.
    for(const x of [-vw*.22,vw*.22]){a.box(vw*.40,.92,.07,x,1.03,-vd*.466,"marketVanCream");for(let i=0;i<8;i++)a.box(vw*.37,.022,.035,x,.59+i*.079,-vd*.51,"marketVanRib");}
    a.box(.027,.91,.029,0,1.05,-vd*.518,"marketVanRib");
    for(const x of [-vw*.37,vw*.37])a.box(.10,.18,.048,x,.65,-vd*.52,"red");
  } else if (objectId === "commerce-studio") {
    counter(a,w,d,"teal");
    const rear=-d*.35;
    a.bevelBox(w*.60,.83,.11,.04,0,1.44,rear,"paper");
    a.box(w*.59,.025,d*.45,0,1.065,rear+d*.22,"paper");
    jar(a, -.18,1.06,rear+d*.23,"leaf");jar(a,.18,1.06,rear+d*.23,"gold");
    // Camera with lens on a low desktop tripod and two studio lights.
    const cz=d*.27, cy=1.38;
    for(const x of [-.16,.16]) a.rod([0,cy-.10,cz],[x,1.04,cz+.10],.038,"ink");
    a.rod([0,cy-.10,cz],[0,1.04,cz-.15],.038,"ink");
    a.bevelBox(.44,.28,.20,.034,0,cy,cz,"slate");a.cylinder(.14,.20,0,cy,cz-.18,"ink",.14,[Math.PI/2,0,0]);a.cylinder(.095,.021,0,cy,cz-.29,"glass",.095,[Math.PI/2,0,0]);
    for(const x of [-w*.39,w*.39]) {a.rod([x,1.03,rear],[x,1.84,rear+.08],.055,"forgedIron");a.bevelBox(.28,.37,.11,.04,x,1.90,rear+.16,"slate",[.1,0,x<0?-.22:.22]);a.box(.23,.31,.02,x,1.90,rear+.23,"paper",[.1,0,x<0?-.22:.22]);}
  } else if (objectId === "commerce-collections") {
    counter(a,w,d,"wood");
    a.box(.87,.10,.53,-w*.24,1.07,-d*.15,"slate");
    a.box(.84,.29,.49,-w*.24,1.25,-d*.15,"darkTeal");
    a.box(.63,.055,.38,-w*.24,1.43,-d*.15,"steel");a.rod([-w*.24,1.43,-d*.15],[-w*.24+.42,1.62,-d*.14],.06,"brass");
    for(const [x,z,k] of [[.28,.17,.36],[.64,.18,.28],[.48,-.17,.42]]) parcel(a,x,1.015,z,k);
    for(const off of [-.3,-.13,.04]) a.box(.33,.018,.25,-w*.10,1.044,d*.28+off,"paper");
    a.box(.14,.013,.21,-w*.10,1.066,d*.28-.02,"teal");
    a.rod([-w*.40,1.07,d*.28],[-w*.25,1.07,d*.28],.036,"gold");
  } else if (objectId === "commerce-overview") {
    counter(a,w,d,"teal");
    a.frame(w*.60,.45,0,.48,d*.46,"honey",.06);
    // Till and POS, receipt, packing bag and display bell. No row of office computers.
    a.bevelBox(.72,.23,.53,.06,w*.17,1.16,-d*.13,"slate");
    a.bevelBox(.70,.40,.13,.04,w*.17,1.48,-d*.18,"darkTeal",[-.16,0,0]);
    a.box(.59,.31,.022,w*.17,1.48,-d*.18+.078,"windowGlass",[-.16,0,0]);
    for(let i=0;i<4;i++) for(let j=0;j<3;j++)a.box(.085,.021,.065,w*.17+(i-1.5)*.11,1.29,-d*.13+(j-1)*.11,"paper");
    a.box(.24,.045,.20,w*.17+.02,1.29,d*.16,"paper");
    a.cylinder(.14,.08,-w*.22,1.06,d*.19,"brass");a.sphere(.06,-w*.22,1.15,d*.19,"gold",[1,.9,1]);
    parcel(a,-w*.30,1.02,-d*.17,.47);
  } else if (objectId === "commerce-boutique") {
    // Broad merchandising counter with open, raised product stands rather than a desk.
    counter(a,w,d,"darkTeal");
    a.box(w*.89,.06,d*.81,0,1.05,0,"velvet");
    a.bevelBox(w*.88,.12,d*.31,.025,0,1.29,-d*.27,"honey");
    a.bevelBox(w*.88,.12,d*.35,.025,0,1.08,-d*.02,"wood");
    for(let n=0;n<9;n++) {const x=(n-4)*w*.09;jar(a,x,1.36,-d*.27,n%3===0?"gold":n%3===1?"leaf":"green"); if(n%2===0)parcel(a,x,1.15,d*.24,.34);else jar(a,x,1.14,d*.22,"leaf");}
    for(const x of [-w*.42,w*.42]){a.box(.10,.51,.10,x,1.28,-d*.34,"brass");a.box(.10,.51,.10,x,1.28,d*.30,"brass");}
    a.rod([-w*.42,1.54,d*.30],[w*.42,1.54,d*.30],.04,"brass");
    for(const x of [-w*.3,0,w*.3]){a.box(.40,.16,.031,x,.92,d*.51,"paper");for(let i=0;i<2;i++)a.box(.25,.023,.013,x,.95-i*.055,d*.53,"ink");}
    // The countertop site preview has a single small catalog tablet on the end.
    a.bevelBox(.43,.34,.09,.028,w*.41,1.30,-d*.1,"slate",[-.16,0,0]);a.box(.34,.24,.02,w*.41,1.30,-d*.1+.055,"paper",[-.16,0,0]);
  } else if (objectId === "sales") {
    counter(a, w, d, "darkTeal");
    crate(a, -w * .275, 1.007, -.06, w * .36, d * .64);
    for (let i = 0; i < 3; i++) {
      const x = -w * .385 + i * .26;
      a.box(.21, .38 + i % 2 * .08, .116, x, 1.265, -.1, "paper", [0, 0, (.08 - i * .071)]);
      a.box(.123, .035, .012, x, 1.28, -.039, "green");
    }
    for (const x of [.09, .42]) jar(a, x, 1.006, d * .25, "leaf");
    parcel(a, .29, 1.009, -d * .25, .45);
    a.cylinder(.2, .05, w * .35, 1.038, -.085, "slate");
    a.rod([w * .35, 1.06, -.085], [w * .35, 1.53, -.085], .054, "honey");
    a.rod([w * .35 - .23, 1.45, -.085], [w * .35 + .23, 1.5, -.085], .041, "gold");
    for (const side of [-1, 1]) {
      const x = w * .35 + side * .21;
      a.rod([x, 1.47, -.085], [x, 1.26, -.085], .017, "ink");
      a.cylinder(.11, .04, x, 1.24, -.085, "gold", .14);
    }
  } else if (objectId === "stock") {
    for (const x of [-w * .47, w * .47]) for (const z of [-d * .43, d * .43]) a.box(.11, 1.81, .11, x, .92, z, "darkTeal");
    a.box(w * .91, 1.61, .085, 0, .94, -d * .38, "teal");
    for (const y of [.28, .83, 1.39]) {
      a.box(w, .09, d * .91, 0, y, 0, "wood");
      a.box(w*.95,.05,.046,0,y+.01,d*.46,"honey");
      a.box(w*.93,.017,.022,0,y-.016,d*.485,"walnut");
      for (const x of [-w*.416,w*.416]) a.box(.062,.039,.022,x,y+.005,d*.489,"bronze");
      for (const x of [-w * .32, 0, w * .32]) parcel(a, x, y + .05, 0, y < .5 ? .45 : .32);
    }
    a.box(w, .13, d, 0, 1.81, 0, "darkTeal");
    a.box(w * .35, .12, .036, 0, 1.81, d * .505, "paper");
  } else if (objectId === "communication") {
    for (const x of [-w * .43, w * .43]) {
      a.box(.095, 2.22, .11, x, 1.12, 0, "wood");
      a.box(.15, .075, d * .96, x, .04, 0, "earth");
    }
    a.box(w, 1.31, .12, 0, 1.51, 0, "honey");
    a.frame(w, 1.32, 0, 1.51, .043, "wood", .073);
    const notes: readonly (readonly [number, number, number, number])[] = [[-.32, 1.62, .34, .53], [-.08, 1.76, .43, .37], [.17, 1.67, .4, .54], [.36, 1.8, .25, .33], [.35, 1.24, .27, .35], [-.08, 1.22, .34, .29]];
    for (const [dx, y, width, height] of notes) {
      const x = dx * w;
      a.box(width, height, .026, x, y, .077, "paper", [0, 0, dx * .26]);
      a.sphere(.029, x, y + height * .37, .097, "gold");
      for (let i = 0; i < 3; i++) a.box(width * (.73 - i * .09), .024, .011, x, y + .065 - i * .061, .098, i ? "stone" : "darkTeal");
    }
  } else if (objectId === "business") {
    counter(a, w, d, "wood");
    const x = w * .185, z = d * -.245;
    a.box(.57, .08, .41, x, 1.041, z, "slate");
    a.box(.65, .49, .14, x, 1.34, z, "darkTeal", [-.13, 0, 0]);
    a.box(.54, .38, .018, x, 1.35, z + .076, "glass", [-.13, 0, 0]);
    a.box(.56, .043, .17, x, 1.027, z + .29, "teal");
    const bookX = -w * .2;
    a.box(.65, .042, .31, bookX, 1.028, .12, "teal", [0, .1, 0]);
    for (const side of [-1, 1]) {
      a.box(.315, .036, .29, bookX + side * .157, 1.055, .12, "paper", [0, .1, side * -.08]);
      for (let line = 0; line < 4; line++) a.box(.245, .008, .015, bookX + side * .157, 1.08, .035 + line * .05, "stone", [0, .1, side * -.08]);
    }
    parcel(a, -w * .33, 1.01, -d * .27, .32);
  } else if (objectId === "packs" || objectId === "buddies") {
    const buddy = objectId === "buddies";
    counter(a, w, d, buddy ? "teal" : "darkTeal");
    for (const side of [-1, 1]) {
      const center = side * w * .26;
      crate(a, center, 1.007, d * -.08, w * .405, d * .66);
      for (let row = 0; row < 2; row++) for (let column = 0; column < 3; column++) {
        card(a, center + (column - 1) * w * .105, 1.31 + row * .125, d * (.12 - row * .26),
          buddy ? "gold" : "teal", buddy && column === 1 ? "star" : buddy ? "sail" : "star", .8);
      }
    }
  } else if (objectId === "collection") {
    counter(a, w, d, "teal");
    // The central album desk doubles as the harbour reception counter.
    a.cylinder(.195,.035,0,.49,d*.495,"paper",.195,[Math.PI/2,0,0]);
    a.torus(.188,.024,0,.49,d*.522,"brass");
    for(let n=0;n<4;n++){const th=n*Math.PI/2;a.rod([0,.49,d*.54],[Math.cos(th)*.15,.49+Math.sin(th)*.15,d*.54],.035,n%2?"darkTeal":"gold");}
    a.cylinder(.115,.065,w*.41,1.055,-d*.37,"brass");
    a.sphere(.102,w*.41,1.11,-d*.37,"brass",[1,.74,1]);
    a.sphere(.027,w*.41,1.195,-d*.37,"gold");
    for (const side of [-1, 1]) {
      const x = side * w * .2;
      a.box(w * .399, .07, d * .69, x, 1.062, 0, "darkTeal");
      a.box(w * .385, .065, d * .66, x, 1.115, 0, "paper", [0, 0, -.06 * side]);
      for (let row = 0; row < 2; row++) for (let column = 0; column < 2; column++) {
        const z = d * (row ? .156 : -.156), cardX = x + (column ? .22 : -.22);
        a.box(.32, .022, .4, cardX, 1.158, z, row === column ? "gold" : "teal");
        a.box(.19, .007, .072, cardX, 1.172, z - .11, "paper");
        a.sphere(.081, cardX, 1.17, z + .048, "cream", [1, .14, 1]);
      }
    }
  } else {
    return false;
  }
  return true;
}

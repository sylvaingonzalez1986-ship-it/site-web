import type { Branch, Point } from "./kq-four-study";

type FloralStamp = {
 point: Point;
 angle: number;
 relative: number;
 variant: number;
 amount: number;
 induction: number;
};

// A visual subdivision of a branch's existing floral amount, not additional
// engine sites. Persisted axillary florets are rendered separately. Every
// decoration follows a retained tissue attachment, including leafless nodes.
export function naturalFloralLayout(b: Branch): FloralStamp[] {
 if (!b.pose || b.cut || !(b.bloom || b.induction)) return [];
 const stamps: FloralStamp[] = [];
 const {width, heading} = b.pose;
 const add = (point:Point, side:number, relative:number, variant:number, amount=b.bloom) => {
  stamps.push({point, angle:heading+side*.68, relative:amount<.17?relative*1.52:relative, variant, amount, induction:b.induction});
 };
 for (const n of b.nodes) {
  if (n.status==="removed" || n.floret || n.floretInduction) continue;
  add(n.p,n.side,n.level===0?.34:.46,10+n.level*2+Number(n.side===1));
 }
 // Extra leaf pairs are actual geometry but are not independently selectable
 // axillary sites. Keep their decorations stable after leaf removal whenever
 // an attachment is retained by the shoot pose.
 for (const {tier,point:p} of b.pose.attachments??[]) {
  if (b.joins.some(j=>Math.hypot(j[0]-p[0],j[1]-p[1])<.001)) continue;
  for (const side of [-1,1]) {
   const offset=.38*width*side;
   const point:Point=[p[0]+Math.cos(heading)*offset,p[1]+Math.sin(heading)*offset];
   add(point,side,.37,20+tier*2+Number(side===1));
  }
 }
 // The crown remains a green shoot at onset; a compact terminal group is
 // only a later visual component of the same recorded branch aggregate.
 if (b.bloom>=.17) {
  const relative=.18+.40*Math.min(1,(b.bloom-.17)/.83);
  add(b.tip,0,relative,0);
 }
 return stamps;
}

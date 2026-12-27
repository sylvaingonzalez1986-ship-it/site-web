import type {KqEcosystemScene} from "./kq-bed-ecosystem-render";

type Pen = CanvasRenderingContext2D;
type Bounds = {x:number;y:number;w:number;h:number;k:number};
type Kind = keyof NonNullable<KqEcosystemScene['mix']>;
type Pt = {x:number;y:number};
const {sin,PI,min,max,floor} = Math;
const surface=(x:number)=>124+4.4*sin(.024*x)+3.6*sin(.059*x)+1.4*sin(.241*x);
const unit=(t:number)=>min(1,max(0,t));
const ease=(t:number)=>unit(t)**2*(3-2*unit(t));
const valid=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n)&&n>=0&&n<=1;
const visible=(b:Bounds,x:number,y:number,d:number)=>x>=b.x-d&&x<=b.x+b.w+d&&y>=b.y-d&&y<=b.y+b.h+d;
function rng(seed:number) {
  let n=seed>>>0;
  return ()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);
}
function bead(c:Pen,x:number,y:number,rx:number,ry:number,fill:string,a=0) {
  c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,a,0,PI*2);c.fill();
}
function face(c:Pen,col:string,...pts:number[]) {
  c.fillStyle=col;c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.closePath();c.fill();
}
function line(c:Pen,col:string,w:number,...pts:number[]) {
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
  c.stroke();
}

// All dimensions in this function are relative to the radius of one grain.
// Reuse the four material colours from KqBedLiveCutaway. No nutrient tint.
function grain(c:Pen,kind:Kind,detail:boolean) {
  bead(c,.13,.29,1.21,.83,'#170e0bb5');
  switch(kind) {
    case 'verm': {
      // Vermiculite, a flake with a stack of thin, ochre-coloured lamellae.
      face(c,'#472715',-1.11,.26,-.77,-.44,-.06,-.93,1.13,-.11,.79,.53,-.51,1.02);
      for(let j=2;j>=0;j--){
        const v=j*.2;
        face(c,'#a16a38',-1.04,v-.1,-.28,v-.78,.99,v-.36,.84,v,-.57,v+.42);
        face(c,j?'#e1a158':'#f3c775',-1.04,v-.1,-.31,v-.87,1.03,v-.49,.89,v-.22,-.6,v+.24);
      }
      face(c,'#d58f42',-.61,.24,-.31,-.86,1.03,-.49,.89,-.22);
      if(detail)line(c,'#fff0aa',.078,-.96,-.13,-.33,-.83,.57,-.61);
      break;
    }
    case 'structure': {
      // Perlite / vermiculite. An ivory facet with small inset pores.
      face(c,'#695342',-1.05,-.35,-.28,-.92,.59,-.76,1.12,-.16,.65,.69,-.32,.95,-.96,.52);
      face(c,'#cbb195',-1.02,-.36,-.28,-.83,.59,-.7,1.06,-.15,.59,.56,-.41,.84,-.91,.43);
      face(c,'#ecddba',-1.02,-.36,-.3,-.88,.59,-.76,1.06,-.15,-.14,.36,-.93,.19);
      face(c,'#fff2d6',-1.02,-.36,-.29,-.88,.59,-.76,.05,-.46,-.44,-.26);
      face(c,'#a58a69',-.17,.35,1.06,-.15,.59,.56,-.41,.84);
      if(detail)for(const [x,y,z] of [[-.43,-.1,.19],[.32,-.35,.13],[.15,.05,.09],[.39,.38,.16]]){
        bead(c,x,y+.05,z,z*.65,'#fff2caa3');bead(c,x,y,z,z*.59,'#53433580');
      }
      break;
    }
    case 'compost': {
      // Lombricompost, small rounded connected crumbs.
      for(const [x,y,z] of [[.42,.25,.66],[-.51,.19,.57],[-.54,-.27,.64],[.32,-.4,.51],[0,0,.62]]){
        bead(c,x,y,z,z*.78,'#31180e');bead(c,x-.06,y-.08,z*.93,z*.63,'#854629');
        bead(c,x-.11,y-.19,z*.73,z*.36,'#aa6537',-.17);
        if(detail)bead(c,x-.24,y-.27,z*.28,z*.15,'#da9a56',-.27);
      }
      break;
    }
    case 'biochar': {
      face(c,'#130f10',-1.22,-.36,-.56,-.9,.95,-.63,1.26,.19,.58,.87,-.87,.64);
      face(c,'#4e4b46',-1.22,-.36,-.56,-.9,.95,-.63,.37,-.11,-.23,-.21);
      face(c,'#23232a',-1.22,-.36,-.23,-.21,.37,-.11,.58,.82,-.87,.6);
      face(c,'#313239',.37,-.11,.95,-.63,1.26,.19,.58,.82);
      if(detail) {
        line(c,'#928473',.08,-1.11,-.38,-.55,-.84,.77,-.64);
        line(c,'#171614',.1,-.83,-.49,-.59,-.57,.14,-.48);
        for(let i=0;i<4;i++)line(c,'#131217',.09,-.98+.35*i,-.12+i*.042,-.76+.35*i,.48);
        bead(c,.81,.11,.14,.23,'#0e1014',.49);
      }
      break;
    }
  }
}

function inclusions(c:Pen,s:KqEcosystemScene,b:Bounds) {
  for(const kind of ['verm','structure','compost','biochar'] as const){
    const dose=s.mix?.[kind];
    if(!dose||!Number.isFinite(dose)||dose<0)continue;
    // Register the facets over the exact pigments already placed by minerals().
    // The base renderer uses grams for biochar, litres for the other three.
    const n=min(225,Math.ceil(dose*(kind==='biochar'?.048:2.1))),r=rng(s.seed+kind.charCodeAt(0));
    for(let i=0;i<n;i++){
      const x=r()*1000,y=surface(x)+5+r()*388,z=.5+r()**2*3.2;
      const turn=(r()-.5)*1.46;
      // Preserve 7 vertices x 2 samples, even outside the camera.
      for(let j=1;j<14;j++)r();
      if(z*b.k<1.1||!visible(b,x,y,8))continue;
      c.save();c.translate(x,y);c.rotate(turn);c.scale(z,z);c.globalAlpha=.95-.35*ease((y-162)/340);
      grain(c,kind,z*b.k>3.5);
      c.restore();
    }
  }
}

// Compressed cells show shallow, flattened laminae instead of an opaque band.
// Their positions and colour do not depend on camera crop or iteration time.
function compaction(c:Pen,s:KqEcosystemScene,b:Bounds) {
  for(let i=0;i<min(24,s.zones?.length??0);i++){
    const compact=s.zones?.[i]?.compact;
    if(!valid(compact)||compact<=.28)continue;
    const strength=ease((compact-.28)/.6),r=rng(s.seed+76103+i*77);
    const ox=(i%8)*125,oy=125+floor(i/8)*395/3;
    if(!visible(b,ox+62.5,oy+65,103))continue;
    for(let j=0;j<9;j++){
      const x=ox+125*r(),y=oy+130*r(),a=r()*.29-.146;
      const radius=7+16*r(),alpha=strength*ease(.62+strength-r());
      if(y<surface(x)+17||!visible(b,x,y,34)||alpha<.025)continue;
      c.save();c.globalAlpha=alpha*.79;c.translate(x,y);c.rotate(a);
      c.scale(radius,(1.02-strength*.63)*(2.1+radius*.12));
      face(c,'#200f0c9d',-1.1,.3,-.52,-.65,.21,-.57,1.17,-.17,.77,.53,-.29,1.01);
      face(c,'#6b3f28a8',-1.11,.16,-.51,-.82,.21,-.72,1.11,-.19,.44,.17,-.28,.6);
      face(c,'#c58a5766',-1.04,.04,-.52,-.79,.21,-.71,.56,-.48,-.41,-.5);
      face(c,'#21110db5',-.48,1.51,-.13,1.14,.54,.73,.01,1.38);
      c.restore();
    }
  }
}

// Rounded humus grains and broken fibres below organic litter. Rendered only
// with confirmed decomposition. Textile and unknown decay have no contribution.
function decomposedLitter(c:Pen,s:KqEcosystemScene,b:Bounds){
  const level=max(s.mulch&&s.mulch!=='jute'&&valid(s.decay)?s.decay:0,
    s.topdress&&s.topdress.code!=='jute'&&valid(s.topdress.decay)?s.topdress.decay:0);
  if(!level||b.y>180)return;
  const r=rng(s.seed+135526);
  for(let i=0;i<245;i++){
    const x=r()*1000,y=surface(x)+4+r()**1.7*32;
    const depth=unit((y-surface(x)-4)/32),growth=ease((level-depth*.48-r()*.34)/.32);
    if(!growth||!visible(b,x,y,12))continue;
    const q=rng(s.seed+5313+i*817);
    c.save();c.translate(x,y);c.rotate(q()*.86-.43);c.globalAlpha=.79*growth;
    const z=.85+2.35*q();c.scale(z,z);
    bead(c,0,.3,2.4,1.08,'#150c0b46');
    for(let j=0;j<6;j++){
      const u=q()*3.8-1.9,v=q()*1.14-.59,size=.26+q()*.66,stretch=.34+q()*.3;
      bead(c,u+.17,v+.27,size*1.1,size*1.18,'#3b1e1354');
      bead(c,u,v,size,size*.77,'#21110d');
      bead(c,u-.05,v-.14,size*.88,size*.62,j%2?'#553021':'#3e241a');
      if(b.k*z>3)bead(c,u-.19,v-.29,size*stretch,size*.16,'#96603a',-.28);
    }
    if(i%3===0)line(c,'#b07540c9',.14,-1.33,-.34,-.53,-.75,.65,-.87);
    c.restore();
  }
}

// A short tapering tear with a broken bright lip. It follows the surface
// reading, ends in the top stratum and is painted behind worm galleries.
function opening(c:Pen,p:Pt[],width:number,alpha:number){
  c.save();c.globalAlpha=alpha;
  for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],z=width*(1-(i-1)/p.length)**.89;
    const mx=.56*a.x+.44*b.x+z*.48*sin(i*11.3+a.y*.13),my=.56*a.y+.44*b.y;
    line(c,'#240f0c5a',z*3.1,a.x,a.y,mx,my,b.x,b.y);
    line(c,'#d8a066aa',.13+.25*z,a.x+z,a.y,mx+z*.88,my,b.x+z*.67,b.y);
    face(c,'#703b1fe0',a.x-z*1.31,a.y,mx-z*.69,my,b.x-z*.31,b.y,a.x+.12*z,a.y);
    line(c,'#291512',z*1.33,a.x,a.y,mx,my,b.x,b.y);
    face(c,'#170c09f5',a.x-z*.73,a.y,a.x+z*.54,a.y,mx+.29*z,my,b.x,b.y,mx-.46*z,my);
    line(c,'#190f0c',z*.41,a.x,a.y,mx,my,b.x,b.y);
    if(i%3===1){
      bead(c,a.x-z*1.29,a.y+.15,z*.55,z*.34,'#9b5b32',-.37);
      bead(c,a.x-z*1.38,a.y,z*.29,z*.17,'#d59656',-.47);
    }
  }
  c.restore();
}

function drySurface(c:Pen,s:KqEcosystemScene,b:Bounds){
  const h=s.waterProfile;
  if(!h||h.length!==3||!h.every(n=>Number.isFinite(n)&&n>=0&&n<=100)||h[0]>=45||b.y>251)return;
  const dryness=unit((45-h[0])/27);
  for(let i=0;i<10;i++){
    const r=rng(s.seed+88661+4079*i),x=100*i+19+62*r(),y=surface(x)+.8;
    if(!visible(b,x,y+50,93))continue;
    const t=ease((dryness-.39*r())/.69);
    if(!t)continue;
    const width=(.66+r()*1.38)*(.29+.71*t),p:Pt[]=[{x,y}],bias=(r()-.5)*3.1;
    for(let j=1;j<=12;j++){
      const prev=p[j-1],step=unit(12*Math.sqrt(t)-j+1);
      const dx=bias+(r()-.5)*11,dy=2.2+r()*5.4;
      if(step>0)p.push({x:prev.x+dx*step,y:prev.y+dy*step});
    }
    opening(c,p,width,.93*unit(4*t));
    for(let j=0;j<2;j++){
      const start=3+j*4,side=(j?1:-1)*(i%2?1:-1);
      if(p.length<=start)continue;
      const q=[p[start]];
      for(let k=1;k<=4;k++){
        const prev=q[k-1],step=unit((p.length-start-1)*.52-k+1);
        if(step>0)q.push({x:prev.x+side*(2+3*r())*step,y:prev.y+(r()*7.8-1.9)*step});
      }
      opening(c,q,width*.51,.8*unit(4*t));
    }
  }
}

/** Cache pass between the existing soil tone and the galleries. Pure drawing,
 * no readback, DOM allocation, actor IDs, state changes or new hit targets. */
export function v3Terre(c:CanvasRenderingContext2D,s:KqEcosystemScene,rect:Bounds):void {
  if(rect.y+rect.h<110)return;
  c.save();c.lineCap='round';c.lineJoin='round';c.globalCompositeOperation='source-atop';
  compaction(c,s,rect);
  inclusions(c,s,rect);
  decomposedLitter(c,s,rect);
  drySurface(c,s,rect);
  c.restore();
}

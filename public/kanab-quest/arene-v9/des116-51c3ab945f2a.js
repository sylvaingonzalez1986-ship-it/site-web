// Géométrie locale en 78 unités. Axe Z dirigé vers l'œil, Y vers le bas.
// Les animations utilisent les faces fournies, jamais un tirage de remplacement.
const volume115 = (() => {
  const {sin,cos,abs,min,max,PI,sqrt,atan2,exp,hypot}=Math, tau=2*PI;
  const clamp=x=>max(0,min(1,x)), mix=(a,b,k)=>a+(b-a)*k;
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  const A=30,R=9, rim=1.38;
  const pips=[[],[[0,0]],[[1,-1],[-1,1]],[[1,-1],[0,0],[-1,1]],
    [[-1,-1],[-1,1],[1,-1],[1,1]],[[-1,-1],[-1,1],[0,0],[1,-1],[1,1]],
    [[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]];
  // Une seule chiralité. L'échange de deux faces échange aussi leurs opposées.
  const numbers=[null,[2,3,1],[3,1,2],[1,2,3],[6,2,4],[4,1,5],[5,3,6]];
  const normal=(x,y,z)=>[x,y,z], neg=n=>[-n[0],-n[1],-n[2]];
  const vec=(a,b,v,w)=>[a[0]*v+b[0]*w,a[1]*v+b[1]*w,a[2]*v+b[2]*w];
  function axes(rx,ry,rz) {
    const x=cos(rx),s=sin(rx),y=cos(ry),t=sin(ry),z=cos(rz),w=sin(rz);
    const X=normal(y*z,y*w,-t),Y=normal(t*s*z-x*w,t*s*w+x*z,s*y),Z=normal(t*x*z+s*w,t*x*w-s*z,x*y);
    return [X,Y,Z,neg(X),neg(Y),neg(Z)];
  }
  function extent(axes,i,size) {
    return (A*(abs(axes[0][i])+abs(axes[1][i])+abs(axes[2][i]))+R+rim)*size/78;
  }
  function outline(axes) {
    const corners=[];
    for(const a of [axes[0],axes[3]])for(const b of [axes[1],axes[4]])for(const d of [axes[2],axes[5]]){
      corners.push([A*(a[0]+b[0]+d[0]),A*(a[1]+b[1]+d[1]),A*(a[2]+b[2]+d[2])]);
    }
    const half=points=>{
      const result=[];
      for(const p of points){
        while(result.length>1){
          const q=result[result.length-1],s=result[result.length-2];
          if((q[0]-s[0])*(p[1]-q[1])>(q[1]-s[1])*(p[0]-q[0]))break;
          result.pop();
        }
        result.push(p);
      }
      result.pop();return result;
    };
    corners.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    return [half(corners).concat(half(corners.reverse())),corners];
  }
  function polygon(c,points) {
    c.beginPath();for(const p of points)c.lineTo(p[0],p[1]);c.closePath();
  }
  function oval(c,x,y,rx,ry,col) {
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill();
  }
  function grad(g,...colors){
    for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i]);
    return g;
  }
  function flash(c,x,y,rx,ry,col){
    c.save();c.translate(x,y);c.scale(rx,ry);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');oval(c,0,0,1,1,g);c.restore();
  }
  // Diffusion chaude, renvoi froid de la feutrine et reflet du bord de table.
  function shade(a,b,z,k=0){
    const l=clamp((-.31*a-.45*b+.85*z+.3)/1.07);
    const h=max(0,-.33*a-.49*b+.807*z)**39;
    const e=clamp(1-z)**5, bounce=clamp(b)*e;
    const pal=(x,y,v)=>max(0,min(255,Math.round(mix(x,y,l)+h*v+40*e+k)));
    return 'rgb('+pal(157,255,41)+','+pal(100+27*bounce,244,56)+','+pal(56+50*bounce,214,78)+')';
  }
  function face(c,n,u,v,value){
    if(n[2]<.007)return;
    const z=n[2], qa=-(.41*u[0]+.68*u[1]), qb=-(.41*v[0]+.68*v[1]);
    const norm=hypot(qa,qb)||1, a=qa/norm,b=qb/norm;
    c.save();c.transform(u[0],u[1],v[0],v[1],39*n[0],39*n[1]);
    const tint=k=>shade(n[0],n[1],z,k);
    const ivory=grad(c.createLinearGradient(43*a,43*b,-43*a,-43*b),tint(9),tint(1),tint(-9));
    c.fillStyle=ivory;c.fillRect(-A-.27,-A-.27,2*A+.54,2*A+.54);
    const high=clamp((-.18*n[0]-.29*n[1]+.94*z-.76)*4.17);
    if(high>.005) {
      // Un large et faible éclat mobile se déplace avec la normale.
      const band=c.createLinearGradient(-34,-21,23,41);
      const q=clamp(.42+.34*(u[2]-v[2]));
      band.addColorStop(max(0,q-.3),'#fffffe00');band.addColorStop(q,'#fffefea2');
      band.addColorStop(min(1,q+.17),'#fffffe00');
      c.save();c.globalAlpha*=high*.33;c.fillStyle=band;c.fillRect(-30,-30,60,60);c.restore();
    }
    const red=value===1, radius=red?9.5:value===6?5.93:value>=4?6.6:7.25;
    for(const pt of pips[value]){
      const x=18.45*pt[0], y=18.45*pt[1], r=radius;
      const bevel=grad(c.createLinearGradient(x+r*a,y+r*b,x-a*r,y-b*r),'#6b432990','#b8915d71','#fffef2ee','#fffef2');
      oval(c,x,y,r+1.4,r+1.4,bevel);
      const g=c.createRadialGradient(x-.47*r*a,y-.47*r*b,.2,x,y,r*1.15);
      grad(g,...(red?['#ff6132','#df321b','#8e140b','#4f0e0a']:['#174042','#082128','#020f16','#010b10']));
      oval(c,x,y,r,r,g);
      if(z>.18){
        // Réflexion au fond de la cavité, du côté opposé à la lumière.
        const ang=atan2(-b,-a);
        c.beginPath();c.arc(x,y,r*.75,ang-.77,ang-.12);c.strokeStyle=red?'#ffbf95ab':'#c6f8ef69';
        c.lineWidth=r*.134;c.stroke();
        oval(c,x-a*r*.42+b*r*.41,y-b*r*.42-a*r*.41,.59,.59,'#fff9e181');
      }
    }
    c.restore();
  }
  function tube(c,u,v,w){
    // Quart de cylindre. On coupe le profil sur l'horizon visible, avant projection.
    if(u[2]<=0&&v[2]<=0)return;
    const length=hypot(w[0],w[1]);if(length<.0005)return;
    const alpha=u[2]<0?atan2(-u[2],v[2]):0;
    const beta=v[2]<0?atan2(u[2],-v[2]):PI/2;
    const path=[],color=[];
    const x=A*(u[0]+v[0]),y=A*(u[1]+v[1]);
    const ex=-w[1]/length,ey=w[0]/length;
    const m=7;
    for(let i=0;i<=m;i++){
      const a=mix(alpha,beta,i/m),n=vec(u,v,cos(a),sin(a));
      const X=x+R*n[0],Y=y+R*n[1];
      path.push([X,Y]);color.push([X*ex+Y*ey,shade(...n)]);
    }
    const start=color[0][0],stop=color[m][0],d=stop-start;
    if(abs(d)<.001)return;
    const g=c.createLinearGradient(ex*start,ey*start,ex*stop,ey*stop);
    for(const [z,k] of color)g.addColorStop(clamp((z-start)/d),k);
    const dx=(A+.07)*w[0],dy=(A+.07)*w[1];
    c.beginPath();
    for(const p of path)c.lineTo(p[0]+dx,p[1]+dy);
    for(let i=m;i>=0;i--)c.lineTo(path[i][0]-dx,path[i][1]-dy);
    c.closePath();c.fillStyle=g;c.fill();
  }
  function draw(c,n,x,y,size,ax) {
    if(!(size>0))return;
    c.save();c.translate(x,y);c.scale(size/78,size/78);c.lineJoin='round';c.lineCap='round';
    const [hull,vertices]=outline(ax);
    polygon(c,hull);c.lineWidth=2*(R+rim);c.strokeStyle='#191e1c';c.stroke();c.fillStyle='#efe0b3';c.fill();
    c.strokeStyle=grad(c.createLinearGradient(-26,-43,26,43),'#fffdf3','#f3d9a1','#b6824c');c.lineWidth=2*R;c.stroke();
    // Coins sphériques de rayon constant. Les quarts de cylindre et les faces
    // recouvrent leurs zones intérieures, comme sur une coque moulée.
    for(const p of vertices){
      const [x,y,z]=p;if(z<-.001)continue;
      const g=c.createRadialGradient(x-4.3,y-6.1,.07,x,y,R);
      g.addColorStop(0,'#ffffff');g.addColorStop(.37,'#fff9e6');g.addColorStop(.57,'#fff0ce');
      g.addColorStop(.765,'#e1bd89');g.addColorStop(.95,'#b48655');g.addColorStop(1,'#be9c68');
      oval(c,x,y,R,R,g);
    }
    for(let k=0;k<3;k++){
      const u=(k+1)%3,v=(k+2)%3;
      for(const i of [u,u+3])for(const j of [v,v+3])tube(c,ax[i],ax[j],ax[k]);
    }
    const [X,Y,Z,M,N,P]=ax, [i,j,k]=numbers[n]||numbers[1];
    face(c,X,P,Y,i);face(c,M,Z,Y,7-i);face(c,Y,X,P,j);
    face(c,N,X,Z,7-j);face(c,Z,X,Y,k);face(c,P,M,Y,7-k);
    c.restore();
  }
  // La trajectoire et les couleurs ne dépendent que du temps fourni et de la graine.
  const finalX=[69,177,285],finalRy=[-.15,-.035,.15],finalRz=[-.055,.035,-.035];
  const hash=(s,i)=>{const a=sin((i+1)*81.374+12.17*s)*43813.816;return a-Math.floor(a)};
  const bound=(q,a,b)=>min(b,max(a,q));
  function setup(seed){
    const rnd=k=>hash(seed,k),rev=rnd(1)>.5;
    const tc=1.068+.069*rnd(2),td=tc+.286+.057*rnd(3);
    const dice=[];
    for(let i=0;i<3;i++){
      const n=rev?2-i:i;
      const start=[-.075,.026,.13][i]+rnd(16+i)*.035;
      const rail=[.505,.65,.794][i]+.048*rnd(20+i);
      const side=i===0?.332+.052*rnd(9):i===1?0:.761+.037*rnd(10);
      const hit2=td+.153+.037*rnd(11);
      const fly=rail-start,rest=2.27+.064*i+.045*rnd(12+i);
      const roll=(rnd(5+i)>.5?1:-1)*(.58+rnd(26+i)*.53);
      const spin=1.19+.58*rnd(30+i);
      const winding=(rnd(42+i)>.5?1:-1)*(.57+.43*rnd(33+i));
      const hops=[];
      let s=start;
      for(let j=0;j<5;j++){
        const d=fly*[1,.558,.298,.155,.077][j];
        hops.push({start:s,end:s+d,d,h:d*d*208});s+=d;
      }
      dice.push({seed,rev,i,n,start,rail,side,fly,hit2,rest,roll,spin,winding,hops,tc,td});
    }
    const railGap=3.25;
    for(const d of dice){
      const onRail=kinematics(d,d.rail),onSide=kinematics(d,d.side);
      d.y0=onRail.bh+railGap;
      d.x0=d.i?354-onSide.bw-railGap:onSide.bw+railGap;
      d.x1=354-kinematics(d,d.hit2).bw-railGap;
    }
    // Point du premier et du second choc déterminé par les volumes projetés.
    const delta=(i,t)=>clearance(kinematics(dice[i],t),kinematics(dice[i+1],t));
    const a=delta(0,tc),b=delta(1,td);
    const first=bound(174+.43*(a-89)+rnd(51)*5,168,185);
    const second=bound(290-b,first+12,211);
    const last=second+b;
    for(const d of dice)Object.assign(d,{first,second,last,a,b});
    dice[0].xLaunch=88+25*rnd(55);dice[1].xLaunch=184+7*rnd(54);dice[2].xLaunch=277+9*rnd(53);
    return dice;
  }
  function kinematics(d,time){
    const {rev,n,i,start,rail,roll,spin,winding,tc,td,side,hit2,rest}=d;
    const t=min(rest,time);
    let z=0;
    for(const h of d.hops){
      const u=(t-h.start)/h.d;
      if(u>0&&u<1)z=h.h*4*u*(1-u);
    }
    const fly=clamp((rail-t)/(rail-start)), run=clamp((rest-t)/(rest-rail));
    const fade=ease((rest-t)/.47);
    // Chaque rebond amortit la rotation et pousse le dé sur une autre arête.
    let rock=0;
    for(const h of d.hops){
      const u=t-h.end;
      if(u>=0)rock+=.22*(h.d/.65)*sin(24*u)*exp(-9*u);
    }
    const kick=(s,k)=>t<s?0:k*sin((t-s)*16)*exp(-6*(t-s));
    const bump=i===0?kick(tc,-.27)+kick(side,.31):i===1?kick(tc,.27)+kick(td,-.22):
      kick(td,.29)+kick(side,-.19)+kick(hit2,-.18);
    const rot=(fly*spin+run*run*.61)*tau;
    const angle=(fly*.63+run*run*.38)*tau*winding;
    const yaw=(fly*.12+run*run*.22)*tau*roll;
    // Dernier basculement sur une arête, puis balancement amorti au repos.
    const dt=t-rest+.41;
    const settle=dt>0?-.132*sin(27*dt)*exp(-6*dt)*ease((rest-t)/.11):0;
    const rx=.16+rot+rock*fade+settle;
    const ry=finalRy[n]+(angle+bump*fade+.64*roll*settle)*(rev?-1:1);
    const rz=finalRz[n]+(yaw+(.56*rock-.71*bump)*fade-.27*settle)*(rev?-1:1);
    const size=78*(.864+.136*ease((t-1.10)/1.11))+.078*z;
    const ax=axes(rx,ry,rz);
    const bw=extent(ax,0,size),bh=extent(ax,1,size);
    const startY=d.y0||57;
    const r=clamp((t-rail)/(1.31+i*.053));
    const ground=t<rail?mix(startY,330,fly):mix(startY,143,1-(1-r)**2.12);
    const y=max(ground-(t<rail?.47:.79)*z-abs(settle)*9,bh+2.6);
    return {ax,bw,bh,size,z,y,ground,n,i,t};
  }
  // Somme des rayons d'appui, sur les normales des arêtes des deux coques.
  function clearance(a,b){
    const deltaY=b.y-a.y;
    let gap=a.bw+b.bw;
    for(const body of [a,b])for(const axis of body.ax.slice(0,3)){
      const n=hypot(axis[1],axis[0]);if(n<1e-5)continue;
      let nx=axis[1]/n,ny=-axis[0]/n;
      if(nx<0){nx=-nx;ny=-ny}
      if(nx<.001)continue;
      const rad=d=>{
        let total=0;
        for(let j=0;j<3;j++)total+=abs(d.ax[j][0]*nx+d.ax[j][1]*ny);
        return (total*A+R+rim)*d.size/78;
      };
      gap=min(gap,(rad(a)+rad(b)-deltaY*ny)/nx);
    }
    return max(0,gap);
  }
  function position(d,t){
    const {i,start,side,x0,x1,tc,td,hit2,rest,a,first,second,last,xLaunch}=d;
    const glide=(u,v,x,y,f)=>{
      const r=clamp((t-u)/(v-u));
      return mix(x,y,1-(1-r)**f);
    };
    if(i===0){
      if(t<side)return glide(start,side,xLaunch,x0,1.04);
      if(t<tc)return glide(side,tc,x0,first-a,1.1);
      return glide(tc,rest,first-a,69,2.38);
    }
    if(i===1){
      if(t<tc)return glide(start,tc,xLaunch,first,1);
      if(t<td)return glide(tc,td,first,second,1.15);
      return glide(td,rest,second,177,2.18);
    }
    if(t<side)return glide(start,side,xLaunch,x0,1);
    if(t<td)return glide(side,td,x0,last,1.12);
    if(t<hit2)return glide(td,hit2,last,x1,1.07);
    return glide(hit2,rest,x1,285,2.22);
  }
  function poses(dice,t){
    const q=dice.map(d=>{
      const a=kinematics(d,t);a.x=position(d,t);
      if(d.rev)a.x=354-a.x;
      // Conserver l'abscisse finale exacte, même après inversion du sens.
      if(t>=d.rest){a.x=finalX[d.n];a.y=143;a.ground=143}
      return a;
    });
    if(dice[0].rev)q.reverse();
    const gaps=[clearance(q[0],q[1]),clearance(q[1],q[2])];
    // Projection sur les positions admissibles. Les trois intervalles sont
    // résolus ensemble, y compris quand le dé extérieur bute contre une bande.
    const [a,b,c]=q,l=a.bw+2.65,r=351.35-c.bw,[g,h]=gaps;
    a.x=max(a.x,l);c.x=min(c.x,r);
    const lo=l+g,hi=r-h;
    if(lo>hi){
      a.x=l;c.x=r;b.x=(lo+hi)/2;
    }else{
      const low=a.x+g,high=c.x-h;
      const center=low>high?(b.x+low+high)/3:b.x<low?(low+b.x)/2:b.x>high?(high+b.x)/2:b.x;
      b.x=bound(center,lo,hi);
      a.x=min(a.x,b.x-g);
      c.x=max(c.x,b.x+h);
    }
    return q;
  }
  function shadow(c,q){
    const {x,y,z,ground,size,ax}=q,k=clamp(z/79);
    const gx=x+5+z*.138,gy=max(ground,y)+8+z*.085;
    c.save();c.globalAlpha*=(1-k*.63);
    flash(c,gx+2,gy+4,.96*size,.82*size,'#000f19ae');
    c.save();c.translate(gx,gy);c.scale(size/78,size/78);
    const hull=outline(ax)[0];polygon(c,hull);
    c.lineJoin='round';
    c.fillStyle='#00111032';c.fill();
    for(let j=8;j>=0;j--){
      c.lineWidth=2*(R+j*(1.07+1.5*k));c.strokeStyle='#01191310';c.stroke();
    }
    c.restore();
    c.globalAlpha*=(1-k)**4;
    flash(c,x+2,y+q.bh-1,q.bw+7,9,'#00160fb9');c.restore();
  }
  function streak(c,a,b){
    const d=hypot(a.x-b.x,a.y-b.y);
    if(d<9)return;
    const f=clamp((d-9)/33);
    c.save();c.translate(a.x,a.y);c.rotate(atan2(b.y-a.y,b.x-a.x));
    c.globalAlpha*=f;
    for(const j of [-1,1]){
      const x=a.size*.46, y=j*(a.size*.275);
      const g=grad(c.createLinearGradient(0,0,x+d*1.05,0),'#fff4bf72','#ffd9915a','#ffde9800');
      c.beginPath();c.moveTo(1,y-4);c.lineTo(x+d*1.03,y);c.lineTo(1,y+4);c.fillStyle=g;c.fill();
      c.beginPath();c.moveTo(x*.7,y*1.32);c.lineTo(x+d*.91,y*1.33);c.strokeStyle=g;c.lineWidth=1.4;c.stroke();
    }
    c.restore();
  }
  function flecks(c,event,t){
    const {time,x,y,theta,id,force}=event;
    const elapsed=t-time;
    if(elapsed<0||elapsed>.39)return;
    for(let j=0;j<11*force;j++){
      const life=.22+.16*hash(id,j),u=elapsed/life;
      if(u>=1)continue;
      const a=theta+(hash(id,61+j)-.5)*2.8;
      const r=(1-(1-u)**2)*force*(17+hash(id,30+j)*37);
      const xx=x+r*cos(a),yy=y+r*sin(a)+7*u*u;
      c.save();c.globalAlpha*=.79*(1-u*u)*force;
      c.translate(xx,yy);c.rotate(a+u*2);
      c.fillStyle=['#ffe9b8','#d3ffdd','#ffbd5b'][j%3];
      c.beginPath();c.ellipse(0,0,(1-u)*3.9,.95,0,0,tau);c.fill();c.restore();
    }
  }
  function prepare(seed){
    const dice=setup(seed),events=[];
    const choose=(d,t)=>poses(dice,t)[d.n];
    for(const d of dice){
      const a=choose(d,d.rail);
      events.push({time:d.rail,x:a.x,y:5,theta:PI/2,id:seed+d.n,force:1});
      for(const time of d.i===0?[d.side]:d.i===2?[d.side,d.hit2]:[]){
        const b=choose(d,time),left=b.x<177;
        events.push({time,x:left?5:349,y:b.y,theta:left?0:PI,id:seed+12+d.n,force:.65});
      }
    }
    for(const [i,time] of [[0,dice[0].tc],[1,dice[0].td]]){
      const a=choose(dice[i],time),b=choose(dice[i+1],time);
      for(const dir of [-1,1])events.push({
        time,x:(a.x+b.x)*.5,y:(a.y+b.y)*.5+dir*13,theta:dir*PI/2,id:seed+60+i*7+dir,force:.91
      });
    }
    return {dice,events};
  }
  let previous=null;
  function play(c,t,faces,opts) {
    t=bound(t,0,3.25);
    const seed=Number(opts.seed)||0;
    if(!previous||previous.seed!==seed)previous={...prepare(seed),seed};
    const {dice,events}=previous;
    const items=poses(dice,t),old=t<1.38?poses(dice,max(0,t-.078)):null;
    c.save();c.beginPath();c.rect(0,0,354,276);c.clip();
    for(const q of items)shadow(c,q);
    if(old)for(const q of items)streak(c,q,old[q.n]);
    for(const q of items)draw(c,faces[q.n],q.x,q.y,q.size,q.ax);
    for(const e of events)flecks(c,e,t);
    c.restore();
  }
  return {play,draw,axes};
})();
// Angles en radians, ordre des rotations X puis Y puis Z. Aucun fond ni ombre portée.
// Pose finale du dé i : de(c,faces[i],69+108*i,143,78,.16,
//   [-.15,-.035,.15][i],[-.055,.035,-.035][i]).
export function de(c,valeur,x,y,taille,rx=0,ry=0,rz=0){
  volume115.draw(c,valeur,x,y,taille,volume115.axes(rx,ry,rz));
}
// Temps en secondes. Zone transparente de 354 × 276, ombres de contact incluses.
export function lancer(c,t,faces,opts={}){
  volume115.play(c,t,faces,opts);
}

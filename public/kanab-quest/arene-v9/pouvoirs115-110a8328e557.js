// Les démonstrations n'effectuent aucun lancer. Le jeu reste la source des valeurs.
// Dessin local en 354 x 174. La pose ne dépend que de l'horloge de l'animation.
export function pouvoir(c, skill, t, opts={}) {
  const {sin, cos, PI, abs, max, min, sqrt, exp}=Math, tau=2*PI;
  const seed=Number(opts.seed)||0;
  t=min(3.6,max(0,t));
  const unit=x=>min(1,max(0,x)), lerp=(a,b,k)=>a+(b-a)*k;
  const ease=x=>(x=unit(x),x*x*(3-2*x));
  const phase=(start,dur)=>unit((t-start)/dur);
  const rise=x=>1-(1-unit(x))**3;
  const pop=x=>1+(unit(x)-1)**2*(3.28*unit(x)-1);
  const frac=x=>x-Math.floor(x), hash=i=>frac(43758.545*sin(i*77.39+seed*3.48));
  const dark='#041e25', honey='#ffc148', gold='#ffe595', ice='#eeffdd', jade='#47f8c5';
  const accent=[jade,'#70e1ff',honey,'#ffb040',jade,'#afd0ff',jade,honey][skill];
  const save=(x=0,y=0,a=0,w=1,h=w)=>{c.save();c.translate(x,y);c.rotate(a);c.scale(w,h)};
  const done=()=>c.restore();
  function paint(fill,edge,n=1) {
    if(fill){c.fillStyle=fill;c.fill()}
    if(edge){c.strokeStyle=edge;c.lineWidth=n;c.stroke()}
  }
  function line(points,stroke,w=1.5,fill=null) {
    c.beginPath();for(let i=0;i<points.length;i+=2)c[i?'lineTo':'moveTo'](points[i],points[i+1]);
    if(fill)c.closePath();paint(fill,stroke,w);
  }
  function oval(x,y,r,h,fill,edge,n=1){
    c.beginPath();c.ellipse(x,y,r,h,0,0,tau);paint(fill,edge,n);
  }
  function box(x,y,w,h,r,fill,edge,n=1){
    c.beginPath();c.roundRect(x,y,w,h,r);paint(fill,edge,n);
  }
  function grad(x,y,a,b,...colors){
    const g=c.createLinearGradient(x,y,a,b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  }
  function glow(x,y,r,h,color,amt=1) {
    if(amt<=.001||r<.2||h<.2)return;
    save(x,y,0,r,h);c.globalAlpha*=unit(amt);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,color+'00');
    oval(0,0,1,1,g);done();
  }
  function label(x,y,str,size,col=ice) {
    c.font='900 '+size+'px Baloo,system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.lineWidth=4;c.strokeStyle=dark;c.fillStyle=col;c.strokeText(str,x,y);c.fillText(str,x,y);
  }
  function star(x,y,r,color=ice,a=0){
    save(x,y,a);line([-r,0,-r*.23,-r*.2,0,-r*1.35,r*.23,-r*.2,r,0,r*.23,r*.2,0,r*1.35,-r*.23,r*.2],null,0,color);done();
  }
  function burst(x,y,start,rad,col,count=28) {
    for(let i=0;i<count;i++){
      const u=unit((t-start-.09*hash(i+1))/(.55+.6*hash(i+14)));
      if(!u||u===1)continue;
      const a=i*2.39996+seed*.28, d=(.25+rise(u)*.85)*rad*(.67+.34*hash(i+9));
      const xx=x+d*cos(a),yy=y+d*.77*sin(a)+u*u*15;
      const color=[col,ice,gold][i%3];
      save(xx,yy,a);c.globalAlpha*=1-ease((u-.35)/.65);
      if(i%4===0)star(0,0,(1-u)*7,color,PI/4+u*5);
      else line([0,0,2+(1-u)**3*15,0],color,1.3+2*(1-u));done();
    }
  }
  function seal(x,y,w,p,col) {
    if(!p)return;
    save(x,y,0,w,w*.215);
    oval(0,0,1.1,1.1,'#00151880');
    c.globalAlpha*=unit(p);
    for(const k of [1,.89]){
      c.beginPath();c.arc(0,0,k,0,tau);paint(null,col,k===1?.022:.011);
    }
    for(let i=0;i<32;i++){
      save(0,0,i*tau/32+t*.32);line([0,.94,0,i%4?.98:1.13],col,i%4?.012:.03);done()
    }
    done();
  }
  // Faces opposées de somme sept. Projection orthographique des axes locaux,
  // silhouette biseautée et ombre des creux dans le repère de chaque face.
  const pip=[[],[[0,0]],[[1,-1],[-1,1]],[[1,-1],[0,0],[-1,1]],
    [[-1,-1],[-1,1],[1,-1],[1,1]],[[-1,-1],[-1,1],[0,0],[1,-1],[1,1]],
    [[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]];
  function die(x,y,n,m,turn,pitch,roll,ang,size,squash=1,opacity=1){
    save(x,y,ang,size/60/squash,size/60*squash);c.globalAlpha*=unit(opacity);
    const rot=a=>[cos(a)*cos(roll)-sin(a)*sin(pitch)*sin(roll),cos(a)*sin(roll)+sin(a)*sin(pitch)*cos(roll),-sin(a)*cos(pitch)];
    const X=rot(turn),Y=[-cos(pitch)*sin(roll),cos(pitch)*cos(roll),sin(pitch)],Z=rot(turn-PI/2);
    const neg=r=>r.map(z=>-z),A=neg(X),B=neg(Y),D=neg(Z);
    const side=m===n||m===7-n?[1,2,3,4,5,6].find(q=>q!==n&&q!==7-n):m;
    const top=[1,2,3,4,5,6].find(q=>![side,n,7-side,7-n].includes(q));
    const planes=[[X,Y,Z,n],[A,Y,D,7-n],[Z,Y,A,side],[D,Y,X,7-side],[X,Z,B,top],[X,D,Y,7-top]];
    const hull=[];
    for(const u of [X,A])for(const v of [Y,B])for(const w of [Z,D]){
      hull.push([24*(u[0]+v[0]+w[0]),24*(u[1]+v[1]+w[1])]);
    }
    hull.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    function half(arr){
      const out=[];
      for(const p of arr){
        while(out.length>=2){
          const q=out[out.length-1],r=out[out.length-2];
          if((q[0]-r[0])*(p[1]-q[1])>(p[0]-q[0])*(q[1]-r[1]))break;
          out.pop()
        }
        out.push(p);
      }
      out.pop();return out;
    }
    const border=half(hull).concat(half(hull.reverse())).flat();
    line(border,dark,17,dark);line(border,'#c69a55',11,'#ebc07a');
    for(const [u,v,w,number] of planes){
      if(w[2]<.01)continue;
      c.save();c.transform(u[0],u[1],v[0],v[1],30*w[0],30*w[1]);
      const lum=.5*w[2]-.56*w[1]-.18*w[0];
      const color=lum>.26?['#ffffff','#fff6da','#ffecbc']:lum>0?['#ffe9b9','#edc68b','#d19956']:['#eec78d','#d5a467','#bd8142'];
      box(-30,-30,60,60,6,grad(-18,-31,17,28,...color),'#b88e56',1);
      box(-28.5,-28.5,57,57,5,null,'#ffffffaa',1.8);
      box(-27,-27,54,54,4,null,'#b67d362e',.9);
      const r=number===1?7.4:number<5?5.4:4.7;
      for(const p of pip[number]){
        const a=p[0]*15,b=p[1]*15;
        oval(a,b+.95,r+.6,r+.6,'#ffffe8');
        oval(a,b,r,r,number===1?'#862614':'#031822');
        oval(a,b+1.1,r-.8,r-1.1,number===1?'#e85026':'#10484a');
        oval(a-r*.3,b+r*.48,r*.36,r*.14,'#ffffff68');
      }
      done();
    }
    done();
  }
  function chevron(x,y,s,col) {
    save(x,y,0,s);
    line([-14,-4,1,-4,-1,-11,15,0,-1,11,1,4,-14,4],dark,4,col);
    line([-13,-4,1,-4,-1,-10,14,0],ice,1.3);done();
  }
  function clock(x,y,k){
    save(x,y,0,k);
    oval(0,0,17,17,dark,gold,2.4);
    for(let j=0;j<12;j++){save(0,0,j*tau/12);line([0,-14,0,-12],ice,1.2);done()}
    save(0,0,tau*ease(phase(.7,1.06)));line([0,0,0,-10],ice,2);done();
    save(0,0,1.5+PI/6*ease(phase(.7,1.06)));line([0,0,0,-8],gold,3);done();
    oval(0,0,2,2,honey);done();
  }
  function throws(){
    const a=opts.from||[0,1,1,2,6,6][skill],b=opts.to||[0,5,6,6,4,4][skill];
    const left=87,right=267, floor=93;
    const start=.72,end=1.69, p=phase(start,end-start), h=ease(p);
    const pre=ease(phase(.31,.41)),land=max(0,t-end),bounce=max(0,1-abs(land/.168-1));
    const x=left-8*pre*(1-h)+(right-left)*h;
    const hop=4*p*(1-p);
    const ht=[0,34*hop,22*hop,26*hop,16*hop,17*hop*cos(p*PI*2)][skill];
    const y=floor+5*pre*(1-p)**6-ht-10*bounce*(2-bounce);
    const push=sin(PI*phase(.29,.50));
    const shake=sin(land*31)*exp(-land*8);
    const cast=(xx,yy,s,opacity=1)=>{
      glow(xx,yy+40,s,7,dark,opacity);
      glow(xx,yy+42,s*.82,3,'#020e13',opacity);
    };
    seal(left,135,58,.68,accent);seal(right,135,58,.25+.75*ease(phase(start,.7)),accent);
    cast(left,floor,59);glow(left,floor,85,80,accent,.19);
    glow(right,floor,85,80,accent,.12+.25*h+.5*exp(-abs(t-end)*6));
    if(p===0) {
      for(let j=0;j<10;j++){
        const d=phase(.06+.027*j,.4);
        const angle=j*tau/10+t,r=85-54*d;
        if(d>0&&d<1)star(left+r*cos(angle),floor+r*.82*sin(angle),4*sin(PI*d),accent);
      }
    }
    if(p>0){
      const k=ease(p*4);
      const scale=skill>=4?1:.86;
      die(left,floor,a,b,-.23,-.19,0,-.045,65*scale,1,k*(skill>=4?1:.83));
      // À chaque signature son empreinte : vrille, demi-tour, charge, double et réserve.
      if(skill===1||skill===3){
        for(let i=0;i<3;i++){
          c.save();c.globalAlpha*=sin(PI*p)*.8;
          c.beginPath();
          for(let j=0;j<=25;j++){
            const v=p*j/25;
            const yy=floor-124*v*(1-v)+i*12+sin(v*tau*2+i*2.2)*8;
            c.lineTo(left+(right-left)*ease(v),yy);
          }
          paint(null,[accent,gold,ice][i],[4.5,1.8,1.5][i]);done();
        }
      }
      if(skill===1){
        // Trois éclats successifs au-dessus de la flèche.
        save(177,89);c.globalAlpha*=ease((p-.58)/.24);
        for(let i=0;i<3;i++){
          const v=unit((t-1.42-.10*i)/.24);
          const yy=-18-12*sin(v*PI);
          oval(13*(i-1),yy,3.8,3.8,ice,dark,1.5);
        }
        done();
      }
      if(skill===2){
        for(let i=0;i<2;i++){
          save(177,88,i*PI-.32+.32*ease(p));c.globalAlpha*=ease((p-.08)/.55);
          const a=PI*lerp(1,1.94,rise(p));
          c.beginPath();c.ellipse(0,0,35,35,0,PI,a);paint(null,dark,7);paint(null,honey,4.4);
          save(35*cos(a),35*sin(a),a+PI/2);line([-5,-8,8,0,-5,8],dark,1.5,gold);done();
          done();
        }
      }
      if(skill===4||skill===5){
        for(let i=0;i<=26;i++){
          const f=i/26, z=unit((p-f*.39)/.56);
          if(!z)continue;
          const xx=left+180*f;
          const yy=sin(f*tau*1.6+6*p)*19;
          for(const d of [-1,1]){
            const py=87+d*yy;
            const fade=sin(z*PI);
            glow(xx,py,12,12,accent,fade*.56);
            oval(xx,py,2.4*fade,2.4*fade,d===1?ice:accent);
          }
        }
      }
      if(p>.54){
        const width=pop((p-.54)*3);
        if(skill===5){clock(177,88,width);chevron(177,121,width*.69,accent)}
        else if(skill===4){
          save(177,89,0,width);oval(0,0,18,18,dark,accent,2);line([0,-8,0,8],ice,4);line([-8,0,8,0],ice,4);done();
        }else if(skill!==2){
          chevron(177,skill===3?104:skill===1?98:91,width*(1+sin(land*6)*.035),accent);
          if(skill===3)label(177,76,'+4',29,gold);
        }
      }
    }
    if(skill===3)for(let j=0;j<4;j++){
      const z=phase(.27+j*.11,.67);
      if(z===0||z===1)continue;
      const k=ease(z),xx=lerp(151+27*j,x,k), yy=lerp(45,y,k)-23*sin(z*PI);
      glow(xx,yy,17,17,honey,.7);star(xx,yy,9*sin(PI*z),ice,z*PI);
    }
    burst(right,95,end-.018,84,accent);
    const ang=b===a?0:b===7-a?PI:PI/2;
    const spin=ang+(skill===1?2:skill===2||skill===4?0:1)*tau;
    const w=skill===2?ease(p):ease(p*.99+.01*rise(p));
    const spinY=-.23+.46*h+spin*w-.22*push+.11*shake;
    const spinX=-.19-(skill===1?tau:0)*w+(skill===4?.12:.48)*sin(p*tau)+.06*shake;
    const sc=65-7*hop+6*h;
    cast(x,floor,56-13*hop,.78-hop*.63);
    if(skill===3&&p<1){
      save(x,y,p*tau);
      for(let i=0;i<4;i++){
        save(0,0,i*PI/2);
        c.beginPath();c.arc(0,0,50,-.62,.45);
        c.globalAlpha*=sin(p*PI);
        paint(null,honey,3.3);star(48,0,7,ice);done();
      }
      done();
    }
    die(x,y,a,b,spinY,spinX,.31*hop,-.045+.09*h+.12*push+.09*shake,sc,1-.10*push-.10*shake);
    if(skill===1&&p>0&&p<1){
      save(x,y,-.44);
      c.globalAlpha*=sin(PI*p);
      for(let i=0;i<2;i++){
        c.beginPath();c.ellipse(0,0,47-i*5,13+i*5,0,.08,PI);paint(null,i?ice:accent,i?1.5:3.3);
      }
      done();
    }
    if(p===1){
      star(right+28,59,5+2*sin(land*6),ice,.4+land*.25);
      star(right-36,111,3+1.8*cos(land*5),gold,.12+land*.25);
    }
  }
  function leaf(x,y,s,color,border=dark){
    save(x,y,-.55,s);
    c.beginPath();c.moveTo(0,13);c.bezierCurveTo(-17,5,-12,-12,1,-19);
    c.bezierCurveTo(6,-13,15,3,0,13);paint(color,border,1.7);
    line([0,17,0,-10],border,1.7);line([-5,-3,0,2,5,-4],border,1.4);done();
  }
  function sack(x,y,w){
    save(x,y,-.06*w,1+w*.05,1-w*.06);
    line([-16,-25,-23,-42,-10,-39,-5,-45,5,-41,18,-44,12,-26],dark,3,grad(-13,0,13,0,'#a05124','#ffe2a2','#dc9040'));
    c.beginPath();c.moveTo(-14,-29);c.bezierCurveTo(-54,15,-42,38,-8,39);
    c.bezierCurveTo(25,41,48,35,33,1);c.quadraticCurveTo(27,-13,14,-30);c.closePath();
    paint(grad(-7,-28,13,42,'#ffe391','#e8a64a','#9d4c22','#632b15'),dark,3);
    c.beginPath();c.moveTo(-10,-24);c.quadraticCurveTo(-54,27,-11,32);
    paint(null,'#fff4bf',2);
    for(let i=0;i<8;i++){
      const n=-16+i*4.4;
      line([n-1,-31,n+1,-25],dark,6);
      line([n-1,-31,n+1,-25],i%2?gold:honey,3.8);
    }
    oval(0,7,23,23,'#094035',dark,2);oval(0,7,20.5,20.5,null,gold,1.5);
    leaf(0,7,.82,gold,'#233620');done();
  }
  function hook(x,y,a){
    save(x,y,a);
    for(const [w,col] of [[11,dark],[6,'#946243'],[1.4,gold]])
      line([0,-145,0,-20],col,w);
    for(let i=0;i<11;i++)line([-3,-20-i*8,3,-23-i*8],gold,1.4);
    for(const [w,col] of [[15,dark],[10,grad(-10,-7,14,12,'#8baabc','#e6fbff','#6b8497')],[2.5,'white']]){
      c.beginPath();c.moveTo(0,-14);c.bezierCurveTo(-1,-6,-16,-7,-13,7);c.bezierCurveTo(-9,23,13,20,13,5);
      paint(null,col,w);
    }
    line([8,6,14,-7,19,7],dark,1.7,'#ccf6ff');
    box(-9,-25,18,14,4,honey,dark,2.4);line([-6,-21,6,-21],ice,1.8);
    done();
  }
  function shield(x,y,s,tilt,flash){
    save(x,y,tilt,s);
    function contour(k,col,edge,n) {
      save(0,0,0,k);
      c.beginPath();c.moveTo(0,-54);c.quadraticCurveTo(16,-43,46,-39);
      c.bezierCurveTo(47,10,39,34,0,54);
      c.bezierCurveTo(-39,34,-47,10,-46,-39);
      c.quadraticCurveTo(-16,-43,0,-54);c.closePath();paint(col,edge,n);
      done();
    }
    contour(1,grad(-32,-26,34,40,'#fffbd9','#ffd76b','#b86819','#ffe897','#bd6e24'),dark,4.2);
    contour(.95,null,'#fff4c2',1.8);
    contour(.83,grad(-15,-46,18,46,'#91ffdc','#1bbd96','#016769','#01384f'),dark,3);
    contour(.77,null,'#9bffed',1.2);
    line([0,-42,0,42,-25,16,-34,-22],null,0,'#ddffff24');
    line([0,-42,0,42,18,19,32,-23],null,0,'#0008202f');
    for(let i=0;i<6;i++) {
      const px=[0,-41,41,-29,29,0][i],py=[-47,-35,-35,21,21,46][i];
      oval(px,py,2.7,2.7,'#b16c29');oval(px-.4,py-.8,1.9,1.9,'#fffddd');
    }
    const tick=[-19,-4,-5,10,20,-16];
    line(tick,dark,13);line(tick,'#e7ffbd',8);line([-18,-7,-5,7,19,-18],'white',2.5);
    if(flash>0){c.globalAlpha*=flash;contour(.99,'#fffec7',ice,2)}
    done();
  }
  function defend(){
    const at=1.27,p=ease(phase(.17,.61)),u=phase(.72,.55),v=phase(at,.57);
    const age=max(0,t-at),sh=sin(age*31)*exp(-age*8);
    const attack=rise(phase(at,.72)),k=pop(phase(.69,.46));
    const dx=(p-u*u)*22-(1-p)*4;
    glow(181,88,157,92,jade,.09+.4*p);
    seal(164,140,100,.37+.42*p,jade);
    glow(125,139,62,11,dark);
    sack(123+5*sh,98+3*sh,sh);
    if(p>0){
      const dome=pop(phase(.36,.6));
      save(153,89,0,dome,dome);
      for(let j=0;j<2;j++){
        c.beginPath();c.ellipse(0,0,102+j*6,67+j*5,-.05,-PI+.28,.08);
        paint(null,j?'#8cffdd66':'#8cffddbd',j?1.2:1.9);
      }
      done();
    }
    const x=230+(1-u*u)*72+rise(v)*135, y=27+49*u*u-119*v+21*dx/20;
    hook(x,y,-.39*p-.28*u*u+1.75*rise(v));
    if(k>0){
      glow(197,89,85,80,ice,.15+.9*exp(-abs(t-at)*10));
      shield(193-9*sh,89+3*sh,k*(1-sh*.10),.07-.25*sh-.23*(1-p),.87*exp(-abs(t-at)*14));
    }
    burst(233,73,at,100,honey,39);
    const win=pop(phase(at+.19,.46));
    if(win>0){
      save(278,84+17*(1-win)+sin(age*5)*1.5,-.08,win);
      glow(0,0,41,38,honey,.7);oval(0,0,29,29,dark,honey,2.8);
      oval(0,0,24,24,'#0c5148',gold,1.4);label(0,3,'+3',29,gold);star(20,-19,7,ice,t*.5);
      done();
      star(160,54,4+sin(t*6)*2,ice,t*.45);
    }
  }
  function card(x,y,angle,k,alt,shine){
    save(x,y,angle,k,1);
    const hilite=alt?honey:jade;
    box(-40,-55,80,114,9,'#7f421d',dark,4);
    box(-40,-58,80,114,9,grad(-37,-31,30,51,'#fff3b9','#d68b2a','#ffda7c','#885228'),dark,2.3);
    box(-36.5,-54.5,73,107,7,'#113938',ice,1.1);
    box(-32.8,-51,65.6,100,5,grad(0,-48,0,51,alt?'#a6491d':'#006e63',alt?'#662515':'#06423c','#011a26'),gold,1.2);
    save(0,-1);
    box(-32,-49,64,98,5,null);c.clip();
    for(let i=0;i<18;i++){
      save(0,0,i*tau/18);
      line([-1,0,-4,-61,4,-61,1,0],null,0,alt?'#ffcd5319':'#c3fff726');done();
    }
    for(const sn of [-1,1]){
      save(0,0,sn>0?0:PI);
      line([-27,-35,-27,-44,-14,-44,-10,-39,10,-39,14,-44,27,-44,27,-35],gold,1.2);
      line([-22,-32,-22,-39,-17,-39],gold,1.2);
      line([22,-32,22,-39,17,-39],gold,1.2);
      star(0,-40,4,gold);
      done();
    }
    line([-31,0,0,-35,31,0,0,35],gold,1.4,'#121d24');
    oval(0,0,23,23,alt?'#962e19':'#046258',honey,2.3);
    oval(0,0,20,20,null,ice,1.1);
    if(alt){
      star(0,0,12,gold);star(0,0,6,ice,.15);
      star(-11,-9,3,ice);star(11,10,3,ice);
    }else{
      leaf(0,1,.95,gold,dark)
    }
    if(shine>0&&shine<1){
      save(-64+128*shine,0,.36);
      box(-15,-80,30,160,1,grad(-15,0,15,0,'#ffffff00','#fffdc396','#ffffff00'));box(-19,-80,2,160,1,'#ffee9e88');done();
    }
    done();done();
  }
  function twin(){
    const wait=ease(phase(.39,.28)),p=phase(.67,1),k=ease(p);
    const land=max(0,t-1.67),shake=sin(land*23)*exp(-land*6);
    const x=177-k*70,xx=177+70*k;
    for(const a of [x,xx]){
      glow(a,147,65,10,dark,.72);glow(a,88,82,84,accent,.19);
    }
    if(k>0)for(let i=0;i<22;i++){
      const b=hash(i)*tau,r=(34+rise(p)*58);
      c.save();c.globalAlpha*=sin(p*PI)*.74;
      line([177+cos(b)*r,88+sin(b)*r*.7,177+cos(b)*(r+23),88+sin(b)*(r+23)*.7],gold,1.6);
      done();
    }
    if(k>0)card(xx+10*shake,88-17*4*p*(1-p)+4*shake,.10*k+.35*sin(p*PI)+.12*shake,max(.035,abs(cos(k*PI))),true,phase(1.81,.61));
    card(x-5*wait*(1-k),88+4*wait-4*k+3*shake,-.11*k-.12*wait*(1-k)-.08*shake,1,false,phase(.04,.57));
    burst(xx,90,1.59,83,honey);
    const plus=pop(phase(1.32,.42));
    if(plus>0){
      save(177,88,0,plus);
      oval(0,0,19,19,dark,gold,1.8);line([0,-9,0,9],gold,5);line([-9,0,9,0],gold,5);
      done();
      star(xx+42,37,5+2*sin(land*5),ice,t*.58);
      star(xx-41,129,4+1.6*cos(land*4),honey,t*.33);
    }
  }
  c.save();
  c.beginPath();c.rect(0,0,354,174);c.clip();c.lineJoin='round';c.lineCap='round';
  // Poussières et contre-jour sont plus faibles que les éléments interactifs.
  for(let i=0;i<21;i++){
    const x=19+hash(i+1)*316+6*sin(1.7*t+i),u=frac(t*.23+hash(i));
    const y=164-149*u;
    save(x,y);c.globalAlpha*=sin(u*PI)*.66;
    if(i%5===0)star(0,0,2+1.2*sin(3*t+i),accent,t*.31);
    else oval(0,0,1.1,1.1,i%3?accent:gold);
    done();
  }
  if(skill>=1&&skill<=5)throws();
  if(skill===6)defend();
  if(skill===7)twin();
  c.restore();
}

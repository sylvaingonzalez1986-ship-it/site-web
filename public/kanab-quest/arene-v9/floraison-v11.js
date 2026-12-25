/* Double attaque de floraison. Le chronomètre appartient à la Table.
   Les deux impacts relisent le journal, même pendant un ralenti. */
function floraisonV11(ctx,w,h,t,data) {
  const c=ctx, tau=2*Math.PI, {entry:e}=data;
  const wide=w>h, ink='#071f24',milk='#fff8d5',gold='#ffd454';
  const unit=Math.min(w/(wide?7.25:4.57),h/(wide?3.76:6.42),w>1200?245:192);
  const clamp=x=>Math.min(1,Math.max(0,x));
  const ramp=(a,b)=>clamp((t-a)/(b-a)), ease=x=>1-(1-x)**3;
  const pop=x=>1+2.55*(x-1)**3+1.55*(x-1)**2;
  const rnd=i=>{const a=Math.sin(i*72.127+91.77)*8934.731;return a-Math.floor(a)};
  const axes=['Terpènes','Cannabinoïdes','Visuel'];
  const look=(s,m,ax,pic,name,hit)=>({
    s,m,ax,pic,name,hit,
    x:w*.5+(wide?-2.48:1.04)*s*unit,y:h*.5+(wide?0:Math.min(2.28,1.66+.29*(h/unit-6.42)))*s*unit+(wide ? -.24:.006)*unit,
    bright:s>0?'#62ffcb':'#ffb438', shade:s>0?'#087364':'#ae3f20', pale:s>0?'#e1fff6':'#fff2b7',
    bolt:s>0?'#00ffda':'#ff7123'
  });
  // Cup.match conserve le dé d'origine. Le seul bouclier qui rapporte
  // des crans est celui qui intercepte une perte effective dans ce duel.
  const resolved=m=>({...m,shield:!!m.shield && m.shieldGain>0});
  const a=look(1,resolved(e.a),e.a.target??data.incoming,data.buddy,data.player||'Joueur 1',1540);
  const b=look(-1,resolved(e.b),e.b.target??data.target,data.opponent,data.rival||'Joueur 2',806);
  for(const z of [a,b]) {
    z.dx=z.x+z.s*(wide ? 1.47:-2.08)*unit;
    z.dy=z.y+(wide ? .738:-.066*z.s)*unit;
  }
  function at(x,y,r=1,angle=0){c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r)}
  function done(){c.restore()}
  function paint(fill,line,stroke) {
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.lineWidth=line;c.strokeStyle=stroke||ink;c.stroke()}
  }
  function poly(p,...style) {
    c.beginPath();c.moveTo(p[0],p[1]);for(let k=2;k<p.length;k+=2)c.lineTo(p[k],p[k+1]);c.closePath();paint(...style)
  }
  function circle(x,y,r,...style){c.beginPath();c.arc(x,y,r,0,tau);paint(...style)}
  function box(x,y,l,h,r,...style) {
    c.beginPath();c.moveTo(x+r,y);
    c.arcTo(x+l,y,x+l,y+h,r);c.arcTo(x+l,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+l,y,r);
    c.closePath();paint(...style)
  }
  function grad(g,colors){colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
  const enamel=(y1,y2,...colors)=>grad(c.createLinearGradient(0,y1,0,y2),colors);
  const gilt=()=>enamel(-1.04,1.04,'#fff7b2','#ffb22b','#a34217','#ffed78','#fa9e1d');
  function glow(x,y,r,color){
    const g=grad(c.createRadialGradient(x,y,0,x,y,r),[color,color+'00']);
    circle(x,y,r,g);
  }
  function text(str,x,y,size,color,outline=0,max=8){
    c.font='800 '+(size*120)+'px Baloo,system-ui,sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    at(x,y,1/120);
    if(outline){c.lineWidth=outline*120;c.strokeStyle=ink;c.strokeText(str,0,0,max*120)}
    c.fillStyle=color;c.fillText(str,0,0,max*120);done()
  }
  function star(x,y,r,n,col,alt=.37,angle=0,edge=0) {
    const p=[];for(let i=0;i<2*n;i++){
      const len=i%2?r*alt:r;
      p.push(x+Math.sin(angle+tau*i/(2*n))*len,y-Math.cos(angle+tau*i/(2*n))*len)
    }poly(p,col,edge)
  }
  function field(z) {
    const s=z.s,side=(x,y)=>wide?[w/2+x+s*y*.21,h/2+s*y]:[w/2+s*y,h/2+x-s*y*.12];
    const l=wide?h:w,m=Math.max(w,h)*1.5;
    const seam=(wide?-1:1)*s*.035*unit;
    const g=grad(c.createRadialGradient(z.x,z.y,unit*.4,z.x,z.y,m*.54),[z.shade+'ef',s>0?'#063e3cd0':'#661e18d0','#06161bf6']);
    poly([...side(seam,-l),...side(seam-(wide?1:-1)*s*m,-l),...side(seam-(wide?1:-1)*s*m,l),...side(seam,l)],g);
    at(z.x,z.y,unit);
    // Calculer une seule fois les distances à la diagonale évite de
    // redécouper des centaines de points de trame au bord des deux camps.
    const u=s*(wide?-1:.12),v=s*(wide ? .21:1);
    const dist=((z.x-w/2)*u+(z.y-h/2)*v)/unit-.1;
    const action=ramp(z.hit-350,z.hit)*(1-ramp(z.hit,z.hit+260));
    for(let i=0;i<36;i++){
      const angle=(i+.38*rnd(i))*tau/36+t*.000034*s;
      const limit=Math.min(m/unit,dist/Math.max(.01,-u*Math.cos(angle)-v*Math.sin(angle)+.05));
      at(0,0,1,angle);
      const near=.63+rnd(i*2)*.75;
      poly([near,0,limit,-.048*limit,limit,.03*limit],i%3?'#ffe87e12':'#190e120e');
      const d=1.2+((rnd(i+100)*1.75-t*.00046+2)-.45*action)%1.75;
      if(d<limit)poly([d,0,Math.min(d+.67,limit),-.013,Math.min(d+.45,limit),.006],z.pale+(action>.5?'a0':'57'));
      done()
    }
    c.beginPath();
    for(let i=-11;i<=11;i++)for(let j=-11;j<=11;j++){
      const x=i*.199+(j%2)*.0995,y=j*.199;
      if(dist+u*x+v*y<0||x*x+y*y<1)continue;
      const r=.052*clamp((x*x+y*y-.98)*.41);
      c.moveTo(x-r,y);c.lineTo(x-r*.5,y-r*.87);c.lineTo(x+r*.5,y-r*.87);
      c.lineTo(x+r,y);c.lineTo(x+r*.5,y+r*.87);c.lineTo(x-r*.5,y+r*.87);c.closePath()
    }
    paint('#080e1f36');
    for(let i=0;i<12;i++){
      const x=4*(rnd(i+301)-.5),y=2.8-((rnd(i)*4.5+t*.0003)%4.5);
      if(dist+u*x+v*y>0)star(x,y,.021+.032*rnd(i+5),4,z.pale+'b0',.22,t*.001)
    }
    done()
  }
  // Médaillon et feuilles d’émail.
  const smooth=(a,b)=>{const u=ramp(a,b);return u*u*(3-2*u)};
  function badge(z){
    const {pic,s}=z,lag=t-z.hit;
    const force=lag>0?Math.exp(-lag/118):0;
    const start=ease(ramp(0,330));
    const jolt=Math.sin(lag*.041)*force*(z.m.shield?.045:z.m.hit*.063);
    const attack=(z===a?b:a).hit;
    const wind=smooth(attack-686,attack-410)*(1-smooth(attack-410,attack-334));
    const pulse=smooth(attack-406,attack-318)*(1-smooth(attack-318,attack-80));
    at(z.x+(wide?-s:0)*(2.2*(1-start)+jolt+.1*wind-.17*pulse)*unit,
      z.y+(!wide?s:0)*(2.4*(1-start)+jolt+.1*wind-.17*pulse)*unit,
      unit*(wide?.794:.825)*(1+.055*pulse+.012*Math.sin(3*t/540)),s*jolt*.48);
    circle(0,.067,1.066,'#060e1e91');
    circle(0,0,1.055,gilt(),.061);
    circle(0,0,.982,ink,.024,'#7d381d');
    circle(0,0,.93,z.shade,.025,z.bright);
    at(0,0);circle(0,0,.906);c.clip();
    if(pic?.naturalWidth){
      const size=Math.min(pic.naturalWidth,pic.naturalHeight)*(.87+.087*start-.084*wind-.075*pulse);
      c.drawImage(pic,(pic.naturalWidth-size)/2,(pic.naturalHeight-size)*(!wide&&z.s>0 ? .012 : .215),size,size,-.92,-.92,1.84,1.84)
    }else{
      star(0,0,.58,8,z.bright);star(0,0,.34,4,milk)
    }
    const shade=grad(c.createRadialGradient(0,-.08,.56,0,0,.93),['#07101c00','#061a26a5']);
    circle(0,0,.92,shade);
    poly([-1,-1,.49,-1,-1,.23],'#fffcc826');
    done();
    for(let i=0;i<14;i++){
      const angle=t*.00058*s+i*tau/14;
      circle(Math.cos(angle)*1.008,Math.sin(angle)*1.008,.022,milk,.012,'#8e4117')
    }
    for(const sign of [-1,1]){
      at(0,0);c.scale(sign,1);
      const f=pop(ramp(180,530));
      for(let i=0;i<6;i++){
        at(0,0,1,1.035-i*.231);
        at(1.043,0,Math.max(.001,f),-.71+.06*Math.sin(t*.004+i));
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.04,-.155,.296,-.106);c.quadraticCurveTo(.197,.065,0,0);
        paint(i%2?z.bright:gold,.024);
        poly([.028,-.004,.225,-.084,.092,-.005],z.shade);done();done()
      }
      done()
    }
    const glint=-.82+s*t*.001;
    star(Math.sin(glint),-Math.cos(glint),.11+.045*Math.sin(t*.013),4,milk,.2,.08);
    // Cartouche serti, fixé au bord extérieur.
    const top=!wide&&s<0;
    at(wide?-.068*s:0,top?-.97:(wide?1.098:.97),wide?.928:1,-.04*s);
    const width=Math.max(.56,Math.min(1.02,.37+z.name.length*.069));
    for(const sign of [-1,1]){
      at(0,0);c.scale(sign,1);
      poly([width-.18,-.07,width+.26,-.04,width+.135,.074,width+.23,.23,width-.24,.17],z.shade,.047);
      poly([width-.16,.045,width,.15,width-.24,.17],ink);done()
    }
    poly([-width+.08,-.174,width-.075,-.174,width,-.084,width,.115,width-.06,.172,-width+.058,.172,-width,.11,-width,-.1],
      enamel(-.17,.17,'#ffffb3','#ffc54c','#e88022'),.042);
    text(z.name,0,.026,.267,ink,0,width*2-.18);
    done();done()
  }
  // La face publiée reste identique avant et après le calcul de la paire.
  const face=z=>z.m.faces?.[z.ax]??0;
  const empty=z=>!face(z)&&!z.m.shield&&!z.m.hit;
  const marks=[[],[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  function die(z){
    const {hit,m,s}=z,age=t-hit,damage=m.hit||0;
    const value=face(z);
    const recoil=age>0&&damage?Math.exp(-age/157)*Math.sin(age*.031):0;
    const force=(damage===2?.459:.248)*recoil;
    const gape=empty(z)?smooth(hit-196,hit-50)*(1-smooth(hit+95,hit+434)):0;
    const scale=.483*pop(ramp(85,365));if(scale<=0)return;
    // La mire se resserre sur la seule case attaquée avant l'impact.
    const focus=smooth(hit-497,hit-318)*(1-smooth(hit-57,hit+29));
    if(focus>.001&&!m.shield){
      const lock=smooth(hit-437,hit-81);
      at(z.dx,z.dy,unit, s*(1-lock)*.584+.03);
      c.globalAlpha*=focus;
      for(let j=0;j<4;j++){
        at(.737+.203*(1-lock),0);
        const color=s>0?'#ffb74c':'#80fff0';
        poly([-.068,0,.066,.084,.027,0,.066,-.084],color,.021);
        c.beginPath();c.arc(-.737-.203*(1-lock),0,.727+.203*(1-lock),.169,.398);
        paint(null,.018,color);
        c.beginPath();c.arc(-.737-.203*(1-lock),0,.727+.203*(1-lock),-.398,-.169);
        paint(null,.018,color);
        done();
        c.rotate(tau/4)
      }
      done()
    }
    const x=z.dx-(wide?1:0)*s*force*unit,y=z.dy+(!wide?1:0)*s*force*unit;
    at(x,y,unit*scale,(wide?-.094:.086)*s+recoil*(damage===2?.71:.36));
    const k=damage*.091*smooth(hit-8,hit+29)*(1-smooth(hit+29,hit+130));
    c.scale((wide?1-k:1+k)*(1+gape*.29),(wide?1+k:1-k)*(1+gape*.29));
    box(-1,-.82,2,2,.36,'#07152296',.18);
    box(-1,-.96,2,2.1,.36,value?'#ad5226':'#081e26',.12);
    if(value){
      box(-1,-1,2,2,.36,enamel(-1,1,'#fffdec','#fff5c3','#f9c672'),.065);
      box(-.882,-.882,1.764,1.764,.27,null,.046,'#ffffe9');
      poly([-.79,-.67,-.66,-.81,.417,-.81,-.807,.262],'#ffffff82');
      for(const id of marks[value]||[]){
        const px=(id%3-1)*.52,py=(Math.floor(id/3)-1)*.52;
        circle(px,py+.048,.19,'#fffbee');circle(px,py,.18,value===1?'#ba361c':ink);
        circle(px-.05,py-.06,.044,'#ffffff6b')
      }
      if(value===1&&age>0&&age<385){
        const q=ramp(hit,hit+385);
        c.globalAlpha=1-q;circle(0,0,.24+.426*q,null,.086*(1-q),'#f2702a')
      }
    }else{
      // La flèche traverse une ouverture qui s'élargit sous son souffle.
      circle(0,0,.737+gape*.04,'#05161d',.051,z.shade);
      c.setLineDash([.173,.115]);c.lineDashOffset=-t*.001;
      box(-.908,-.908,1.816,1.816,.323,null,.07,z.bright);c.setLineDash([]);
      c.globalAlpha*=1-gape;text('Vide',0,.088,.737,milk)
    }
    done()
  }
  function ribbon(z){
    const f=pop(ramp(65,332));if(f<=0)return;
    at(z.dx,wide?h/2+unit*1.374:z.dy+z.s*.995*unit,unit*f,-.025);
    const str=axes[z.ax]||'Floraison',size=Math.max(.744,Math.min(.983,str.length*.073+.213));
    poly([-size-.055,0,-size+.076,-.206,size-.066,-.206,size+.055,0,size-.07,.206,-size+.076,.206],ink,.032,z.bright);
    text(str,0,.037,.302,milk,0,size*2-.092);done()
  }
  // Blason en quatre pans, avec reflet mobile.
  function shield(z) {
    if(!z.m.shield)return;
    const f=pop(ramp(z.hit-265,z.hit-70))*(1-ramp(z.hit+154,z.hit+354));
    if(f<=0)return;
    const lag=t-z.hit,shock=Math.exp(-Math.max(0,lag)/133)*Math.sin(Math.max(0,lag)*.044);
    at(z.dx-(wide?1:0)*unit*.137*z.s*shock,z.dy+(wide?0:1)*unit*.167*z.s*shock,unit*f*.785,z.s*(.095*Math.sin(lag*.016)-.231*shock));
    const path=(scale,fill,outline,width)=>{
      at(0,0,scale);
      c.beginPath();c.moveTo(0,-.986);c.quadraticCurveTo(.43,-.75,.91,-.738);
      c.bezierCurveTo(.93,.09,.75,.66,0,1.029);c.bezierCurveTo(-.75,.66,-.93,.09,-.91,-.738);
      c.quadraticCurveTo(-.43,-.75,0,-.986);paint(fill,width,outline);
      done()
    };
    path(1.015,gilt(),ink,.093);path(.845,enamel(-.75,.9,'#41f1d8','#146998','#043655'),ink,.043);
    poly([0,-.79,.705,-.576,0,-.072,-.645,.135,-.724,-.562],'#9cfff94a');
    poly([0,-.79,0,.75,-.463,.31,-.654,-.095,-.71,-.566],'#a2fff541');
    star(0,-.045,.58,4,gold,.384,0,.052);star(0,-.045,.388,4,milk,.31);
    star(.52,-.53,.174,4,milk,.19,t*.002);
    done()
  }
  // Repère de tir commun à l'arc, au carreau et au premier contact.
  function pathFor(src,dest){
    const dx=dest.dx-src.x,dy=dest.dy-src.y;
    const L=Math.hypot(dx,dy)/unit,angle=Math.atan2(dy,dx);
    const stop=L-(dest.m.shield?.702:empty(dest)?0:.488);
    const start=1.281,span=stop-start;
    const curve=wide?-1.382*src.s:-1.264;
    const p=q=>{
      if(q>1){
        const d=q-1;
        if(dest.m.shield)return [stop-2.24*d,-2.71*d+1.114*d*d];
        return [stop+(span+.54)*d,-curve*1.306*d+.26*d*d]
      }
      const u=q*(.694+.306*q);
      return [start+span*u,curve*u*(1-u)]
    };
    return {angle,p,start,stop,span,curve}
  }
  function line(x1,y1,x2,y2,width,color){
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);paint(null,width,color)
  }
  // Petit arc de laurier. Au lâcher, les deux branches fléchissent en sens inverse.
  function bow(z,force,kick){
    const nock=.549-.33*force+.182*kick;
    const bend=.694-.195*force+.076*kick;
    const height=.617-.091*force;
    for(const dir of [-1,1]){
      at(0,0);c.scale(1,dir);
      line(nock,0,bend,height,.043,ink);line(nock,0,bend,height,.017,'#fff2b6');
      c.beginPath();c.moveTo(.823,-.033);
      c.bezierCurveTo(.867,.22,bend+.109,.421,bend,height);
      c.quadraticCurveTo(bend-.021,height-.05,bend-.107,height-.022);
      c.quadraticCurveTo(.711,.215,.669,.015);c.closePath();
      paint(enamel(.044,.54,'#fff6b8','#ffa518','#af4814','#ffe88f'),.032);
      c.beginPath();c.moveTo(.789,.079);c.quadraticCurveTo(.807,.231,bend-.018,height-.041);paint(null,.02,milk);
      // Encoche en feuille et ligature.
      at(bend,height,.92,force*.225-.35);
      poly([-.083,.005,-.154,.136,.026,.067,.046,-.034],z.bright,.028);
      poly([-.134,.112,-.017,.017,-.068,.083],z.shade);
      circle(0,0,.053,gold,.024);circle(-.005,0,.025,milk);
      done();done()
    }
    box(.647,-.128,.223,.256,.039,z.shade,.031);
    circle(.775,0,.132,gold,.027);circle(.775,0,.091,z.bright,.019);
    star(.775,0,.08,4,milk,.36,t*.007);
    return nock
  }
  function bolt(z){
    glow(-.252,0,.464,z.bolt);
    line(-.711,0,-.139,0,.092,ink);
    line(-.692,-.009,-.157,-.009,.053,gold);
    line(-.691,-.026,-.197,-.026,.018,milk);
    for(const s of [-1,1]){
      at(0,0);c.scale(1,s);
      poly([-.415,.026,-.572,.143,-.819,.152,-.712,.016],z.bright,.026);
      poly([-.666,.041,-.762,.122,-.534,.04],z.shade);
      line(-.661,.098,-.603,.044,.014,milk);done()
    }
    // Pointe d'émail dans une monture dorée.
    poly([0,0,-.356,-.174,-.305,0,-.356,.174],gold,.031);
    poly([-.018,0,-.292,-.116,-.239,0,-.292,.116],milk);
    poly([0,0,-.239,0,-.356,.174],z.bright,.01);
    circle(-.281,0,.083,ink);circle(-.281,0,.057,z.bolt);
    star(-.291,-.021,.067,4,milk,.28)
  }
  function shot(z,foe) {
    const {angle,p,start,span,curve}=pathFor(z,foe);
    const release=foe.hit-366,age=t-foe.hit;
    if(t<release-318||age>428)return;
    const u=(t-release)/366;
    const wind=smooth(release-258,release-56)*(1-smooth(release-56,release));
    const kick=Math.sin(Math.max(t-release,0)*.055)*Math.exp(-Math.max(t-release,0)/92);
    const aim=Math.atan2(curve,span);
    at(z.x,z.y,unit,angle);
    const ready=pop(ramp(release-318,release-122))*(1-smooth(release+77,release+291));
    if(ready>.001){
      // La main tire la corde, la relâche, puis l'arc absorbe le recul.
      at(start-.480*Math.cos(aim)-.097*wind-.089*kick,-.480*Math.sin(aim)-.065*Math.sin(aim)*wind,ready,aim-.042*kick+.126*(1-ready));
      c.translate(-.801,0);
      const nock=bow(z,wind,kick);
      if(u<=0){
        glow(nock,0,.281+.284*wind,z.bolt);
        at(nock+.732,0);bolt(z);done();
        for(let i=0;i<6;i++){
          const f=(t*.003+i/6)%1;
          const ang=i*2.39+t*.003;
          star(nock+Math.cos(ang)*.71*(1-f),Math.sin(ang)*.64*(1-f),.041*wind*f,4,milk,.22,ang)
        }
      }
      done()
    }
    if(u<=0){done();return}
    if(u<.473){
      const f=u/.473;
      at(start-.386*Math.cos(aim)+.43*f,-.386*Math.sin(aim),1,aim);c.scale(.441,1);
      c.globalAlpha*=(1-f*f)*.9;
      circle(0,0,.108+.624*ease(f),null,.075*(1-f)+.011,milk);
      circle(.293,0,.063+.449*ease(f),null,.042*(1-f)+.008,z.bright);
      done()
    }
    const blocked=foe.m.shield,miss=empty(foe),stop=!blocked&&!miss;
    const end=stop?Math.min(u,1):u,tail=Math.max(0,u-.621);
    const fade=1-clamp(age/(stop?139:blocked?384:360));
    if(tail<end&&fade>0){
      c.globalAlpha*=fade;
      const tip=p(end);
      // Les deux rubans suivent le même arc. Ils se resserrent au rebond.
      for(let j=0;j<4;j++){
        const upper=[],lower=[];
        for(let i=0;i<=24;i++){
          const f=i/24,q=tail+(end-tail)*f;
          const [x,y]=p(q),[nx,ny]=p(q+.001);
          const ang=Math.atan2(ny-y,nx-x),l=[.194,.119,.052,.025][j]*Math.sin(f*2.92);
          const wiggle=j===3?Math.sin(18*q+t*.01)*.141*Math.sin(f*Math.PI):0;
          upper.push(x+l*Math.sin(ang),y-l*Math.cos(ang)+wiggle);
          lower.unshift(x-l*Math.sin(ang),y+l*Math.cos(ang)+wiggle)
        }
        poly(upper.concat(lower),[z.bolt+'74',z.bolt,z.bright,milk][j])
      }
      // De minuscules étincelles dérivent après le passage des plumes.
      for(let k=0;k<14;k++){
        const lag=.463*rnd(k+78);if(lag>u)continue;
        const [px,py]=p(Math.min(end,u-lag));
        circle(px,py+lag*(rnd(k)-.5)*1.44,.012+.019*rnd(k+11),k%2?milk:z.bright)
      }
      if(u<=1||!stop){
        const before=p(end-.001);
        at(tip[0],tip[1],1,Math.atan2(tip[1]-before[1],tip[0]-before[0]));
        if(blocked&&age>0){
          // Un quart de tour derrière la gerbe de l'impact, puis une vrille résiduelle.
          const visible=smooth(foe.hit+17,foe.hit+67);
          c.globalAlpha*=visible;c.rotate((1-visible)*1.22+.087*Math.sin(age*.064))
        }
        bolt(z);done()
      }
    }
    done()
  }
  function impact(z,src){
    const age=t-z.hit,block=z.m.shield,damage=z.m.hit||0;
    if(age<0||age>=608)return;
    const {angle,stop}=pathFor(src,z);
    at(src.x,src.y,unit,angle);c.translate(stop,0);
    if(empty(z)){
      // Le souffle après une esquive se dissipe sans éclat d'impact.
      for(let j=0;j<3;j++){
        const f=clamp((age-j*58)/296);if(!f||f===1)continue;
        at(f*.932,0);c.scale(.408,1);c.globalAlpha*=(1-f);
        circle(0,0,.186+.492*f,null,.048*(1-f)+.008,j===1?milk:z.bright);done()
      }
      done();return
    }
    const k=block?1.125:damage===2?1:.684;
    const outer=block?'#57e7ff':damage?'#ff8b27':gold;
    const f=clamp(age/224),u=age/608;
    const radius=(.227+.687*ease(f))*k;
    if(f<1){
      at(0,0);c.globalAlpha*=1-f*f;
      star(0,0,radius,10,outer,.408,f*.159,.034);
      star(0,0,radius*.768,10,milk,.354,f*.142);
      circle(0,0,radius*1.117,null,.064*(1-f)+.001,milk);
      done()
    }
    for(let i=0;i<(block?21:damage===2?17:9);i++){
      const v=rnd(i+120)*tau,dist=(.43+.786*rnd(i+55))*ease(u)*k+.088;
      const s=.049+.063*rnd(i+81);
      at(Math.cos(v)*dist,Math.sin(v)*dist,s,v+u*(rnd(i+66)-.5)*17);
      c.globalAlpha*=1-u*u;
      if(i%3===0)star(0,0,1.22,4,milk,.224);
      else poly([0,-.39,1.423,0,.26,.56,-.44,.38],i%2?outer:gold,.13);
      done()
    }
    done();
    if(block){
      // Trois étincelles d'énergie remontent du blason avant la lecture du bonus.
      for(let j=0;j<3;j++){
        const f=clamp((age-84-j*45)/292);
        if(f===0||f===1)continue;
        const xx=(j-1)*.52+Math.sin(f*Math.PI)*.035;
        const yy=(wide?-1:-z.s)*(.121+.888*f);
        at(z.dx,z.dy,unit);
        star(xx,yy,.118*Math.sin(f*Math.PI),4,milk,.34,f*.883,.012);done()
      }
    }
    // Les crans perdus s'éjectent à l'impact, sans retirer de points du dé.
    for(let j=0;j<damage;j++){
      const q=clamp((age-j*37)/476);
      if(q<=0||q===1)continue;
      at(z.dx,z.dy,unit);c.globalAlpha*=1-q*q;
      const dir=j?1:-1;
      const px=dir*(.143+.906*q),py=-2.14*q+3.281*q*q;
      line(px-dir*.181,py+.161-.508*q,px,py,.043,gold);
      circle(px,py,.115-.04*q,ink,.024,gold);
      circle(px-.02,py-.028,.031,milk);done()
    }
  }
  function verdict(z){
    const lag=z.m.shield?91:0;
    const f=pop(ramp(z.hit+136+lag,z.hit+383+lag));if(f<=0)return;
    const {hit,shield}=z.m;
    const phrase=empty(z)?'Esquive !':'Dé à 1';
    const delta=shield?'+'+z.m.shieldGain:hit?'−'+hit:'';
    const hue=shield?'#78fff4':hit?'#ffca4e':'#a2ffe4';
    const yy=wide?h/2-1.024*unit:z.dy-z.s*.972*unit;
    at(z.dx+(wide?z.s*.086:-z.s*.041)*unit,yy,unit*f*(wide?.94:1),-.035*z.s);
    // Le dé garde sa face. Le cartouche sépare la frappe du bonus de score.
    const ww=delta?.916:.839;
    const H=delta?.315:.252;
    for(const dir of [1,-1]){
      at(0,0);c.scale(dir,1);
      poly([ww-.23,-H*.814,ww+.146,-H*.699,ww+.061,.012,ww+.151,H*.871,ww-.242,H*.718],z.shade,.034);
      poly([ww-.129,H*.71,ww+.151,H*.871,ww-.081,H*.09],ink);done()
    }
    box(-ww,-H,ww*2,H*2,.128,ink,.039,hue);
    if(hit){
      box(-ww+.053,-H+.052,.694,H*2-.104,.078,enamel(-.25,.25,'#fff7b2',hue,'#ee8d35'));
      text(delta,-ww+.393,.049,.401,ink,.004,.603);
      // Variation du cumul de la qualité, crans de Botte compris.
      const n=z.m.total[z.ax];
      text(String(n+hit),-.015,.049,.304,milk,0,.316);
      line(.187,-.004,.419,-.004,.04,hue);
      line(.337,-.073,.419,-.004,.04,hue);
      line(.337,.065,.419,-.004,.04,hue);
      text(String(n),.663,.046,.334,hue,0,.353);
    }else if(shield){
      text(delta,-.574,.045,.354,hue);
      text('Bouclier',.292,.038,.251,milk,0,1.04);
    }else text(phrase,0,.045,.3,hue,.016,1.476);
    done()
  }
  function center(){
    const initial=pop(ramp(20,265))*(1-ramp(321,503));
    const win=pop(ramp(1770,2080));
    if(initial>0){
      at(w/2,wide?h/2-.397*unit:h/2,unit*initial*(wide?.781:1),-.12);
      star(0,0,.825,14,ink,.53,t*.003,.027);
      star(0,0,.654,9,'#ffd44e',.43,-t*.003,.032);
      text('VS',0,.113,.716,ink,.16);text('VS',0,.077,.716,milk,.096);
      done()
    }
    if(win>0){
      at(w/2,h/2,unit*win,-.1);
      const title='Riposte !';
      if(wide) c.scale(.744,.744);else c.scale(.784,.744);
      poly([-1.28,.27,-.78,.008,-1.05,-.092,-.46,-.162,-.91,-.365,.355,-.162,1.17,-.265,.804,-.019,1.19,.079,.53,.154,.922,.333,-.373,.161],ink,.032,gold);
      text(title,0,.089,.42,'#9b4620',.096,1.72);
      text(title,0,.035,.42,gold,.041,1.72);
      star(.836,-.145,.121,4,milk,.21,t*.002);
      star(-.844,.13,.083,4,milk,.21,t*.002);
      done()
    }
  }
  c.save();
  c.lineCap=c.lineJoin='round';
  field(a);field(b);
  const x=w*.5,y=h*.5;
  c.beginPath();
  if(wide){c.moveTo(x-.105*h,0);c.lineTo(x+.105*h,h)}
  else{c.moveTo(0,y+.06*w);c.lineTo(w,y-.06*w)}
  paint(null,unit*.087,ink);paint(null,unit*.018,'#f8cb6c');
  for(const z of [a,b]){badge(z);ribbon(z);die(z);shield(z)}
  shot(a,b);shot(b,a);
  impact(b,a);impact(a,b);
  verdict(b);verdict(a);center();
  c.restore();
}

/* Le jury lit les quatre comparaisons du moteur. Tous les temps sont absolus,
   pour qu'un écran à 30 Hz et un écran à 120 Hz racontent le même verdict. */
function juryV11(ctx,w,h,t,data) {
  const c=ctx,e=data.entry,decided=e.winner!==0,redWins=e.winner<0,tied=!e.verdict&&decided;
  const rivals=[data.player||'Joueur 1',data.rival||'Joueur 2'];
  // L'édition 8 arrêtait la comparaison à la note la plus basse.
  const legacy=data.edition===8||(!decided&&!e.verdict&&e.sorted[0].some((n,i)=>n!==e.sorted[1][i]));
  const pi=Math.PI, sin=Math.sin, cos=Math.cos, ink='#071f24', cream='#fff5c8', gold='#ffc44b';
  const unit=Math.min(w/403,h/445), W=w/unit,H=h/unit, extra=Math.min(115,(H-445)/2);
  const clamp=x=>Math.min(1,Math.max(0,x)), p=(a,d)=>clamp((t-a)/d), out=x=>1-(1-x)**3;
  const ease=x=>x*x*(3-2*x), spring=x=>1+(x-1)**2*(3.25*x-1);
  const seed=n=>{const x=sin(n*263.327+33.116)*9141.91;return x-Math.floor(x)};
  const mix=(a,b,k)=>a+(b-a)*k;
  const look=(x,y,r,s=1,sy=s)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,sy)};
  const done=()=>c.restore();
  function hue(g,colors){colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
  const grad=(x,y,X,Y,...colors)=>hue(c.createLinearGradient(x,y,X,Y),colors);
  const glow=(x,y,d,...colors)=>hue(c.createRadialGradient(x,y,0,x,y,d),colors);
  function paint(path,fill,stroke,width=2){
    if(fill){c.fillStyle=fill;c.fill(path)}
    if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(path)}
  }
  const shape=(d,...args)=>paint(new Path2D(d),...args);
  function oval(x,y,rx,ry,...args){const b=new Path2D();b.ellipse(x,y,rx,ry,0,0,pi*2);paint(b,...args)}
  const coin=(x,y,r,...args)=>oval(x,y,r,r,...args);
  function label(msg,x,y,sz,fill=cream,stroke=ink,weight=4,max=340){
    c.font='800 '+sz+'px Baloo, system-ui, sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    if(stroke){c.lineWidth=weight;c.strokeStyle=stroke;c.strokeText(msg,x,y+sz*.052,max)}
    c.fillStyle=fill;c.fillText(msg,x,y+sz*.052,max)
  }
  function star(x,y,r,n=5,fill=gold,stroke=ink,thick=1.6){
    const b=new Path2D();
    for(let i=0;i<2*n;i++){
      const a=i*pi/n-pi*.5,d=i%2?r*(n===4 ? .23 : .49):r;b.lineTo(x+d*cos(a),y+d*sin(a))
    }b.closePath();paint(b,fill,stroke,thick);
  }
  function glint(x,y,r,rot=0){
    look(x,y,rot,.75,1);
    star(0,0,r*1.6,4,'#ffe77b66',null);
    star(0,0,r,4,'#fffde9',null);
    done()
  }
  const check=!e.verdict,finish=check?2050:1480;
  const finals=p(finish,check?330:440), cy=-79-extra*.31;
  const metal=(x=-70,X=70)=>grad(x,0,X,0,'#a24e16','#ffa72d','#ffec7e','#fffacf','#ffce46','#ee8720','#ffdc5e','#853412');
  const cool=(x=-70,X=70)=>grad(x,0,X,0,'#41596e','#a6c8c0','#f0f3db','#fffdf5','#a2c6c6','#628694','#c6dfd0','#456873');
  const foil=decided?metal:cool;
  const field=redWins?'#813023':decided?'#265f42':'#2e556b';
  const accent=decided?'#ffcd56':'#c3eeed';
  const sealY=140+extra*.34;
  c.save();
  c.translate(w*.5,h*.5);c.scale(unit,unit);c.lineJoin='round';c.lineCap='round';
  // Lumière de la salle et rayons qui s'ouvrent derrière la récompense.
  c.save();
  c.globalAlpha*=out(p(0,170));
  c.fillStyle=glow(0,-30,Math.max(300,.55*H),'#142b2b55','#071e23b0','#071a20d8');
  c.fillRect(-W/2,-H/2,W,H);done();
  if(finals>0){
    const r=Math.hypot(W,H)*.75;
    look(0,cy,0);c.globalAlpha*=finals;
    const bright=redWins?'#ffd790':decided?'#fff39c':'#e5ffff';
    c.fillStyle=glow(0,0,r,bright+'db',field+'bb','#081e2610','#06151d00');
    c.fillRect(-r,-r,2*r,2*r);
    const rays=glow(0,0,r*.8,bright+'f8',bright+'48',bright+'00');
    for(let i=0;i<32;i++){
      const a=i*pi/16+t*.000118,b=a+.03+.084*seed(i);
      c.beginPath();c.moveTo(0,0);c.lineTo(cos(a)*r,sin(a)*r);c.lineTo(cos(b)*r,sin(b)*r);
      c.fillStyle=rays;c.fill();
    }
    for(let i=0;i<2;i++){
      const u=p(finish+215+i*205,685);
      if(u>0&&u<1)coin(0,0,49+out(u)*235,null,bright+Math.round(185*(1-u)**2).toString(16).padStart(2,'0'),8*(1-u)+.6);
    }
    done();
  }
  const arrivals=[40,317,594,871];
  const points=[0,0],beats=[0,0];
  e.signs.forEach((v,i)=>{
    const side=v>0?0:1, at=arrivals[i]+389;
    if(v&&t>=at){points[side]++;beats[side]=Math.max(beats[side],sin(pi*p(at,215))*(1-p(at,225)))}
  });
  const names=['Terpènes','Cannabinoïdes','Visuel','Rendement'];
  const scoreY=-112-extra*.62;
  function trim(x,y,dir,r){
    look(x,y,0,dir*r,r);
    shape('M2 0 Q33 -2 50 -11 Q38 1 4 3 Z',gold);
    shape('M14 4 L36 3 L29 6 L5 5Z',cream);
    star(55,-11,5,4,cream,null);
    done();
  }
  function stud(x,y,r=3){
    coin(x,y,r,'#c87326',ink,1);coin(x-.2*r,y-.32*r,.6*r,'#fff695');
  }
  // Deux fanions émaillés gardent les mêmes côtés du début à la fin.
  function score(y,travel){
    const slide=out(p(10,265)), after=out(p(1890,330));
    const a=travel?after:slide;
    if(a<=0)return;
    for(let j=0;j<2;j++){
      const side=j?1:-1, beat=beats[j];
      look(side*(86+265*(1-a)),y-6*beat,side*(1-a)*.32,1+.045*beat);
      if(beat>0){
        c.save();c.globalAlpha*=beat;coin(-side*48,-1,33+12*beat,null,gold,2.1);done();
      }
      shape('M-80 -25 L-69 -33 H66 L80 -21 V26 L65 35 H-66 L-80 25Z','#3c2616',ink,4);
      shape('M-80 -25 L-69 -33 H66 L80 -21 V20 L65 30 H-66 L-80 20Z',metal(-80,80),ink,2.4);
      const f=j?['#c45730','#943425','#61192b']:['#159e83','#047265','#02443f'];
      shape('M-75 -23 L-67 -28 H64 L75 -19 V18 L63 25 H-64 L-75 17Z',grad(0,-23,0,25,...f),ink,2);
      shape('M-72 -21 L-64 -25 H62 L69 -21 Q35 -23 -71 -14Z','#ffffff42');
      stud(side*68,-15,2.3);stud(side*68,14,2.3);
      const center=-side*48;
      coin(center,-1,22.4,'#052b30','#d49c57',2.2);coin(center,-1,19.5,'#08272d','#557277',1);
      const n=travel?e.points[j]:points[j];
      label(rivals[j],side*18,0,22,cream,ink,2.6,82);
      label(n,center,-1,39+10*beat,beat?gold:'#fff5cc',ink,3.8,36);
      if(beat>0){
        c.save();c.globalAlpha*=Math.min(1,beat*2.7);label('+1',center+side*22,-32-12*(1-beat),17,gold,ink,3.1,38);done();
      }
      if(beat>.01)glint(center-side*14,-18,18*beat);
      done()
    }
    look(0,y,-.15*(1-a),a);
    shape('M0 -23 L21 -1 L0 22 L-21 -1Z',metal(-20,20),ink,2.7);
    shape('M0 -17 L15 -1 L0 16 L-15 -1Z','#163d36',ink,1);
    star(0,-1,9,4,cream,null);
    done();
  }
  // Un point voyage seulement si le jury a donné l'avantage à cette ligne.
  // Les deux colonnes conservent leur propriétaire pendant le tri des notes.
  const rowY=i=>-40+i*(56+extra*.11)-extra*.17;
  const note=(j,i)=>[e.a,e.b][j].total[i];
  const sortRanks=[0,1].map(j=>{
    const order=[0,1,2,3].sort((a,b)=>note(j,a)-note(j,b)||a-b);
    return order.map((_,i)=>order.indexOf(i))
  });
  const sort=check?ease(p(1340,312)):0,fade=ease(p(finish,229));
  const axis=['La plus faible','Deuxième','Troisième','La plus forte'];
  const reached=i=>legacy?i===0:!tied||i<=e.tieIndex;
  const inspect=i=>check&&reached(i)?ease(p(1595+90*i,112)):0;
  if(fade<1){
    const titleY=-180-extra*.73,appear=out(p(0,245)), info=check?ease(p(1290,206)):0;
    look(0,titleY-(1-appear)*55-fade*90,-.025);
    c.globalAlpha*=appear*(1-fade);
    const heading=info<.5?'Le jury':'Départage',sz=info<.5?44:38;
    look(0,0,0,1,Math.max(.01,Math.abs(1-info*2)));
    for(const d of [-1,1])trim(d*(76+info*35),1,d,.87);
    label(heading,0,3,sz,'#895318',ink,8);
    label(heading,0,-1,sz,grad(0,-16,0,22,'#fffbd7','#ffe391','#f8af38'),ink,4);
    done();done();
    c.save();c.globalAlpha*=1-fade;score(scoreY-180*fade,false);done();
    const edge='M-155 -22 L-92 -23 L-32 -22 L44 -23 L154 -22 L167 -8 L164 1 L169 10 L155 22 L93 23 L-6 22 L-150 23 L-168 11 L-164 1 L-168 -11Z';
    function row(i){
      const start=arrivals[i],q=p(start,197),dir=i%2?1:-1,stamp=p(start+153,152);
      const nudge=sin(pi*stamp)*.018*(1-sort),crown=inspect(i)*(i===e.tieIndex?1:0);
      look(dir*(1-spring(q))*292+dir*fade*fade*364,rowY(i)+fade*fade*42,dir*((1-q)**2*.36+.006*(1-sort)+.19*fade),1+nudge+.026*crown);
      c.globalAlpha*=clamp(q*3.1)*(1-fade);
      return stamp;
    }
    for(let i=0;i<4;i++){
      const press=row(i),cursor=inspect(i),current=cursor*(i===e.tieIndex?1:0),dim=check&&!reached(i);
      if(dim)c.globalAlpha*=1-.54*sort;
      if(current){
        c.save();c.globalAlpha*=current;
        shape(edge,'#ffe479','#ffd458',8+3*sin(pi*current));
        done()
      }
      look(0,3,0);shape(edge,'#925531',ink,3.4);done();
      shape(edge,grad(0,-23,0,23,current?'#fffbd9':'#fffae0',current?'#ffdc72':'#fff0c1',current?'#f68d33':'#e9ba76'),ink,2.5);
      shape('M-146 -18 H150 M-146 18 H150',null,'#b67d3e',1);
      for(let j=0;j<20;j++){
        const u=(seed(i*20+j)-.5)*299,v=(seed(j*4+i)-.5)*32;
        c.fillStyle='#ab5b181d';c.fillRect(u,v,.3+seed(j*7)*2,1.1)
      }
      for(const d of [-1,1])stud(d*155,0,2.5);
      const axisTurn=ease(p(1310+i*26,269))*(check?1:0);
      look(0,0,0,1,Math.max(.012,Math.abs(1-2*axisTurn)));
      label(axisTurn<.5?names[i]:axis[i],0,0,22,dim&&axisTurn>.5?'#694321':'#102d2b',null,0,154);
      done();
      if(e.signs[i]===0&&press>0&&sort<1){
        c.save();c.globalAlpha*=1-sort;
        for(const d of [-1,1])label('=',d*91,0,18,'#8a4920',null);
        done()
      }
      if(cursor&&!current)for(const d of [-1,1])label('=',d*86,0,21*cursor,'#176153',null);
      if(current){
        // Marque le côté gagnant sans intercaler un signe entre le rang et sa note.
        look(-e.winner*72,0,0,-current*e.winner,current);
        shape('M-5 -7 L4 0 L-5 7 Z','#804215','#6d340b',1.2);done()
      }
      done();
    }
    // Pendant le classement, chaque note se place dans son couloir.
    // Les doublons restent dans leur ordre d'origine.
    for(let i=0;i<4;i++){
      const press=row(i);
      for(let j=0;j<2;j++){
        const d=j?1:-1,v=e.signs[i],rank=sortRanks[j][i],dy=rowY(rank)-rowY(i);
        const lane=dy>0?1:-1;
        const arc=dy===0?0:sin(pi*sort)*lane*29;
        const early=v===-d&&press>0, late=tied&&rank===e.tieIndex&&e.winner===-d;
        const wgt=(early?1-sort:0)+(late?inspect(rank):0);
        const stamp=sin(pi*press)*(early?1:0)*(1-sort)+sin(pi*inspect(rank))*(late?1:0);
        const scale=1+.13*stamp-.16*sin(pi*sort);
        look(d*(119+arc),dy*sort,.04*d*stamp,scale);
        if(rank>e.tieIndex&&tied)c.globalAlpha*=1-.48*sort;
        c.save();c.globalAlpha*=Math.max(wgt,sin(pi*sort));
        shape('M-26 -21 L29 -20 L34 -14 L32 17 L24 21 L-31 20 L-35 11 L-33 -14Z',wgt>.5?(j?'#a53824':'#057d5e'):'#ffe3a1',ink,2);
        if(wgt>.5)star(d*29,-13,9,5,gold,ink,1);
        done();
        label(note(j,i),0,0,29,wgt>.5?cream:'#523821',wgt>.5?ink:null,2);
        done()
      }
      done()
    }
    // La trajectoire reste à l'extérieur des chiffres avant de plonger
    // exactement dans la pastille de score, à l'instant de l'incrément.
    for(let i=0;i<4;i++){
      const v=e.signs[i],a=arrivals[i]+163,duration=226;
      if(!v||t<a||t>=a+duration)continue;
      const pos=u=>{
        const q=u*u*(2-u),k=1-q;
        return [-v*(k*k*119+2*q*k*(196+i*12)+38*q*q),mix(rowY(i),scoreY-1,q*(2-q))-32*sin(pi*q)]
      };
      const f=p(a,duration),[x,y]=pos(f);
      for(let j=7;j>0;j--){
        const [u,z]=pos(Math.max(0,f-j*.036));
        coin(u,z,9-j, j>3?'#ffc73584':'#ffed86bf')
      }
      coin(x,y,28,glow(x,y,28,'#fff483de','#ffc53d00'));
      look(x,y,-v*(f*1.257-.12),1+.2*sin(pi*f));
      star(0,0,15,5,'#ffb62e',ink,2);star(0,-1,11,5,'#fff592',null);done()
    }
    if(check&&sort){
      c.save();c.globalAlpha*=sort*(1-fade);
      const msg=tied&&inspect(e.tieIndex)>.6?'Première différence  ·  '+e.sorted[0][e.tieIndex]+' contre '+e.sorted[1][e.tieIndex]:
        (legacy?'Seule la plus faible note compte':!tied&&inspect(3)>.4?'Quatre notes identiques':'De la plus faible à la plus forte');
      label(msg,0,rowY(3)+48,20,gold,ink,4,363);done()
    }
  }
  if(t<=finish){done();return}
  // L'horloge de la récompense commence à la fin de la comparaison.
  t=1560+(t-finish)*(check?1.32:1);
  // Deux jets de confettis. Les morceaux de papier basculent sur leurs
  // tranches, ralentissent horizontalement, puis retombent sous leur poids.
  function stream(front){
    const colors=decided?['#fffbd3','#ffbc28','#40d69b','#ff754b','#ffe456']:['#adcfbf','#ebefc7','#719d95'];
    for(let i=front?1:0;i<(decided?114:30);i+=2){
      const k=seed(100+i),u=(t-1760-seed(16+i)*420)/1000;
      if(u<0)continue;
      const j=seed(i+4),z=seed(i+58),s=i%4<2?1:-1;
      const x=s*(73+(27+z*W*.38)*(1-Math.exp(-u*2.7)))+sin(7*u+i)*14;
      const y=cy+75-u*(175+320*k+extra*1.6)+u*u*333;
      if(y>H/2+15||Math.abs(x)>W/2+18)continue;
      look(x,y,i+u*(6+4*z),(.2+Math.abs(cos(u*7+i)))*(front?1.12:.9),front?1.12:.9);
      c.fillStyle=colors[i%colors.length];c.globalAlpha*=front ? .97 : .72;
      if(i%5===0)star(0,0,5+j*3,4,c.fillStyle,null);
      else c.fillRect(-2.2,-4-j,4.4,8+j*4);
      done();
    }
  }
  if(decided)stream(false);
  // Quelques étincelles demeurent sur les bords après le bouquet initial.
  if(decided&&t>2130){
    for(let i=0;i<18;i++){
      const u=p(2140+i*48,440);
      if(u<=0||u>=1)continue;
      const a=i*2.40+t*.000095,r=160+seed(i*13)*50+out(u)*35;
      glint(cos(a)*r,cy+sin(a)*r,13*sin(u*pi),u*.8);
    }
  }
  // Couronne de feuilles martelées, une feuille après l'autre.
  if(decided)for(const s of [-1,1]){
    look(0,cy,0,s,1);
    const growth=out(p(1790,520));
    if(growth>0){
      const a=.5-growth*1.25;
      c.beginPath();c.ellipse(0,13,137,123,0,a,.74);
      c.strokeStyle=ink;c.lineWidth=6;c.stroke();c.strokeStyle=accent;c.lineWidth=2;c.stroke();
    }
    for(let i=0;i<10;i++){
      const a=.62-i*.136, k=spring(p(1770+i*36,183));
      if(k<=0)continue;
      look(137*cos(a),13+123*sin(a),a+.029*sin(.006*t+i),k);
      for(const d of [-1,1]){
        look(0,0,d*.79,d*(1-i*.022),1-i*.022);
        shape('M0 0 Q-12 -17 3 -36 Q13 -16 0 0Z',foil(-6,7),ink,1.9);
        shape('M0 -3 L3 -30 Q9 -17 0 -3Z','#a05119');
        done()
      }done()
    }done()
  }
  // Médaillon commun. Les reflets restent sous le bord serti.
  function portrait(pic,x,y,r,sweep,tone=field){
    look(x,y,0,r/52);
    coin(0,0,52,'#572a18',ink,3.6);
    coin(0,-2,51,foil(-51,50),ink,2.3);
    coin(0,-2,45,tone,ink,2.5);
    coin(0,-2,40,'#134737',cream,1.2);
    if(pic&&pic.naturalWidth&&pic.naturalHeight){
      c.save();c.beginPath();c.arc(0,-2,39,0,2*pi);c.clip();
      const m=Math.min(pic.naturalWidth,pic.naturalHeight)*.87;
      c.drawImage(pic,(pic.naturalWidth-m)/2,(pic.naturalHeight-m)*.22,m,m,-40,-42,80,80);
      done()
    }else star(0,-1,33,5,foil(-32,32),ink,3);
    for(let j=0;j<12;j++){
      const a=pi*j/6;
      coin(cos(a)*47.7,sin(a)*47.7-2,1.65,'#593722');
      coin(cos(a)*47.7,sin(a)*47.7-2.7,1.1,'#fffee0')
    }
    const shine=p(sweep,630);
    if(shine>0&&shine<1){
      c.save();c.beginPath();c.arc(0,-2,51,0,2*pi);c.clip();
      c.translate(-95+190*shine,0);c.rotate(.42);
      c.fillStyle='#fffee76a';c.fillRect(0,-92,9,184);c.fillRect(15,-92,3,184);done()
    }
    done()
  }
  if(decided){
    // L'élan porte la coupe au-dessus de son socle. Le pied s'immobilise
    // avant les anses, qui ont leur propre petite vibration après l'impact.
    const rise=out(p(1620,282)),landing=p(1902,141),landed=2043;
    const ring=Math.max(0,t-landed),flex=Math.exp(-ring*.007)*sin(ring*.032);
    const k=rise*(1+.055*(1-landing)*rise);
    const height=156*(1-rise)-23*rise*(1-landing*landing);
    if(k>0){
      look(0,cy+108+height,.23*(1-rise)-.022*flex,k*(1+flex*.025),k*(1-.055*flex));c.translate(0,-108);
      for(const d of [-1,1]){
        look(0,0,0,d,1);
        c.translate(73,-75);c.rotate(-.05*flex);c.translate(-73,75);
        const handle='M70 -74 C128 -112 146 -34 86 -14 Q62 -7 54 14';
        shape(handle,null,ink,19);shape(handle,null,metal(55,125),13);
        shape('M77 -77 C118 -98 136 -44 90 -21',null,'#fff394',3);
        stud(83,-76,7);done();
      }
      shape('M-11 38 Q-7 75 -27 80 L-51 88 V102 H51 V88 L27 80 Q7 75 11 38Z',metal(-45,45),ink,4);
      oval(0,60,19,7,metal(-19,19),ink,2.7);
      shape('M-60 92 Q0 83 60 92 L69 108 L-69 108Z',metal(),ink,3.5);
      shape('M-81 -89 L81 -89 Q79 48 0 52 Q-79 48 -81 -89Z',metal(-96,85),ink,4);
      shape('M-74 -82 Q-68 20 -12 39 Q-69 12 -51 -82 Z','#fff4ad88');
      shape('M70 -82 Q69 19 9 44 Q54 15 54 -82Z','#b44d1d99');
      shape('M-89 -93 Q0 -78 89 -93 L86 -72 Q0 -58 -86 -72Z',metal(-95,87),ink,3);
      oval(0,-93,89,10,metal(-96,87),ink,3.6);
      oval(0,-94,77,5.9,grad(-76,0,76,0,'#ffde6e','#aa4b18','#752810','#ed9335'));
      shape('M-80 -84 Q-43 -77 6 -79',null,'#fff9c9',3.3);
      for(const d of [-1,1]){
        look(0,0,0,d,1);
        shape('M48 -43 Q76 -32 51 3 Q60 -17 49 -20 Q62 -35 48 -43Z',metal(42,65),'#8f5729',1.8);
        for(let i=0;i<5;i++)stud(54+i*5,-69-1.6*i,1.9);
        done()
      }
      portrait(redWins?data.opponent:data.buddy,0,-9,52,2240);
      done();
      for(const d of [-1,1]){
        const u=p(2020,560);
        glint(d*82,cy-90+height,23*sin(pi*u),.6*u);
        for(let n=0;n<4;n++){
          const q=sin(pi*p(1850+n*233+d*43,460));
          if(q>0)glint(d*(104+seed(n)*71),cy+25-n*41,(10+6*seed(n+22))*q,.22);
        }
      }
    }
  }else{
    // Équilibre. Deux plateaux suspendus partagent l'axe du balancier.
    // Les points d'attache suivent le fléau pendant tout le mouvement.
    const arrive=out(p(1600,275)),u=Math.max(0,t-1800);
    const tilt=.17*(1-arrive)+.23*Math.exp(-u*.0037)*cos(.013*u);
    if(arrive>0){
      look(0,cy+66*(1-arrive),0,arrive);
      shape('M-17 73 L-7 -74 H7 L17 73 39 85 48 103 H-48 L-39 85Z',cool(-22,22),ink,4);
      shape('M-7 61 H7 M-8 71 H8 M-33 86 H33',null,ink,2.5);
      look(0,-73,tilt);
      shape('M-117 -11 Q-88 3 0 -15 Q88 3 117 -11 L112 5 Q76 12 0 0 Q-76 12 -112 5Z',cool(-115,115),ink,4);
      for(const d of [-1,1])stud(107*d,-3,6);
      done();
      coin(0,-73,19,cool(-18,18),ink,3);
      star(0,-73,12,5,gold,ink,2);
      for(const d of [-1,1]){
        const bx=107*d*cos(tilt)+3*sin(tilt),by=-73+107*d*sin(tilt)-3*cos(tilt);
        const swing=.082*Math.exp(-u*.0038)*sin(u*.018-1.3);
        look(bx,by,swing);
        for(const z of [-1,1]){
          look(0,0,0,z,1);
          shape('M0 0 L59 128',null,ink,6);
          shape('M0 0 L59 128',null,'#fce8a9',3);
          for(let j=1;j<8;j++)stud(j*7.37,j*16,2.3);
          done()
        }
        portrait(d<0?data.buddy:data.opponent,0,79,51,2170+(d+1)*124,d<0?'#006854':'#943425');
        shape('M-65 124 Q0 134 65 124 Q55 144 0 146 Q-55 144 -65 124Z',cool(-65,65),ink,3.5);
        shape('M-52 132 Q0 140 52 132',null,'#638484',2.2);done()
      }
      look(0,0,0,spring(p(2230,350)));
      coin(0,0,30,cool(-29,29),ink,3);coin(0,0,24,'#135856',ink,2);
      shape('M-11 -6 H11 M-11 6 H11',null,cream,6);done();
      done()
    }
  }
  if(decided)stream(true);
  score(sealY+(1-out(p(1890,330)))*80,true);
  // Le ruban se déroule avec un léger retard sur le trophée.
  const roll=spring(p(1900,361)), tail=out(p(1980,310));
  if(roll>0){
    look(0,51+extra*.05+(1-roll)*58,-.045+(1-roll)*.28,roll,Math.sqrt(roll));
    const color=redWins?['#d26b3e','#993c30','#711d2b']:decided?['#1fac83','#00705e','#02443c']:['#478e98','#1a626c','#10394c'];
    for(const d of [-1,1]){
      // Le bout libre du tissu tarde à s'immobiliser.
      const lag=Math.max(0,t-2080-d*42);
      look(d*111,0,d*.153*Math.exp(-lag*.0048)*sin(lag*.019),d*tail,1);
      shape('M0 -18 L81 -26 L64 3 L81 34 L20 48 L2 39Z',grad(0,-20,0,44,...color),ink,4);
      shape('M24 -8 L71 -17 M22 41 L71 30',null,accent,2);
      shape('M20 48 L43 30 L2 12Z',ink,ink,2);done()
    }
    const band='M-154 -36 Q0 -55 154 -36 L154 29 Q0 10 -154 29Z';
    look(0,5,0);shape(band,'#422a1a',ink,4);done();
    shape(band,grad(0,-42,0,24,...color),ink,4);
    shape('M-148 -30 Q0 -48 148 -30 M-148 23 Q0 4 148 23',null,accent,2.6);
    shape('M-144 -25 Q0 -43 144 -25',null,'#fff3b187',1);
    for(const d of [-1,1])star(134*d,-5,10,5,accent,ink,1.8);
    const title=decided?(rivals[redWins?1:0]==='Toi'?'Tu gagnes !':rivals[redWins?1:0]+' gagne !'):'Match nul';
    const sz=decided?42:55;
    label(title,0,-6,sz,'#6b3517',ink,7,239);
    label(title,0,-10,sz,grad(0,-28,0,15,'#fffdea','#fff3bd',accent),ink,3.8,239);
    done();
  }
  if(check){
    const pair=tied?[e.sorted[0][e.tieIndex],e.sorted[1][e.tieIndex]]:null;
    const msg=tied?'Départage  ·  '+pair[0]+(redWins?' < ':' > ')+pair[1]:legacy?'Même note la plus faible':'Mêmes notes après le tri';
    c.save();c.globalAlpha*=p(2110,180);
    label(msg,0,sealY+56,21,cream,ink,5,365);done();
    // L'écran haut garde la preuve du départage sous chaque score.
    if(H/2-sealY>104){
      for(let j=0;j<2;j++)for(let i=0;i<4;i++){
        const a=p(2240+i*50,215);
        if(!a)continue;
        const chosen=tied&&i===e.tieIndex,equal=legacy?i===0:!tied||i<e.tieIndex;
        const earned=chosen&&e.winner===(j?-1:1);
        look((j?86:-86)+(i-1.5)*37,sealY+84+(1-out(a))*12,0,1,1);
        c.globalAlpha*=a*(equal||chosen?1:.63);
        shape('M-16 -9 L-12 -13 H12 L16 -9 V9 L12 13 H-12 L-16 9Z',earned?gold:chosen?'#fce5b1':equal?'#143f43':'#062024',chosen?ink:'#5c9594',1.8);
        label(e.sorted[j][i],0,0,18,chosen?ink:cream,null,0,28);
        done()
      }
    }
  }
  done();
}

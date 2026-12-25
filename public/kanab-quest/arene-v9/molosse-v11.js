/* Le chien de la carte 34. Les appuis, le dos, la tête, les oreilles et le
   foulard ont leurs propres articulations. Coordonnées locales en unités de dessin. */
function molosseV11(c,pose) {
 const {t,leap,run,settle,cloth,shout}=pose;
 const {PI,sin,cos}=Math, pulse=sin(t*.006),step=t*.024, K='#171321',gold='#ffd164',caramel='#d47b30';
 const save=(x=0,y=0,r=0,sx=1,sy=sx)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(sx,sy)}, end=()=>c.restore();
 const g=(a,b,h=100,y=-50)=>{let v=c.createLinearGradient(0,y,0,y+h);v.addColorStop(0,a);v.addColorStop(1,b);return v};
 const draw=(d,f,z=3,k=K)=>{let p=typeof d==='string'?new Path2D(d):d;if(f){c.fillStyle=f;c.fill(p)}if(z){c.strokeStyle=k;c.lineWidth=z;c.stroke(p)}return p};
 const O=(x,y,a,b,f,z=0,k,r=0)=>{let p=new Path2D();p.ellipse(x,y,a,b,r,0,PI*2);draw(p,f,z,k)};
 const ink=(d,col=K,n=2)=>draw(d,null,n,col);
 const fur=g('#373643','#101420',120,-60),honey=g('#ffbf57','#a64a1f',68,-8);
 c.lineJoin=c.lineCap='round';
 const long=leap, crouch=settle, bob=2.3*pulse-5.5*run*Math.cos(2*step)+crouch*22;
 // Appuis avant et arrière. Le pied pivote après la poussée et se replie en l'air.
 function leg(x,y,i,front,back){
  const ph=step+PI*i,angle=(front?-1:1)*long*(i?.90:1.28)+run*.85*cos(ph)+(front?-1:1)*(crouch*.18+.07);
  save(x,y,angle);
  const delta=run*Math.max(0,sin(ph))*23+15*long+crouch*18;
  const foot=103-delta-bob*(1-run)*.5;
  const shape=back?'#1a1721':fur;
  const low=back?'#9c4920':caramel;
  if(!front){
   draw('M-25 -22 Q-50 -1 -26 39 L-29 55 L-8 71 Q13 50 21 29 Q39 -20 11 -33Z',shape,4);
   ink('M-27 4 Q-36 25 -21 44','#483d46',3);
  }
  save(front?0:-11,0,(front?1:-1)*run*.33*sin(ph));
  const ankle=front?0:-6;
  draw('M-21 -12 Q-24 13 -17 40 L'+(ankle-16)+' '+foot+' L'+(ankle+14)+' '+foot+' Q12 46 20 24 L25 -12',shape,3.8);
  draw('M'+(ankle-15)+' '+foot+' L-15 '+(foot-42)+' l8 10 3 -8 6 8 10 -12 L'+(ankle+13)+' '+foot+'Z',low,0);
  save(ankle,foot-8,front?long*.59:long*-.68,back?.89:1);
  draw('M-15 -13 Q-17 -3 -20 5 Q-26 20 -10 23 L20 23 Q34 21 30 10 Q28 0 15 -2 L13 -14',low,3.6);
  draw('M-15 2 Q-13 -6 15 -2 Q27 0 28 8 Q15 1 11 7 Q0 3 -15 12Z',back?'#c16c2b':'#f6a84b',0);
  ink('M-7 21 Q-10 14 -5 10 M9 22 Q6 11 11 9 M21 21 Q21 14 18 11',K,2.4);
  ink('M-16 -5 L-19 6',gold,2.4);end();end();end();
 }
 save(0,-122+bob,-.13*long+.025*run*sin(step));
 // Queue en contretemps.
 save(-86,-10,-.1+.45*Math.sin(.023*t)+long*-.85);
 draw('M0 19 C-39 9 -67 -20 -53 -64 Q-46 -76 -44 -58 C-46 -29 -16 -12 7 -9Z',fur,4);
 ink('M-51 -58 Q-56 -27 -36 -14',gold,3);end();
 leg(-40,3,1,false,true);leg(87,0,1,true,true);
 save(0,0,0,1+long*.13,1-crouch*.08);
 draw('M-100 -23 Q-76 -55 -13 -50 Q51 -88 97 -48 Q122 -30 104 18 Q83 63 23 43 Q-6 28 -55 40 Q-105 48 -110 5Z',fur,5);
 draw('M-92 -28 Q-58 -56 -6 -46 L-23 -37 Q30 -56 54 -39 Q-21 -25 -92 -28','#504651',0);
 ink('M-103 -15 Q-89 -47 -24 -48 M-20 -47 L-14 -47','#ffca62',3.3);
 draw('M24 -15 Q46 2 65 1 Q99 0 111 -18 Q110 17 89 31 L86 24 Q67 42 57 42 L61 35 Q31 34 24 -15',honey,2.2);
 end();
 leg(-79,1,0,false,false);leg(31,2,0,true,false);
 draw('M-9 -12 Q3 -63 47 -65 L60 -25 Q62 7 39 15 L38 9 L23 17 Q2 14 -9 -12',fur,0);
 ink('M-14 -14 Q-5 5 14 11 L9 3 L22 9','#554555',2.2);
 // Collier, anneau et médaille en laiton.
 save(49,-53+bob*.15,.1+.08*long);
 draw('M-65 -15 Q-4 19 74 -11 L69 13 Q-5 42 -69 8Z',g('#10b79b','#075860',27,-4),4);
 ink('M-62 -10 Q-6 21 70 -6','#77f6cd',2);
 for(let i=0;i<6;i++)O(-53+i*21,14-(i-3)**2*1.35,3.5,3.5,gold,1.3);
 save(30,18,.2*sin(t*.01)-.74*leap+.2*run);
 O(0,6,5,8,null,3,'#211624');O(0,6,5,8,null,1.4,gold);
 O(0,27,17,18,'#ae5124',3);O(0,24,16,16,g('#fff290','#f19817',26,10),2);
 ink('M-11 24 A11 11 0 0 1 3 12','#fff8c6',2);
 draw('M0 15 L3 21 10 22 5 27 6 33 0 30 -6 33 -5 27 -10 22 -3 21Z','#bc5d23',1,'#ffe896');
 end();end();
 // Grand plan de la tête, regard et sourcils mobiles.
 const nod=.058*sin(t*.005)-leap*.22+.10*settle+.07*run*cos(step)+.08*cloth;
 save(56+long*19,-99+6*sin(t*.006)+run*6*cos(step)+settle*12,nod,1.05);
 const earWave=.24*run*cos(step-.79)+.58*long+.15*crouch-.07*sin(.013*t);
 function ear(side){
  save(48*side,-36,earWave*side,side,1);
  draw('M-21 -15 Q9 -34 39 -5 Q49 3 35 18 L14 55 Q7 66 0 49 Q-14 3 -21 -15Z',g('#49404a','#141724',70,-20),4);
  draw('M0 -10 Q11 -8 28 6 Q15 20 9 37Z','#19151d',0);
  ink('M-9 -17 Q10 -24 33 -5',gold,2.5);
  end();
 }
 ear(1);
 draw('M-71 3 Q-70 -72 -17 -77 C41 -90 70 -56 72 -16 L79 24 Q75 65 28 67 L-29 60 Q-79 51 -71 3Z',g('#373c49','#12131b',115,-76),4.4);
 ink('M-63 -34 Q-40 -91 24 -72',gold,3.2);
 draw('M-47 -50 Q-20 -78 19 -68 L9 -61 Q33 -62 49 -46 Q12 -54 -4 -43 Q-27 -50 -47 -39Z','#504852',0);
 ear(-1);
 const blink=Math.min(1,Math.max(0,(Math.abs(t-2750)-12)/49));
 for(const side of [-1,1]){
  save(17+side*(30-5*leap),-12+side*2,side*.13);
  save(0,0,0,side>0?.89:1,blink*.93+.07);
  O(0,0,14,18,'#120f1c',2);O(1,1,12,15,'#fff2cd');
  O(4+leap*2,1,10.5,14,'#77401e',1.7);
  O(5+leap*2,0,8.5,11,'#1b1522');
  O(1,-6,4.7,5,'#fff');O(9,4,2,2,'#ffecb3');
  end();
  save(0,-25-3*sin(.008*t)+4*leap,side*(.10-.51*leap));
  O(0,0,12,7,'#e89438',2);O(-1,-2,9,3,'#ffbc5e');end();end();
 }
 const jaw=shout*17+2*Math.cos(.009*t);
 save(24,22);
 draw('M-40 1 Q-30 '+(63+jaw)+' 12 '+(45+jaw)+' Q40 '+(42+jaw)+' 36 -2Z',honey,4);
 draw('M-36 4 Q-20 '+(51+jaw)+' 9 '+(38+jaw)+' Q32 '+(34+jaw)+' 35 3Z','#501c24',3);
 draw('M-28 15 L-20 27 L-17 13 M26 12 L20 26 L14 14','#fff5d5',1.4);
 if(!cloth){save(-1,18+jaw*.45,.09);draw('M-11 0 Q-6 -5 12 0 C19 35 -17 41 -11 0Z','#f27776',2.6);ink('M1 3 L0 13','#b53945',2);end()}
 if(cloth){
  save(2,15,-.1+.32*sin(t*.014)*Math.exp(-Math.max(0,t-1700)*.0015)-.45*long);
  const hem=new Path2D('M-28 0 Q-49 14 -61 52 L-47 49 L-45 60 L-34 51 L-22 60 L-11 53 L-6 59 L4 54 L20 62 L30 55 L40 58 Q56 18 23 0Z');
  c.save();c.clip(hem);c.fillStyle='#ffddb5';c.fillRect(-65,-3,122,72);
  c.fillStyle='#b4222aaa';for(let j=-5;j<6;j++){c.fillRect(j*16,-4,8,74);c.fillRect(-65,j*15,120,7)}
  draw('M-24 1 Q-15 13 -36 66 L-22 66 L-10 4 M7 4 Q24 19 17 66 L36 62 Q38 25 7 4','#7b1d284d',0);c.restore();
  draw(hem,null,3);ink('M-16 9 L-23 32 M22 11 Q30 21 30 38','#81202e',2.5);
  end()
 }
 end();
 // Museau double et reflets du nez.
 draw('M-35 22 C-38 -1 3 -2 23 4 C42 -4 77 5 76 25 Q74 49 43 41 L26 34 Q12 46 -15 43 Q-35 39 -35 22Z',honey,3.5);
 ink('M26 18 L26 34 M-20 34 Q-23 39 -16 43',K,2.6);
 for(let s of [-1,1])for(let [x,y] of [[22,24],[34,21],[29,30]])O(26+s*x,y,1.7,1.9,'#5d271c');
 save(27,8,-.04,1+.06*sin(t*.017),1);
 draw('M-20 -5 Q-17 -17 0 -16 Q21 -16 22 -6 Q22 7 3 15 Q-12 17 -20 -5Z',g('#444655','#100f16',26,-12),3);
 O(-7,-8,8,3.2,'#a1a1a0',0,0,-.2);O(-10,-8,3,2,'#fff1c8');
 O(-10,3,4,3,'#0b0b13');O(13,2,4,3,'#0b0b13');
 end();end();end()
}

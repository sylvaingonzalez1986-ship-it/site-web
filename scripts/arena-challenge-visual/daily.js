function heading130(){
 const m=daily.summary(state130,day130);
 if(view130==='guide'){heading();return}
 const completed=view130==='daily'?Number(m.today):m.missions.filter(x=>x.current>=x.goal).length;
 const max=view130==='daily'?1:m.missions.length;
 $130('count').innerHTML=badge(!!completed)+'<strong>'+completed+' / '+max+'<br><small>'+(view130==='daily'?'Médaille du jour':'Missions')+'</small></strong>';
 $130('count').setAttribute('aria-label',completed+' sur '+max+(view130==='daily'?' médaille du jour':' missions'));
}
function art130(id,alt){const src=DAILY_ART130[id];return src?'<img src="'+src+'" alt="'+alt+'" draggable="false">':''}
function previewButton130(id,title){
 return '<button class="artPreview130" data-preview130="'+id+'" aria-label="Voir la carte '+title+'">'+art130(id,title)+'</button>';
}
function inspect130(id){
 const bud=id.startsWith('bud'),n=Number(bud?id.slice(3):id), title=bud?KQ.profile(n).name:KQ.C[n][0];
 const condition=bud?KQ.skill[KQ.signature(n)][1]:KQ.C[n][1];
 document.querySelector('#preview').innerHTML=art130(id,title)+'<h2>'+title+'</h2><p>'+condition+'</p>';
 document.querySelector('#zoom').showModal();
}
function goalIcon130(axis){
 const shield='<path d="M12 2 3 6v7c0 5 4 8 9 10 5-2 9-5 9-10V6l-9-4Z"/><path d="m8 12 3 3 5-6"/>';
 const eye='<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>';
 const target='<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3M22 12h-3M12 22v-3M2 12h3"/>';
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(axis===null?shield:axis===2?eye:target)+'</svg>';
}
function goals130(theme,op){
 const protected_=op?op.loss===0:undefined;
 const bonus=op&&theme.axis!==null?op.bonus[theme.axis]:undefined;
 function chip(icon,name,value,met){return '<div class="goalChip130"'+(met===undefined?'':' data-met="'+met+'"')+'>'+goalIcon130(icon)+'<span><strong>'+name+'</strong><small>'+value+'</small></span></div>'}
 return '<div class="goalRail130" data-single="'+(theme.axis===null)+'">'+chip(null,'0 g perdus',op?(protected_?'Récolte protégée':'Perte : '+op.loss*5+' g'):'Objectif · éviter le vol',protected_)+(theme.axis===null?'':chip(theme.axis,'+'+theme.bonus+' '+KQ.axes[theme.axis],op?'Effet : +'+bonus+' / '+theme.bonus:'Bonus des effets',op?bonus>=theme.bonus:undefined))+'</div>';
}
let outcome130=null;
function drawDaily130(){
 const m=daily.summary(state130,day130),c=challenge130;if(!c)return;
 const power=KQ.skill[KQ.signature(c.theme.buddy)],buddy=KQ.profile(c.theme.buddy).name;
 const placed=lay130.filter(Boolean).length, moves=ready130()?KQ.moves(c.g,0,lay130):[];
 const op=ready130()?KQ.option(c.g,0,lay130,paid130?c.theme.id:0,boost130):null;
 const powerSelect=m=>KQ.signature(c.theme.buddy)===7?'<button class="extra130" data-db="'+m+'" aria-pressed="'+(boost130===m)+'">'+art130(m,'')+'<span>'+KQ.C[m][0]+'</span></button>':'<button data-db="'+m+'" aria-pressed="'+(boost130===m)+'">'+(boost130===m?'✓ ':'')+'Activer : '+power[0]+'</button>';
 const focus=document.activeElement, focusKey=focus&&Object.keys(focus.dataset??{}).find(k=>['dd','da','db'].includes(k)),focusId=focus?.id;
 const focusSelector=focus?.matches(':focus-visible')?(focusKey?'[data-'+focusKey+'="'+focus.dataset[focusKey]+'"]':focusId?'#'+focusId:null):null;
 const date=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(c.day+'T00:00:00Z'));
 $130('daily130').innerHTML='<article class="dailyBanner130"><small>RÉCOLTE · '+date+' · MATÉRIEL PRÊTÉ</small><h2>'+c.theme.name+'</h2>'+goals130(c.theme,op)+(m.today?'<div class="dailyWon130">'+badge()+'Médaille acquise · '+m.tactics.length+' tactique'+(m.tactics.length===1?'':'s')+'</div>':'')+'</article>'+
 (outcome130?'<div class="outcome130" role="status" aria-live="polite" data-won="'+outcome130.won+'">'+(outcome130.won&&!pending130&&m.today?badge():'')+'<div><strong>'+(outcome130.won?(pending130?'Geste réussi · confirmation':m.today?'Objectif réussi !':'Résultat à confirmer'):'Objectif non atteint')+'</strong><small>'+feedback130+'</small></div></div>':feedback130?'<p id="dailyFeedback130" role="status">'+feedback130+'</p>':'')+
 '<div class="turnHead130"><strong>'+(die130?'Choisis la case du dé '+die130:placed===3?'Tes dés sont placés':'Choisis un dé')+'</strong><span>'+placed+' / 3 dés</span></div>'+
 '<div class="tray130" aria-label="Les trois dés disponibles">'+c.roll.map(x=>'<button class="dieButton130" data-dd="'+x+'" aria-label="Dé '+x+'" aria-pressed="'+(die130===x)+'" '+(lay130.includes(x)?'disabled':'')+'>'+die(x)+'</button>').join('')+'</div>'+
 '<div class="board130" data-picking="'+!!die130+'" aria-label="Quatre cases de jeu">'+KQ.axes.map((a,i)=>'<button data-da="'+i+'" data-filled="'+!!lay130[i]+'" data-target="'+(c.theme.axis===i)+'" aria-label="'+a+(lay130[i]?', dé '+lay130[i]:', vide')+'"><span class="slot">'+(lay130[i]?die(lay130[i]):'+')+'</span><span class="axis">'+a+'</span><span class="delta130">'+(op&&op.bonus[i]?'+'+(i===3?op.bonus[i]*5+' g':op.bonus[i])+' effet':'')+'</span></button>').join('')+'</div>'+
 '<div class="dailyMaterials130"><article class="material130" data-active="'+paid130+'">' +previewButton130(c.theme.id,KQ.C[c.theme.id][0])+'<div class="matCopy130"><small>BOTTE · 1 JETON</small><strong>'+KQ.C[c.theme.id][0]+'</strong></div><div class="matEffect130">'+KQ.C[c.theme.id][1]+'</div><button id="paid130" aria-pressed="'+paid130+'">'+(paid130?'✓ Botte choisie':'Choisir la Botte')+'</button></article>'+
 '<article class="material130" data-active="'+(boost130!==-1)+'">' +previewButton130('bud'+c.theme.buddy,buddy)+'<div class="matCopy130"><small>BUDDIE · GRATUIT</small><strong>'+buddy+'</strong><small>'+power[0]+'</small></div><div class="matEffect130">'+power[2]+'</div><div class="powerChoices130">'+(moves.length?moves.map(powerSelect).join(''):'<button type="button" disabled>'+(placed<3?'Place les 3 dés':KQ.signature(c.theme.buddy)===6?'Aucun vol à bloquer':'Aucune autre Botte jouable')+'</button>')+'</div></article></div>'+
 (ready130()&&!op?'<p class="preview130"><strong>Combinaison à revoir.</strong> Vérifie les conditions des effets choisis.</p>':'')+

 '<div class="dailyAction130"><button class="cta" id="confirm130" '+(!ready130()||pending130||!!outcome130?'disabled':'')+'>'+(pending130?'Vérification…':outcome130?(outcome130.won?'Geste validé':'Modifie ton placement'):'Valider le geste'+(paid130?' · 1 jeton':' · gratuit'))+'</button><div class="dailyTools130"><button id="hint130" aria-pressed="'+hint130+'">'+(hint130?'Masquer l’indice':'Indice')+'</button><button id="retry130">Réessayer</button></div>'+(hint130?'<p class="hint130">Le vol survient si le plus grand dé ne protège pas le Rendement. Lis la condition de ta Botte et celle du pouvoir ; plusieurs tactiques existent.</p>':'')+'</div>';
 heading130();
 if(focusSelector){const next=document.querySelector(focusSelector);(next&&!next.disabled?next:document.querySelector('[data-da]'))?.focus({preventScroll:true})}
}
function drawMissions130(){
 const m=daily.summary(state130,day130),cards=Object.entries(m.cards),buddies=Object.entries(m.buddies);
 $130('missions130').innerHTML='<h2>Missions du Club</h2><p>Solo · progression indépendante du classement.</p>'+
 m.missions.map((x,i)=>'<article class="dailyCard130 missionTile130">'+badge(x.current===x.goal)+'<div><small>'+(i===2?'CETTE SEMAINE':'AUJOURD’HUI')+'</small><h3>'+x.title+'</h3><p>'+x.desc+'</p><progress aria-label="'+x.title+'" max="'+x.goal+'" value="'+x.current+'"></progress><p>'+x.current+' / '+x.goal+(x.current===x.goal?' · Réussi ✓':'')+'</p></div></article>').join('')+
 '<article class="dailyCard130"><h3>Maîtrise des Bottes</h3><p>'+m.days+' jours réussis · '+m.guided.length+' / 3 leçons</p><div class="masteryGrid130">'+(cards.length?cards.map(([id,n])=>'<div class="masteryCard130">'+art130(id,KQ.C[id][0])+'<p><strong>'+KQ.C[id][0]+'</strong><br>'+n+' réussite'+(n>1?'s':'')+'</p></div>').join(''):'<p>Réussis un défi avec une Botte pour l’ajouter ici.</p>')+'</div><h3>Maîtrise des Buddies</h3><div class="masteryGrid130">'+(buddies.length?buddies.map(([id,n])=>'<div class="masteryCard130">'+art130('bud'+id,KQ.profile(+id).name)+'<p><strong>'+KQ.profile(+id).name+'</strong><br>'+n+' réussite'+(n>1?'s':'')+'</p></div>').join(''):'<p>Réussis un défi avec un pouvoir prêté.</p>')+'</div></article>'+
 '<article class="dailyCard130 missionTile130">'+badge(m.unlocked)+'<div><h3>Écusson de maîtrise</h3><p>'+(m.unlocked?'Décoration uniquement, aucun avantage en jeu.':'3 journées réussies ou les 3 leçons.')+'</p><button class="cta" id="equip130" '+(!m.unlocked?'disabled':'')+' aria-pressed="'+m.equipped+'">'+(m.equipped?'Retirer l’écusson':'Équiper l’écusson')+'</button></div></article>';
 heading130();
}
function moveAnimation130(before,i){
 const node=document.querySelector('[data-da="'+i+'"] .die');if(!node||reduced())return;
 const box=node.getBoundingClientRect(),x=before?before.left-box.left:0,y=before?before.top-box.top:-10;
 node.animate([{transform:'translate('+x+'px,'+y+'px) rotate(-22deg)'},{transform:'translate('+(x*.34)+'px,'+(y*.34-18)+'px) scale(1.12) rotate(8deg)',offset:.50},{transform:'scale(1.07,.91)',offset:.82},{transform:'none'}],{duration:270,easing:'ease-out'});
}
function resultAnimation130(){
 const node=document.querySelector('.outcome130');if(!node)return;
 if(node.getBoundingClientRect().bottom>innerHeight-70||node.getBoundingClientRect().top<8)node.scrollIntoView({block:'center',behavior:'instant'});
 if(reduced())return;
 node.animate([{opacity:.55,transform:'translateY(8px) scale(.97)'},{opacity:1,transform:'translateY(-2px) scale(1.01)',offset:.65},{opacity:1,transform:'none'}],{duration:310,easing:'ease-out'});
 const medal=node.querySelector('.medal');if(medal)medal.animate([{transform:'scale(.3) rotate(-30deg)',opacity:0},{transform:'scale(1.21) rotate(5deg)',opacity:1,offset:.60},{transform:'scale(1) rotate(0)'}],{duration:520,easing:'ease-out'});
 if(medal){
  const burst=document.createElement('span');burst.className='burst dailyBurst130';burst.setAttribute('aria-hidden','true');
  burst.innerHTML=Array.from({length:12},(_,i)=>'<i style="--rot:'+(i*137.5)+'deg;--delay:'+(i%3*.045)+'s;--dist:'+(25+i%4*10)+'px"></i>').join('');
  node.append(burst);setTimeout(()=>burst.remove(),1600);
 }


}

let drag130=null, suppressClick130=false;
document.querySelector('#daily130').addEventListener('pointerdown', e=>{
 const button=e.target.closest('[data-dd],[data-da]');
 if(view130!=='daily'||pending130||!button||button.disabled||!e.isPrimary)return;
 const v=button.dataset.dd!==undefined?Number(button.dataset.dd):lay130[Number(button.dataset.da)];
 if(v)drag130={v,x:e.clientX,y:e.clientY,id:e.pointerId,button};
});
document.addEventListener('pointermove',e=>{
 if(!drag130||drag130.id!==e.pointerId)return;
 if(!drag130.node&&Math.hypot(e.clientX-drag130.x,e.clientY-drag130.y)<9)return;
 if(!drag130.node){
  drag130.node=drag130.button.querySelector('.die').cloneNode(true);
  drag130.node.id='ghost';drag130.node.style.pointerEvents='none';document.body.append(drag130.node);
  try{drag130.button.setPointerCapture(e.pointerId)}catch{}
 }
 drag130.node.style.transform='translate('+e.clientX+'px,'+e.clientY+'px) translate(-50%,-70%) scale(1.12) rotate(-8deg)';
});
document.addEventListener('pointerup',e=>{
 if(!drag130||drag130.id!==e.pointerId)return;
 const drag=drag130;drag130=null;
 if(!drag.node)return;
 const drop=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-da]');
 drag.node.remove();suppressClick130=true;setTimeout(()=>{suppressClick130=false},80);
 if(drop&&!pending130){die130=drag.v;place130(Number(drop.dataset.da));}
});
document.addEventListener('pointercancel',()=>{drag130?.node?.remove();drag130=null;});
document.addEventListener('click',e=>{if(suppressClick130&&e.target.closest('#daily130')){e.preventDefault();e.stopImmediatePropagation();}},true);
function entrance130(){
 if(reduced())return;
 requestAnimationFrame(()=>{
  if(view130!=='daily')return;
  document.querySelectorAll('.dailyMaterials130 .artPreview130 img').forEach((el,i)=>el.animate([{opacity:0,transform:'translateY(12px) rotate('+((i?1:-1)*10)+'deg) scale(.93)'},{opacity:1,transform:'translateY(-2px) scale(1.02)',offset:.75},{transform:'none'}],{duration:380,delay:i*65,easing:'ease-out'}));
  document.querySelectorAll('.tray130 .die').forEach((el,i)=>el.animate([{transform:'translateY(-15px) rotate(-35deg) scale(.88)'},{transform:'translateY(2px) rotate(5deg)',offset:.72},{transform:'none'}],{duration:330,delay:i*45,easing:'ease-out'}));
 });
}

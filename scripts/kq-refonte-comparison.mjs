/** Assemble a private static comparative Gallery; only pair identical viewports. */
import { mkdir, readFile, writeFile, copyFile, cp, stat } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import sharp from "sharp";
const root=process.cwd();
const dist=resolve(process.argv[2]??'output/estran-review/site');
const manifest=JSON.parse(await readFile(resolve(process.argv[3]??'output/estran-review/comparison.json'),'utf8'));
await mkdir(join(dist,'preuves'),{recursive:true});
const h=(s='')=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const pics=[];
for(const screen of manifest.screens){
 const files=[screen.before,screen.after].map(x=>resolve(x));
 const size=await Promise.all(files.map(x=>sharp(x).metadata()));
 if(size[0].width!==size[1].width||!screen.crop&&size[0].height!==size[1].height)throw Error('Largeurs / hauteurs différentes : '+screen.name);
 await Promise.all(files.map((file,i)=>sharp(file).webp({quality:90}).toFile(join(dist,'preuves',`${screen.id}-${i===0?'avant':'apres'}.webp`))));
 pics.push({...screen,w:size[0].width,h:size[0].height,hAfter:size[1].height});
}
const scenes=pics.map(s=>`<section class="scene" id="${h(s.id)}"><header><b>${h(s.category)}</b><h2>${h(s.name)}</h2><p>${h(s.note)}</p><small>${s.crop?'Détail à '+s.w+' px de large · hauteur propre à chaque coupe':s.w+' × '+s.h+' px · même scène témoin'}</small></header><div class="pairs">${['avant','apres'].map((m,i)=>`<figure><figcaption>${i===0?'Avant':'Après'}</figcaption><a href="/preuves/${h(s.id)}-${m}.webp"><img src="/preuves/${h(s.id)}-${m}.webp" width="${s.w}" height="${i===0?s.h:s.hAfter}" loading="lazy" alt="${h(s.name)}, ${i===0?'version actuelle':'refonte'}"></a></figure>`).join('')}</div></section>`).join('');
const metrics=(manifest.metrics??[]).map(x=>`<tr><th scope="row">${h(x.name)}</th><td>${h(x.before)}</td><td>${h(x.after)}</td><td>${h(x.scope)}</td></tr>`).join('');
const sources=(manifest.movements??[]).map((clip,i)=>`<section><h3>${h(clip.title)}</h3><video controls playsinline preload="metadata" src="/preuves/mouvement-${i}.mp4"></video><p>${h(clip.note)}</p></section>`).join('');
for(const [i,clip] of (manifest.movements??[]).entries())await copyFile(resolve(clip.path),join(dist,'preuves',`mouvement-${i}.mp4`));
const style=`*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:1rem}body{margin:0;background:#f7efdb;color:#122f2c;font:clamp(1rem,1.3vw,1.14rem)/1.52 system-ui,sans-serif}.hero{position:relative;overflow:hidden;background:#142e32;color:#fff4d8;min-height:320px;display:grid;align-content:center;padding:clamp(1.3rem,6vw,5rem) max(1.25rem,calc((100vw - 1200px)/2));isolation:isolate}.hero svg{position:absolute;inset:auto 0 0 auto;width:min(69vw,900px);height:auto;opacity:.34;z-index:-1}.small,.scene b{font-size:.77rem;letter-spacing:.13em;text-transform:uppercase;font-weight:800}.hero .small{color:#edb641}h1,h2,h3,p{margin:0 0 .58em}h1{font-size:clamp(2.8rem,8vw,7.2rem);line-height:.95;max-width:11ch;letter-spacing:-.07em;margin:.23em 0}h2{font-size:clamp(1.65rem,3vw,2.7rem);line-height:1.04;letter-spacing:-.035em}h3{font-size:1.22rem}.hero p{max-width:58ch}.actions{display:flex;flex-wrap:wrap;gap:.65rem;margin-top:1.4rem}.actions a,nav a{display:inline-flex;align-items:center;min-height:44px;font-weight:730;text-decoration:none}.actions a{padding:.52rem .9rem;color:#fff4d8;border:1px solid #fff4d8;border-radius:4px 11px 3px 8px}.actions .main{background:#edb641;border-color:#edb641;color:#142e32}.actions a:active{transform:translateY(2px)}.actions a:focus-visible,nav a:focus-visible,figure a:focus-visible{outline:3px solid #c06b21;outline-offset:3px}.wrap{max-width:1200px;margin:auto;padding:clamp(1rem,4vw,2.2rem)}nav{display:flex;flex-wrap:wrap;gap:.4rem 1.15rem;border-bottom:1px solid #aeb8a2;padding:0 0 .75rem;margin-bottom:1rem}nav a{color:#07594f}.scene{border-bottom:1px solid #aeb8a2;padding:1.25rem 0 2.4rem}.scene b{color:#07594f;display:block;margin-bottom:.6em}.scene small{color:#425852}.pairs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(.65rem,2vw,1.3rem);margin-top:1rem}figure{margin:0;min-width:0}figcaption{font-size:.9rem;font-weight:760;margin-bottom:.45rem}img,video{display:block;width:100%;height:auto;background:#28445a}img{border:1px solid #737f6a}video{margin-bottom:.65rem}.metrics{overflow:auto}table{width:100%;border-collapse:collapse;font-size:.95rem;text-align:left}th,td{border-bottom:1px solid #aeb8a2;padding:.7rem;vertical-align:top}footer{margin-top:2rem;color:#425852}summary{cursor:pointer;min-height:44px}details{margin-top:1.7rem}@media(max-width:620px){.pairs{grid-template-columns:1fr}.scene{padding-bottom:1.65rem}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}.actions a:active{transform:none}}`;
const signature=`<svg viewBox="0 0 600 290" aria-hidden="true"><g fill="none" stroke="#90c1ad" stroke-width="2">${Array.from({length:11},(_,i)=>`<path d="M5 ${285-i*12}Q114 ${205-i*5} 242 ${224-i*10}T594 ${118+i*5}"/>`).join('')}<path fill="#122f2c" stroke="#edb641" d="M453 176l15-70h-4V89h14V75h7v14h12v17h-4l15 70zM471 99h20m-43 77h67"/><path stroke="#edb641" d="M499 90l64-19m-66 26l78 4"/></g></svg>`;
const nav=pics.map(s=>`<a href="#${h(s.id)}">${h(s.name)}</a>`).join('');
const render=`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Kanab Quest · Ardoise et estran</title><style>${style}</style></head><body><header class="hero">${signature}<span class="small">Kanab Quest · Refonte graphique</span><h1>Ardoise et estran</h1><p>${h(manifest.summary)}</p><div class="actions">${manifest.playable?'<a class="main" href="/arene/placard/?compact&cultures">Jouer à l’essai</a>':''}<a href="#comparaison">Comparer les rendus</a></div></header><main class="wrap" id="comparaison"><nav aria-label="Vues comparées">${nav}</nav>${scenes}${sources?'<section class="scene"><h2>En mouvement</h2>'+sources+'</section>':''}${metrics?'<section class="scene"><h2>Mesures</h2><div class="metrics"><table><thead><tr><th>Mesure</th><th>Avant</th><th>Après</th><th>Conditions</th></tr></thead><tbody>'+metrics+'</tbody></table></div></section>':''}<footer><h2>Ce que cet essai vérifie</h2><p>${h(manifest.limits)}</p><p>Partie témoin isolée. Aucun compte réel, aucune modification du site ni de la production.</p></footer></main></body></html>`;
await writeFile(join(dist,'index.html'),render);
if(manifest.playable){
 const build = resolve(root,'output/estran-review/build-apres');
 const files=await stat(build).catch(()=>null);
 if(!files)throw Error('La comparaison ne peut pas annoncer un aperçu absent.');
 await mkdir(join(dist,'arene','placard'),{recursive:true});
 await copyFile(join(build,'output','estran-review','entry.html'),join(dist,'arene','placard','index.html'));
 await cp(join(build,'assets'),join(dist,'jeu-apres','assets'),{recursive:true});
 // These are only already-public assets of the game; no merchant data or secrets.
 const allows=/\.(?:png|webp|gif|jpg|jpeg|svg|woff2|json|mp3|ogg|glb|gltf|bin|ktx2)$/i;
 for(const name of ['placard','contest','mascots','fonts','materiel-terralba']){
  await cp(join(root,'public',name),join(dist,name),{recursive:true,filter:async p=>(await stat(p)).isDirectory()||allows.test(p)});
 }
 for(const name of ['app/lottery','app/kanab-quest/stages','app/kanab-quest/dice','app/kanab-quest/care','app/kanab-quest/storage']){
  await cp(join(root,'public',name),join(dist,name),{recursive:true,filter:async p=>(await stat(p)).isDirectory()||allows.test(p)});
 }
 const buddies='app/kanab-quest/buddies';
 await mkdir(join(dist,buddies),{recursive:true});
 for(const id of ['001','002','003','004','005']){
  const name='hh2026-'+id+'-scene-v2.webp';await copyFile(join(root,'public',buddies,name),join(dist,buddies,name));
 }
 for(const name of ['cannabis-leaf.svg','sylvain.png'])await copyFile(join(root,'public',name),join(dist,name));
}
console.log(`${pics.length} paires, ${(manifest.movements??[]).length} clips ; ${dist}`);

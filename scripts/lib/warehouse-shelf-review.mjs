import {readFile, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import sharp from "sharp";

export async function writeShelfReview(output, measurements, networkProofDir) {
  const dir = resolve("specs/irrigation-nutrition/etagere");
  const image = async (name,width) => {
    const bytes=await sharp(resolve(output,name+".png")).resize({width,withoutEnlargement:true}).webp({quality:82}).toBuffer();
    return "data:image/webp;base64,"+bytes.toString("base64");
  };
  const storyboard=(await readFile(resolve(dir,"storyboard.webp"))).toString("base64");
  const steps=[
    ["choisir","Choisir","Les produits reposent sur une seule planche sous la scène. Les familles permettent de retrouver les produits de la réserve."],
    ["cibler","Cibler","Le flacon suit le pointeur. Le repère indique la culture visée et le dépôt ouvre sa préparation."],
    ["regler","Régler","Le devis de la culture ouest affiche le volume d’eau et le prélèvement pour deux doses de jeu. Le paiement immédiat est nul."],
    ["suivre","Suivre","Après annulation du premier devis, le second essai engage un apport manuel sur la culture ouest. Le repère suit le déplacement et le travail acceptés par le serveur."],
  ];
  const figures=[];
  for(const [key,title,note] of steps) figures.push(`<figure><img alt="Capture du jeu, étape ${title}" src="${await image(key+"-1440",1200)}"><figcaption><b>${title}</b> ${note}</figcaption></figure>`);
  const frames=await Promise.all(["choisir","trajet","cibler","regler"].map(name=>image(name+"-1440",900)));
  const mobile=[];
  for(const width of [320,390,844]) if(measurements.some(m=>m.width===width)) {
    mobile.push(`<figure><img alt="Devis à ${width} pixels de large" src="${await image("regler-"+width,width)}"><figcaption>${width} px · tactile émulé</figcaption></figure>`);
  }
  let network="";
  if(networkProofDir) {
    const bytes=await sharp(resolve(networkProofDir,"distribution-1440.png")).resize({width:1150}).webp({quality:82}).toBuffer();
    network=`<h2>Passage par la centrale</h2><figure><img alt="Intervention sur le réseau de la culture est" src="data:image/webp;base64,${bytes.toString("base64")}"><figcaption>La zone est est équipée et raccordée. Le devis de nutrition porte sur 6 L et 0 € avec une sélection initiale vide. L’essai distinct de distribution d’eau fait passer la cuve de 60 à 54 L. Le registre confirme 6 L servis à l’est.</figcaption></figure>`;
  }
  await writeFile(resolve(dir,"revue.html"),`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nutrition et soins · Revue de l’entrepôt</title><style>
  *{box-sizing:border-box}body{margin:0 auto;padding:clamp(16px,4vw,48px);max-width:1380px;background:#fff3db;color:#18362e;font:16px/1.5 system-ui,sans-serif}
  h1,h2{font-family:Georgia,serif;line-height:1.15}figure{margin:0 0 1.5rem}figcaption{padding:.35rem 0}img{display:block;width:100%;height:auto;border-radius:4px}p{max-width:80ch}.grid,.mobile{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1.2rem}.mobile{grid-template-columns:1fr 1.2fr 2fr;align-items:start}
  button{font:inherit;color:#fff;background:#204f3c;padding:.65rem 1rem;margin:.5rem .3rem .5rem 0;border-radius:5px;border:0}button:focus-visible{outline:3px solid #ad6300;outline-offset:2px}
  @media(max-width:750px){.grid,.mobile{grid-template-columns:1fr}.mobile figure{max-width:100%}}
  </style><main><h1>Nutrition et soins dans l’entrepôt</h1><p>Un produit de la réserve, une culture cible et un devis avant l’intervention.</p>
  <h2>Storyboard d’intention</h2><figure><img alt="Quatre vues illustrées de l’étagère et d’un apport localisé" src="data:image/webp;base64,${storyboard}"><figcaption>Adaptation ImageGen du storyboard fourni. Les quantités illustrées sont des exemples de présentation.</figcaption></figure>
  <h2>Dans le jeu</h2><p>Profil fictif de deux cultures en sol vivant. Les captures utilisent le plan, la caméra et les modèles Three.js du jeu. Le devis et la mission de nutrition proviennent du registre PostgreSQL local PGlite.</p><div class="grid">${figures.join("")}</div>
  <h2>Le geste à la souris</h2><p>Séquence de quatre captures du même glisser-déposer. La lecture se lance à la demande.</p><img id="film" alt="Image du parcours de glisser-déposer"><button type="button" id="lecture">Lire la séquence</button><button type="button" id="suivant">Image suivante</button><span id="position" aria-live="polite"></span>
  <h2>Sur téléphone</h2><div class="mobile">${mobile.join("")}</div>${network}<p>Contrôles automatisés dans Chrome, à la souris, au clavier et au tactile émulé. L’essai par un joueur sur téléphone physique reste à réaliser.</p></main>
  <script>const frames=${JSON.stringify(frames)},film=document.querySelector('#film'),position=document.querySelector('#position'),play=document.querySelector('#lecture');let index=0,timer;
  function show(n){index=n;film.src=frames[n];position.textContent=(n+1)+' / '+frames.length}
  function stop(){clearInterval(timer);timer=null;play.textContent='Lire la séquence'}
  play.onclick=()=>{if(timer){stop();return}show(0);play.textContent='Pause';timer=setInterval(()=>{if(index===frames.length-1)stop();else show(index+1)},650)};
  document.querySelector('#suivant').onclick=()=>{stop();show((index+1)%frames.length)};show(0)</script></html>`);
}

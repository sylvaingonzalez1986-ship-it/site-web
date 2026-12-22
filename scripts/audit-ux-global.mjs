/** Isolated real components, simulated navigation/account/CMS data. Never sends backend writes. */
import { createServer } from 'vite';
import ts from 'typescript';
import tailwindcss from '@tailwindcss/postcss';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const output = resolve(root, 'output/ux-implementation/global');
const port = 3266;
const modules = {
  'global-preview.tsx': `
    import React from 'react'; import {createRoot} from 'react-dom/client'; import '/src/app/globals.css';
    import {Navbar} from '/src/components/Navbar'; import {Footer} from '/src/components/Footer';
    import {CookieConsentProvider} from '/src/components/cookies/CookieConsentProvider';
    import {AccountLoginForm} from '/src/components/account/AccountLoginForm';
    import {AccountRegisterForm} from '/src/components/account/AccountRegisterForm';
    import {PasswordResetRequestForm} from '/src/components/account/PasswordResetRequestForm';
    import {ResetPasswordForm} from '/src/components/account/ResetPasswordForm';
    import Policy from '/src/app/politique-cookies/page';
    import {usePathname} from 'next/navigation';
    function Preview(){const path=usePathname();const [other,setOther]=React.useState(false);
      let content=path==='/politique-cookies'?<Policy/>:path.startsWith('/compte')?<section className="section-band account-page bg-cream pt-36"><div className="retro-container max-w-xl"><div className="cartoon-border bg-cream p-8"><h1 className="section-title">{path.includes('inscription')?'Créer un compte':path.includes('mot-de-passe')?'Mot de passe':'Connexion'}</h1>{path.includes('inscription')?<AccountRegisterForm nextUrl="/profil"/>:path.includes('reinitialiser')?<ResetPasswordForm nextUrl="/profil"/>:path.includes('oublie')?<PasswordResetRequestForm nextUrl="/profil"/>:<AccountLoginForm nextUrl="/profil"/>}</div></div></section>:<section style={{padding:'150px 24px 100px',minHeight:900}}><h1>Le marché de démonstration</h1><label htmlFor="newsletter">E-mail newsletter</label><input id="newsletter" type="email"/><button type="button" id="other-open" onClick={()=>setOther(true)}>Autre fenêtre</button>{other&&<div role="dialog" aria-modal="true" style={{position:'fixed',inset:30,zIndex:100,background:'white'}}><h2>Fenêtre en cours</h2><button id="other-close" onClick={()=>setOther(false)}>Fermer cette fenêtre</button></div>}</section>;
      return <CookieConsentProvider><a href="#main-content" className="site-skip-link">Aller au contenu</a><Navbar/><main id="main-content" data-preview-path={path} tabIndex={-1}>{content}</main><Footer/></CookieConsentProvider>;
    }
    createRoot(document.getElementById('root')).render(<Preview/>);
  `,
  'preview-cart': `import {buildEmptyLoyaltySummary} from '/src/lib/loyalty';const loyalty=buildEmptyLoyaltySummary();export const useCart=()=>({user:location.search.includes('member')?{id:'preview',firstName:'Camille',email:'player@example.test',contestBetaEnabled:true}:null,loyalty,totalItems:3,hasWelcomePack:true,sessionLoading:false,setUser:()=>{}});`,
  'preview-pages': `const pages=Array.from({length:7},(_,i)=>({slug:'page-'+i,title:'Une histoire de chanvre et de producteurs bretons '+i,navLabel:'',footerLabel:'',showInNav:true,showInFooter:false,position:i}));export const useCmsPages=()=>({pages});`,
  'preview-store': `const store={products:[{id:'demo-product',name:'Produit de démonstration',category:'accessoires',price:12,description:'Une fiche fictive pour vérifier les nouveaux produits sans achat.',image:'/mascots/boutique-market.png',featuredInPopup:true}],updatedAt:'fixture-global-v1',content:{footer:{copyright:'Démonstration locale',legalLabel:'Mentions légales',privacyLabel:'Confidentialité'}}};export const useCmsStore=()=>({store,loading:false});`,
  'preview-drawer': `import React from 'react';export function CartDrawer({open,onClose}){return open?React.createElement('div',{role:'dialog','aria-modal':true,style:{position:'fixed',inset:20,zIndex:100,background:'white'}},React.createElement('button',{onClick:onClose},'Fermer le panier')):null}`,
  'preview-cms-static': `export const buildCmsStaticPageMetadata=()=>({});`,
  'next/image': `import React from 'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}) {return React.createElement('img',{...props,src:typeof src==='string'?src:src.src,style:{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}})}`,
  'next/link': `import React from 'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,onClick,onNavigate,...props}){return React.createElement('a',{...props,onClick:e=>{onClick?.(e);if(!e.defaultPrevented&&typeof props.href==='string'&&props.href.startsWith('/')){e.preventDefault();history[replace?'replaceState':'pushState']({},'',props.href);window.dispatchEvent(new PopStateEvent('popstate'));window.scrollTo(0,0);}}})}`,
  'next/dynamic': `import React from 'react';export default function dynamic(loader){const Component=React.lazy(()=>loader().then(m=>({default:m.default||m})));return props=>React.createElement(React.Suspense,{fallback:null},React.createElement(Component,props))}`,
  'next/navigation': `import {useSyncExternalStore} from 'react';const subscribe=fn=>{window.addEventListener('popstate',fn);return()=>window.removeEventListener('popstate',fn)};export const usePathname=()=>useSyncExternalStore(subscribe,()=>location.pathname);export const useSearchParams=()=>new URLSearchParams(location.search);const router={push:url=>{history.pushState({},'',url);window.dispatchEvent(new PopStateEvent('popstate'))},replace:url=>{history.replaceState(history.state,'',url);window.dispatchEvent(new PopStateEvent('popstate'))},refresh:()=>{},back:()=>history.back()};export const useRouter=()=>router;`,
};
const server = await createServer({configFile:false,envDir:false,root,cacheDir:resolve(output,'vite-cache'),define:{'process.env.NEXT_PUBLIC_CONTEST_BETA_ACCESS_ENABLED':'"false"'},optimizeDeps:{noDiscovery:true,include:['react','react-dom','react-dom/client','react/jsx-runtime','react/jsx-dev-runtime','lucide-react']},publicDir:resolve(root,'public'),esbuild:{jsx:'automatic'},resolve:{dedupe:['react','react-dom'],alias:{'@':resolve(root,'src')}},css:{postcss:{plugins:[tailwindcss({base:root})]}},plugins:[{
  name:'isolated-global',enforce:'pre',
  resolveId(id){for(const [suffix,stub] of [['/hooks/useCmsPages','preview-pages'],['/hooks/useCmsStore','preview-store'],['/components/CartDrawer','preview-drawer'],['/context/CartContext','preview-cart'],['/lib/cms-static-pages','preview-cms-static']])if(id.endsWith(suffix))return '\0'+stub;if(id in modules)return '\0'+id;},
  load(id){if(id==='\0global-preview.tsx')return ts.transpileModule(modules['global-preview.tsx'],{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ESNext}}).outputText;if(id.startsWith('\0'))return modules[id.slice(1)];},
  configureServer(vite){vite.middlewares.use((req,res,next)=>{if(!['/','/boutique','/boutique/fleurs-cbd','/boutique/accessoires-cbd/demo-product','/blog','/politique-cookies','/compte/connexion','/compte/inscription','/compte/mot-de-passe-oublie','/compte/reinitialiser-mot-de-passe'].includes(req.url?.split('?')[0]))return next();res.setHeader('Content-Type','text/html');res.end(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Validation UX globale</title><style>@font-face{font-family:Display;src:url('/src/app/fonts/BarlowCondensed-Latin-Black.woff2');font-weight:900}@font-face{font-family:Body;src:url('/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2');font-weight:300 700}:root{--font-display:Display;--font-body:Body;--font-sans:Body}body{margin:0}</style><div id="root"></div><script type="module" src="/@id/__x00__global-preview.tsx"></script></html>`);});}
}],server:{host:'127.0.0.1',port,strictPort:true,hmr:false,watch:{ignored:['**/output/**','**/.next/**']}}});
let browser; const errors=[];const results=[];let failApi=false;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const record=(test,data={})=>{results.push({test,passed:true,...data});console.log('PASS',test)};
try {
  await mkdir(output,{recursive:true});await server.listen();browser=await puppeteer.launch({executablePath:Launcher.getInstallations()[0],headless:true,args:['--no-sandbox','--disable-gpu']});
  const page=await browser.newPage();page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});page.on('console',message=>{if(message.type()==='error')console.error('BROWSER',message.text())});await page.setRequestInterception(true);
  page.on('request',request=>{const url=new URL(request.url());if(url.pathname.startsWith('/api/')){if(failApi)return void request.abort('failed');return void request.respond({status:200,contentType:'application/json',body:JSON.stringify({email:'camille@example.test',message:'E-mail envoyé',user:{id:'fixture'}})});}void(url.protocol==='data:'||(url.hostname==='127.0.0.1'&&url.port===String(port))?request.continue():request.abort());});
  const go=async path=>{await page.goto(`http://127.0.0.1:${port}${path}`,{waitUntil:'networkidle0',timeout:60000});};
  const navigate=async path=>{
    await page.evaluate(path=>{history.pushState({},'',path);window.dispatchEvent(new PopStateEvent('popstate'));},path);
    await page.waitForFunction(path=>document.querySelector('#main-content')?.getAttribute('data-preview-path')===path,{},path);
  };
  const byText=async text=>page.evaluate(text=>{const item=[...document.querySelectorAll('button,a,summary')].find(e=>e.textContent.trim()===text);if(!item)throw Error('Missing: '+text);item.click()},text);
  await page.setViewport({width:390,height:844});await go('/boutique');await page.waitForSelector('[role="dialog"]');await pause(2600);assert.equal(await page.$eval('[role="dialog"] h2',e=>e.textContent),'Des cookies sans cachotterie.');assert.equal(await page.$$eval('[role="dialog"]',e=>e.length),1);record('Consentement seul à l’ouverture du marché');
  await byText('Lire la politique cookies');await page.waitForSelector('h1');assert.equal(await page.$('[role="dialog"]'),null);assert.match(await page.$eval('h1',e=>e.textContent),/POLITIQUE/);await byText('Gérer mes cookies');await page.waitForSelector('[role="dialog"]');await page.click('[aria-label="Fermer les preferences cookies"]');assert.equal(await page.$('[role="dialog"]'),null);await page.screenshot({path:resolve(output,'cookies-policy-390.png')});record('Politique lisible sans consentement et préférences réouvrables/fermables');
  await go('/');await byText('Tout refuser');
  for(const path of ['/','/boutique/fleurs-cbd','/boutique/accessoires-cbd/demo-product','/blog']){
    if(path!=='/')await go(path);
    await pause(2800);assert.equal(await page.$('[data-app-dialog]'),null);record('Nouveautés absentes hors entrée du marché : '+path);
  }
  await navigate('/boutique');await pause(2800);
  assert.equal(await page.$('[data-app-dialog]'),null);
  assert.notEqual(await page.evaluate(()=>document.body.style.overflow),'hidden');
  record('Entrée dans le marché sans fenêtre de nouveautés ni blocage du défilement');
  await page.focus('#newsletter');await page.click('#other-open');await pause(2600);
  assert.equal(await page.$$eval('[role="dialog"]',e=>e.length),1);
  await page.click('#other-close');await navigate('/blog');await navigate('/boutique');await pause(2800);
  assert.equal(await page.$('[data-app-dialog]'),null);record('Revenir au marché ne déclenche aucune fenêtre');
  for(const [width,height] of [[320,568],[390,844],[844,390],[768,900],[1024,900],[1440,900]]){
    await page.setViewport({width,height});await go('/compte/connexion');await pause(width===320?2500:100);assert.equal(await page.$('[role="dialog"]'),null);assert.equal(await page.$eval('input[name="email"]',e=>e.labels.length),1);await page.type('input[name="password"]','UnMotDePasse');await page.click('[aria-label="Afficher le mot de passe"]');assert.equal(await page.$eval('input[name="password"]',e=>e.type),'text');
    const metrics=await page.evaluate(()=>{const h=document.querySelector('header[data-tutorial="navbar"]').getBoundingClientRect(),title=document.querySelector('h1').getBoundingClientRect(),form=document.querySelector('form').getBoundingClientRect();return{overflow:document.documentElement.scrollWidth>innerWidth+1,titleVisible:title.top>=h.bottom,formFits:form.right<=innerWidth+1,font:getComputedStyle(document.querySelector('input')).fontSize}});assert.equal(metrics.overflow,false);assert(metrics.titleVisible);assert(metrics.formFits);assert.equal(metrics.font,'16px');
    if(width>=768){const active=await page.$eval('nav[aria-label="Navigation principale"] [aria-current="page"]',e=>({text:e.textContent,size:getComputedStyle(e).fontSize,height:e.getBoundingClientRect().height}));assert.equal(active.text,'Compte');assert(parseFloat(active.size)>=12);assert(active.height>=44);await page.click('nav details summary');assert.equal(await page.$$eval('nav details a',e=>e.length),8);await page.keyboard.press('Escape');assert.equal(await page.$('nav details[open]'),null);}
    await page.screenshot({path:resolve(output,`login-${width}x${height}.png`)});record('Connexion responsive '+width+'x'+height,metrics);
  }
  await page.setViewport({width:390,height:844});await go('/compte/inscription');assert.equal(await page.$eval('details.account-optional-fields',e=>e.open),false);assert(await page.$$eval('form input',nodes=>nodes.every(e=>e.labels.length>0)));await page.click('details.account-optional-fields summary');assert.equal(await page.$eval('[name="tel"]',e=>e.type),'tel');assert.equal(await page.$eval('[name="postal-code"]',e=>e.inputMode),'numeric');await page.screenshot({path:resolve(output,'register-390.png'),fullPage:true});record('Inscription libellés persistants, livraison repliée, claviers adaptés');
  await page.type('[name="given-name"]','Camille');await page.type('[name="family-name"]','Exemple');await page.$eval('[name="bday"]',e=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;setter.call(e,'1990-01-01');e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))});await page.type('[name="email"]','camille@example.test');await page.type('[name="password"]','UnMotDePasse');await page.click('button[type="submit"]');await page.waitForSelector('[role="status"]');assert.equal(await page.$('form'),null);record('Confirmation inscription remplace formulaire et évite double soumission');
  failApi=true;await go('/compte/mot-de-passe-oublie');await page.type('input','camille@example.test');await page.click('button[type="submit"]');await page.waitForSelector('[role="alert"]');assert.match(await page.$eval('[role="alert"]',e=>e.textContent),/connexion/);assert.equal(await page.$eval('input',e=>e.value),'camille@example.test');assert.equal(await page.$eval('button[type="submit"]',e=>e.disabled),false);record('Récupération erreur réseau et adresse conservée');
  await go('/compte/reinitialiser-mot-de-passe?type=recovery&token_hash=fixture');await page.waitForSelector('form');await page.type('[name="password"]','UnMotDePasse');await page.type('[name="password-confirmation"]','UnMotDePasse');await page.click('button[type="submit"]');await page.waitForSelector('[role="alert"]');assert.match(await page.$eval('[role="alert"]',e=>e.textContent),/connexion/);assert.equal(await page.$eval('button[type="submit"]',e=>e.disabled),false);record('Réinitialisation erreur réseau exploitable');failApi=false;
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);await go('/');assert.equal(await page.$eval('.announcement-banner__track',e=>getComputedStyle(e).animationName),'none');await page.focus('.site-skip-link');await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.id),'main-content');record('Mouvement réduit et lien évitement');
  await byText('Gérer mes cookies');await page.waitForSelector('[role="dialog"]');await page.click('[aria-label="Fermer les preferences cookies"]');record('Bouton footer ouvre préférences après consentement');
  assert.deepEqual(errors,[]);await writeFile(resolve(output,'report.json'),JSON.stringify({results,errors,scope:'Real local components and CSS; fixture CMS, navigation adapter and mocked account requests. No backend writes.'},null,2));console.log('Global UX checks passed:',results.length);
}finally{await browser?.close();await server.close();}

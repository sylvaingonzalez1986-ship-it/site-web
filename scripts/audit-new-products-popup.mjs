/** Product cards replace the automatic popup. Real components with isolated CMS and cart fixtures. No backend calls. */
import { createServer } from 'vite';
import ts from 'typescript';
import tailwindcss from '@tailwindcss/postcss';
import { Launcher } from 'chrome-launcher';
import puppeteer from 'puppeteer-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const output = resolve(root, 'output/new-products-popup');
const port = 3277;
const products = [
  { id: 'fleur-demo', badge: 'Nouveauté', promoPercent: 50, originalPrice: 25, analysisPdf: '/demo.pdf', name: 'Fleur bretonne de démonstration', category: 'fleurs', cultureMode: 'indoor', price: 12.5, image: '/product_flower.jpg' },
  { id: 'resine-demo', images: ['/product_resin.jpg', '/product_flower.jpg'], bonusPoints: 5, name: 'Résine du marché', category: 'resines', price: 8.9, image: '/product_resin.jpg' },
  { id: 'tisane-demo', name: 'Tisane des longues soirées', category: 'alimentaire', price: 14, image: '/product_tea.jpg' },
  { id: 'accessoire-demo', name: 'Accessoire au nom particulièrement long pour vérifier sa lisibilité', category: 'accessoires', price: 1234.56, image: '/mascots/boutique-market.png' },
].map(product => ({ ...product, featuredInPopup: true, description: 'Description de démonstration pour vérifier le texte, le prix et le bouton sans données de production.' }));
const modules = {
  'popup-preview.tsx': `
    import React from 'react'; import {createRoot} from 'react-dom/client';
    import '/src/app/globals.css'; import '/src/app/site-ui-preview.css';
    import "/src/components/site-preview/quartier-commerce.css";
    import {ProductCard} from '/src/components/ProductCard';
    import {SiteUiMaterials} from '/src/components/site-preview/SiteUiMaterials';
    const products = ${JSON.stringify(products)};
    const producer = {name:'Ferme de démonstration', department:'Morbihan', region:'Bretagne', image:'/product_flower.jpg'};
    const surface = new URLSearchParams(location.search).get('surface') || 'market';
    const origin = {surface, selection:surface === 'region' ? 'regions' : surface === 'home' ? 'featured' : 'all'};
    function Preview() {
      return <><SiteUiMaterials/><main className="retro-container grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {[...products, {...products[2],id:'ordinary',featuredInPopup:false}].map(product =>
          <ProductCard key={product.id} product={product} producer={producer} origin={origin}
            onShowProducer={surface==='market' ? () => {window.__producerId=product.id} : undefined}
            compactMarket={surface === 'market' || surface === 'home'} />)}
      </main></>;
    }
    createRoot(document.getElementById('root')).render(<React.StrictMode><Preview/></React.StrictMode>);
  `,
  'preview-cart': `export const useCart=()=>({cartLoading:false,addToCart:(product)=>{window.__cartProduct=product.id;return {ok:true}}})`,
  'next/dynamic': `import React from 'react';export default function dynamic(loader){const Component=React.lazy(()=>loader().then(m=>({default:m.default||m})));return props=>React.createElement(React.Suspense,{fallback:null},React.createElement(Component,props))}`,
  'preview-navigation': `export {useRouter} from 'next/navigation';export const NavigationPending=()=>null;`,
  'next/image': `import React from 'react';export default function Image({src,fill,priority,preload,fetchPriority,unoptimized,loader,quality,placeholder,blurDataURL,...props}){return React.createElement('img',{...props,src:typeof src==='string'?src:src.src,style:{...(fill?{position:'absolute',inset:0,width:'100%',height:'100%'}:{}),...props.style}})}`,
  'next/link': `import React from 'react';export const useLinkStatus=()=>({pending:false});export default function Link({prefetch,scroll,replace,onNavigate,...props}){return React.createElement('a',props)}`,
  'next/navigation': `export const usePathname=()=>location.pathname;export const useSearchParams=()=>new URLSearchParams(location.search);export const useRouter=()=>({push(){}});`,
};
const server = await createServer({
  configFile: false, envDir: false, root, cacheDir: resolve(output, 'vite-cache'),
  optimizeDeps: { noDiscovery: true, include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'lucide-react'] },
  publicDir: resolve(root, 'public'), esbuild: { jsx: 'automatic' },
  resolve: { dedupe: ['react', 'react-dom'], alias: { '@': resolve(root, 'src') } },
  css: { postcss: { plugins: [tailwindcss({ base: root })] } },
  plugins: [{
    name: 'isolated-new-products-popup', enforce: 'pre',
    resolveId(id) {
      for (const [suffix, stub] of [['/context/CartContext', 'preview-cart'], ['/NavigationFeedback', 'preview-navigation']]) if (id.endsWith(suffix)) return '\0' + stub;
      if (id in modules) return '\0' + id;
    },
    load(id) {
      if (id === '\0popup-preview.tsx') return ts.transpileModule(modules['popup-preview.tsx'], { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext } }).outputText;
      if (id.startsWith('\0')) return modules[id.slice(1)];
    },
    configureServer(vite) {
      vite.middlewares.use((req, res, next) => {
        if (!['/boutique'].includes(req.url?.split('?')[0])) return next();
        res.setHeader('Content-Type', 'text/html');
        res.end(`<!doctype html><html lang="fr" data-site-ui="quartier"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Audit nouveautés du marché</title><style>@font-face{font-family:Display;src:url('/src/app/fonts/BarlowCondensed-Latin-Black.woff2');font-weight:900}@font-face{font-family:Body;src:url('/src/app/fonts/SpaceGrotesk-Latin-Variable.woff2');font-weight:300 700}:root{--font-display:Display;--font-body:Body;--font-sans:Body}body{margin:0}</style><div id="root"></div><script type="module" src="/@id/__x00__popup-preview.tsx"></script></html>`);
      });
    },
  }],
  server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: { ignored: ['**/output/**', '**/.next/**'] } },
});

let browser;
const results = [], errors = [];
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const record = (test, data = {}) => { results.push({ test, passed: true, ...data }); console.log('PASS', test); };
const badge = '[data-market-new-arrival]';
try {
  await mkdir(output, { recursive: true }); await server.listen();
  browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || Launcher.getInstallations()[0], headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
  await page.setRequestInterception(true);
  page.on('request', request => {
    const url = new URL(request.url());
    void (url.protocol === 'data:' || (url.hostname === '127.0.0.1' && url.port === String(port) && !url.pathname.startsWith('/api/')) ? request.continue() : request.abort());
  });
  async function visit(surface) {
    await page.goto(`http://127.0.0.1:${port}/boutique?surface=${surface}`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('article.product-card', { timeout: 8000 });
    await page.evaluate(() => document.fonts.ready);
  }
  await visit('market');
  await pause(2500);
  assert.equal(await page.$('[data-new-products-popup]'), null);
  assert.deepEqual(await page.$$eval(badge, items => items.map(el => el.closest('article').dataset.shopProductId)), products.map(p => p.id));
  assert.equal(await page.$$eval('article:first-child span', items => items.filter(el => el.textContent === 'Nouveauté').length), 1);
  assert(await page.$('article:first-child .promo-banner'));
  assert(await page.$('article:first-child [data-ui-commerce="analysis-control"]'));
  assert(await page.$('article:nth-child(2) [aria-label="Photo suivante"]'));
  record('Sélection du CMS, absence de doublon et maintien des commandes produit');
  for (const [width, height] of [[320, 568], [390, 844], [768, 900], [1440, 900]]) {
    await page.setViewport({ width, height });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const layout = await page.$$eval(badge, labels => labels.every(label => {
      const card = label.closest('article');
      const box = label.getBoundingClientRect();
      const bounds = card.getBoundingClientRect();
      if (box.width <= 0 || box.left < bounds.left || box.right > bounds.right) return false;
      return [...card.querySelectorAll('button,a,[data-product-photo],.promo-banner')].every(control => {
        const rect = control.getBoundingClientRect();
        return rect.bottom <= box.top || rect.top >= box.bottom || rect.right <= box.left || rect.left >= box.right;
      });
    }));
    assert(layout, 'Badge hors cadre ou en collision à ' + width + ' px');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({path:resolve(output,`market-${width}.png`),fullPage:true});
    record('Badges lisibles à ' + width + ' px');
  }
  const producer = 'article:first-child [aria-label="Découvrir Ferme de démonstration"]';
  await page.focus(producer); await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => window.__producerId), products[0].id);
  assert.equal(await page.$eval(producer, el => document.getElementById(el.getAttribute('aria-describedby'))?.textContent), 'Morbihan, Bretagne');
  await page.click('article:first-child [data-product-image-zoom]');
  await page.waitForSelector('[data-product-image-dialog][open]');
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-product-image-dialog]', {hidden:true});
  await page.click('article:first-child button[data-ui-commerce="primary"]');
  assert.equal(await page.evaluate(() => window.__cartProduct), products[0].id);
  record('Producteur au clavier, zoom et panier fictif');
  for (const surface of ['region', 'home', 'category']) {
    await visit(surface);
    assert.equal((await page.$$(badge)).length, surface === 'region' ? products.length : 0);
  }
  record('Badges limités au marché et à sa sélection régionale');
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, 'report.json'), JSON.stringify({ results, errors }, null, 2));
} finally {
  await browser?.close();
  await server.close();
}

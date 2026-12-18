/** Local smoke/visual inspection for the production taller geometry. No network APIs. */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "vite";
import puppeteer from "puppeteer-core";

const repository = resolve(process.argv[2] ?? ".");
const output = resolve(process.argv[3] ?? "output/atelier-art");
await mkdir(output, { recursive: true });

const markup = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Atelier · vérification 3D</title><style>*{box-sizing:border-box}body{margin:0;background:#f7edd1;color:#153429;font:16px sans-serif}h1{font-size:20px;margin:12px}
canvas{display:block;width:100%;height:220px}#trim{height:310px}#shelf{position:relative}#track{position:absolute;inset:0;display:grid;grid-template-columns:repeat(4,1fr)}
button{align-self:end;height:35px;background:#f7edd1;color:#153429;font-size:11px}button[aria-pressed=true]{background:#e5b648}</style>
<h1>Atelier de manucure</h1><canvas id="trim"></canvas><h1>Étagère des soins</h1><div id="shelf"><canvas id="products"></canvas><div id="track"></div></div>
<script type="module" src="/atelier-fixture.js"></script>`;

const fixture = `
import {createKqTrimRoomRenderer} from "/src/components/placard/KqTrimRoomRenderer.ts";
import {mountCareShelfScene} from "/src/components/placard/KqCareShelfScene.ts";
const trim = createKqTrimRoomRenderer(document.querySelector("#trim"),()=>document.body.dataset.lost="true");
trim.update([{id:"a",mode:"manual",working:false},{id:"b",mode:"machine",working:false}],false);
const items = ["jug","bottle","bag","box"].map((shape,index)=>({id:"FIXTURE-"+index,name:["Bidon","Flacon","Sac","Boîte"][index],family:"Substrats",shape}));
const track = document.querySelector("#track");
for (const item of items) {
  const b=document.createElement("button");
  b.innerText=item.name;b.dataset.careProduct=item.id;b.ariaPressed="false";
  b.onclick=()=>{ for(const child of track.children) child.ariaPressed=String(child===b); };
  track.append(b);
}
const shelf=mountCareShelfScene(document.querySelector("#products"),track,items);
if (!shelf) throw Error("WebGL requis");
window.addEventListener("pagehide",()=>{shelf.cleanup();trim.dispose()},{once:true});
`;

const server = await createServer({root: repository, configFile: false, publicDir:false,
  cacheDir: resolve(output,".vite"), resolve:{alias:{"@":resolve(repository,"src")}},
  plugins:[{name:"atelier-render",enforce:"pre",
    configureServer(vite){vite.middlewares.use((req,res,next)=>{
      if(req.url!=="/")return next();res.setHeader("Content-Type","text/html");res.end(markup);
    });},
    resolveId(id){return id==="/atelier-fixture.js"?"\0/atelier-fixture.js":null;},
    load(id){return id==="\0/atelier-fixture.js"?fixture:null;},
  }], server:{port:0,watch:null,hmr:false,host:"127.0.0.1"}});
let browser;
try {
  await server.listen();
  assert(process.env.CHROME_PATH, "CHROME_PATH manquant");
  browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,args:["--no-sandbox","--disable-dev-shm-usage","--enable-unsafe-swiftshader","--use-angle=swiftshader"]});
  for (const width of [320,390]) {
    const page=await browser.newPage(), errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.setViewport({width,height:844,hasTouch:true,isMobile:true});
    await page.goto(server.resolvedUrls.local[0],{waitUntil:"domcontentloaded"});
    await page.waitForSelector("#products[data-ready=true]");
    await page.waitForFunction(()=>document.querySelector("#trim").width===window.innerWidth);
    await page.screenshot({path:resolve(output,`atelier-${width}.png`)});
    await page.tap('button[data-care-product="FIXTURE-2"]');
    assert.equal(await page.$eval('button[data-care-product="FIXTURE-2"]',b=>b.ariaPressed),"true");
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally { await browser?.close(); await server.close(); }

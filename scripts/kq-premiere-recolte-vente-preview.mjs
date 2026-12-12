/** Export the real Commerce UI with an in-memory sale, never using a live account. */
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { build, transformWithOxc } from "vite";

const root = process.cwd();
const buildEntry = resolve("output/premiere-recolte-commerce-src");
const output = resolve(process.argv[2] ?? "output/premiere-recolte-commerce");
const audit = await readFile("scripts/audit-commerce-receipt-bed.mjs", "utf8");
const literal = audit.slice(audit.indexOf("const modules = {"), audit.indexOf("const server=await"));
assert(literal.includes("initialReceipt={{action:'sell'") && literal.includes("createKqOperationsLesson"));
const modules = Function(literal + "\nreturn modules")();
modules.entry = modules.entry.replaceAll("'/src/", "'@/").replace("let scenario='empty'", "let scenario='sale'")
  .replace("import {KqMarketHub}", "import {KqStaffRecoveryProvider} from '@/components/placard/KqStaffRecoveryContext';\nimport {KqMarketHub}")
  .replace("<KqTutorialApiProvider api=", "<KqStaffRecoveryProvider ownerId='00000000-0000-4000-8000-000000000033'><KqTutorialApiProvider api=")
  .replace("</KqTutorialApiProvider>;", "</KqTutorialApiProvider></KqStaffRecoveryProvider>;")
  .replace("return realFetch(input,init);", `const url=new URL(String(input),location.origin);
 if (url.origin!==location.origin || url.pathname.startsWith('/api/')) return Response.json({error:'Cette action ne fait pas partie de la recette.'},{status:403});
 return realFetch(input,init);`)
  // The lesson uses a frozen game clock while the authenticated UI compares
  // quote expiry with the wall clock. Translate just the wire-format deadline.
  .replace("const api=createKqTutorialApi", "const quoteTokens=new Map();const api=createKqTutorialApi")
  .replace("try{const result=applyKqOperationsRequest", `if(body?.action==='sell') body.quoteId=quoteTokens.get(body.quoteId)??body.quoteId;
 try{const result=applyKqOperationsRequest`)
  .replace("const payload=result.payload;", `const payload=result.payload;
  if(body?.action==='quote' && payload?.expiresAt){
   const token=crypto.randomUUID();quoteTokens.set(token,payload.quoteId);payload.quoteId=token;
   payload.expiresAt=new Date(Date.now()+600000).toISOString();
  }`)
  .replace("initialReceipt={{action:", "initialReceipt={new URLSearchParams(location.search).has('vendre')?undefined:{action:");
await mkdir(buildEntry, {recursive:true});
await writeFile(resolve(buildEntry,"index.html"), `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kanab Quest · La vente</title>
<style>:root{--font-display:Impact;--font-body:system-ui;--font-sans:system-ui}body{margin:0}.recette{font:600 .85rem system-ui;display:flex;flex-wrap:wrap;gap:.45rem 1rem;align-items:center;background:#113535;color:#fff4d8;padding:.6rem 1rem}.recette a{color:inherit;text-underline-offset:.2rem}.recette span{margin-inline-end:auto}</style></head>
<body><nav class="recette" aria-label="Scénarios de recette"><a href="../">Tous les essais</a><span>Partie témoin · euros de jeu · aucune écriture réelle</span><a href="?vendre">Faire une vente</a><a href="./">Voir un reçu</a></nav>
<div id="root" data-kq-skin="estran"></div><script type="module" src="./entry.js"></script>
<script>
document.addEventListener('click',event=>{const a=event.target.closest('a[href^="/arene/placard"]');if(!a)return;event.preventDefault();const url=new URL(a.href);if(url.searchParams.get('zone'))location.href='../premier-bac/';else {
const hint=document.createElement('p');hint.role='status';hint.className='recette';hint.textContent='Ce lien est disponible dans le jeu. Cet essai reste centré sur la vente.';a.parentElement.append(hint);
}},{capture:true});
</script></body></html>`);
await writeFile(resolve(buildEntry,"entry.js"), 'import "kq-commerce-preview";\n');
await build({root:buildEntry,base:"./",configFile:false,envDir:false,publicDir:false,
  resolve:{alias:{"@":resolve(root,"src")},dedupe:["react","react-dom"]},
  plugins:[{name:"commerce-recette",enforce:"pre",resolveId(id){
    if(id==="kq-commerce-preview")return "\0kq-preview-entry";
    if(id in modules)return "\0kq-preview-"+id;
  },async load(id){
    if(!id.startsWith("\0kq-preview-"))return;
    const value=modules[id.slice("\0kq-preview-".length)];
    return (await transformWithOxc(value,id+".tsx",{lang:"tsx",jsx:{runtime:"automatic"}})).code;
  }}],
  define: {"process.env.NEXT_PUBLIC_KQ_FINANCIAL_SUPPORT_URL":'""',"process.env.NEXT_PUBLIC_SUPABASE_URL":'""',"process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY":'""'},
  build:{outDir:output,emptyOutDir:true}
});

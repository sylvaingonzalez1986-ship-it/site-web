// Start only the proven D fixture server, not its mutation/geometry test loop.
import {readFile,mkdir,writeFile,unlink} from "node:fs/promises";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const source=await readFile("scripts/audit-kq-shop-labels.mjs","utf8");
const marker="const reports=[];";if(source.split(marker).length!==2)throw Error("Fixture marker mismatch");
const temporary=resolve("scripts/.kq-video-commerce-private-"+process.pid+".mjs");
const prefix=source.split(marker)[0].replace('output/shop-labels','output/kq-video-commerce');
await writeFile(temporary,prefix+"\nawait server.listen();console.log('Commerce fixture privée',origin);await new Promise(()=>{});\n");
const cleanup=()=>void unlink(temporary).catch(()=>{});process.on('SIGINT',()=>{cleanup();process.exit(0)});process.on('SIGTERM',()=>{cleanup();process.exit(0)});
try{await import(pathToFileURL(temporary).href)}finally{await unlink(temporary).catch(()=>{})}

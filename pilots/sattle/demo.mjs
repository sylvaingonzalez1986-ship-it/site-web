import http from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { makePilot } from "./pilot.mjs";
import { syntheticSattle } from "./synthetic.mjs";

const orderId="11111111-2222-4333-8444-555555555555";
export async function launchDemo(port=0) {
  // Synthetic only: this process never imports the SDK or reads credentials.
  const fake=syntheticSattle(), app=await makePilot(fake);
  await app.seed({id:orderId,minor:1299});
  const html=await readFile(new URL("./demo.html",import.meta.url));
  const server=http.createServer(async(req,res)=>{
    const send=(code,data)=>res.writeHead(code,{"Content-Type":"application/json","Cache-Control":"no-store"}).end(JSON.stringify(data));
    try {
      if(req.method==="GET" && req.url==="/") {
        res.writeHead(200,{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}).end(html);return;
      }
      let result;
      if(req.url==="/api/invoice" && req.method==="POST") result=await app.start(orderId);
      else if(req.url==="/api/status" && req.method==="GET") result=await app.poll(orderId);
      else if(req.url==="/api/simulate" && req.method==="POST"){
        if((await app.poll(orderId)).state!=="open") {send(409,{error:"not_open"});return;}
        fake.pay(orderId);
        result=await app.poll(orderId);
      } else {send(404,{error:"not_found"});return;}
      send(200,{...result,...await app.counts(orderId)});
    } catch {send(500,{error:"demo_error"});}
  });
  await new Promise((resolve,reject)=>server.once("error",reject).listen(port,"127.0.0.1",resolve));
  return {url:"http://127.0.0.1:"+server.address().port,close:async()=>{
    await new Promise(resolve=>server.close(resolve));await app.close();
  }};
}
if(import.meta.url===pathToFileURL(process.argv[1]??"").href){
  const demo=await launchDemo(Number(process.env.PORT??"3821"));
  console.log("Pilote fictif : "+demo.url);
  process.on("SIGINT",async()=>{await demo.close();});
}

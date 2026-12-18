import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import puppeteer from "puppeteer-core";
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:["--no-sandbox","--disable-gpu"]});
const addr=pathToFileURL(resolve("output/kq-four-study/index.html")).href;
try{
 for(const [width,height] of [[320,640],[390,844],[844,390]]){
  const p=await browser.newPage(),errors=[],network=[];
  await p.setViewport({width,height,hasTouch:true,isMobile:true});
  await p.emulateMediaFeatures([{name:"prefers-reduced-motion",value:width===320?"reduce":"no-preference"}]);
  await p.setRequestInterception(true);
  p.on("request",r=>{if(/^https?:/.test(r.url())){network.push(r.url());void r.abort();}else void r.continue();});
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(addr);
  const wait=s=>p.waitForSelector(s,{visible:true,timeout:10000});
  const cdp=await p.createCDPSession();
  const tap=async(pos)=>{await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[pos]});await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});};
  const press=async s=>{
   const el=await wait(s);const at=await el.evaluate(e=>{e.scrollIntoView({block:"nearest",behavior:"instant"});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
   await tap(at);
  };
  const get=()=>p.$eval("main",el=>({pose:Number(el.dataset.pose),cuts:JSON.parse(el.dataset.cuts),pick:el.dataset.pick}));
  const snap=id=>p.screenshot({path:resolve("output/kq-four-study",width+"-"+id+".png")});
  await wait("main[data-ready=true]");
  assert.equal((await get()).pose,0);
  await press('[data-stage="2"]');assert.equal((await get()).pose,2);
  await press('[data-stage="1"]');assert.equal((await get()).pose,1);
  await press('[data-stage="3"]');assert.equal((await get()).pose,3);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await snap("quatre");
  await press("#mode");
  const actual=await p.$eval("canvas",el=>{
   const r=el.getBoundingClientRect(),ground=r.height*.76,k=Math.min(r.width*.93/720,(ground-8)/530);
   return {x:r.left+(r.width-720*k)/2+307*k,y:r.top+ground-579*k+251*k};
  });
  assert.equal(await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,actual),"CANVAS");
  await tap(actual);
  assert.equal((await get()).pick,"1:0");
  assert.deepEqual((await get()).cuts,{});
  await press("#confirm");
  assert.deepEqual((await get()).cuts,{"1":{level:0,readings:0}});
  await p.waitForFunction(()=>document.querySelector("#status").textContent.includes("Section retirée"));
  await p.waitForFunction(()=>!document.querySelector("canvas").hasAttribute("data-departing"));
  await snap("section");
  for(let n=1;n<=7;n++){
   await press("#next");
   assert.deepEqual((await get()).cuts,{"1":{level:0,readings:n}});
   await p.waitForFunction(()=>!document.querySelector("canvas").hasAttribute("data-reprise"));
   if(n===4||n===7)await snap("repousse-"+n);
  }
  await press("#next");
  assert.deepEqual((await get()).cuts,{"1":{level:0,readings:7}});
  await press("#trellis");
  const handles=()=>p.$eval("canvas",el=>JSON.parse(el.dataset.handles));
  const readAngles=()=>p.$eval("main",el=>JSON.parse(el.dataset.angles));
  const before=await handles();
  assert.equal(before.length,2);
  const screen=async([x,y])=>p.$eval("canvas",(el,v)=>{
   const r=el.getBoundingClientRect(),ground=r.height*.76,k=Math.min(r.width*.93/720,(ground-8)/530);
   return {x:r.left+(r.width-720*k)/2+v[0]*k,y:r.top+ground-579*k+v[1]*k};
  },[x,y]);
  const drag=async(h,angle,cancel=false)=>{
   const [dx,dy]=h.tip.map((v,i)=>v-h.j[i]),c=Math.cos(angle),s=Math.sin(angle);
   const from=await screen(h.tip),to=await screen([h.j[0]+dx*c-dy*s,h.j[1]+dx*s+dy*c]);
   assert.equal(await p.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName,from),"CANVAS");
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[from]});
   await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[to]});
   await cdp.send("Input.dispatchTouchEvent",{type:cancel?"touchCancel":"touchEnd",touchPoints:[]});
  };
  await drag(before[0],-.38,true);assert.deepEqual(await readAngles(),{});
  await drag(before[0],-.38);
  const mid=await handles();
  assert.ok(Math.abs((await readAngles())["1:0"])>.18);
  assert.notDeepEqual(mid[0].tip,before[0].tip);
  assert.deepEqual(mid[0].j,before[0].j);
  assert.deepEqual(mid[1],before[1]);
  await drag(mid[1],.34);
  assert.ok(Math.abs((await readAngles())["1:1"])>.18);
  assert.deepEqual((await handles())[0],mid[0]);
  await snap("palissage");
  await press("#mode");
  await wait("#cuts:not([hidden])");
  await p.select("#cuts select","3:1");await press("#confirm");
  assert.deepEqual((await get()).cuts,{"1":{level:0,readings:7},"3":{level:1,readings:0}});
  assert.equal(await p.$eval('option[value="1:0"]',e=>e.disabled),true);
  for(const candidate of ["0:0","2:1"]){
   await p.select("#cuts select",candidate);await press("#confirm");
  }
  assert.deepEqual(Object.keys((await get()).cuts).sort(),["0","1","2","3"]);
  await press("#reset");
  assert.deepEqual(await get(),{pose:0,cuts:{},pick:""});
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log(width,height,"poses dans les deux sens, quatre coupes, sept relevés et palissage indépendant au toucher");
  await p.close();
 }
}finally{await browser.close();}

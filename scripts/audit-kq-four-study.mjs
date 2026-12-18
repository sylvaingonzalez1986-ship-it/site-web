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
  const settled=()=>p.waitForFunction(()=>!document.querySelector("canvas").hasAttribute("data-reprise"));
  await settled();await snap("quatre");
  await press("#mode");
  const actual=await p.$eval("canvas",el=>{
   const r=el.getBoundingClientRect(),ground=r.height*.76,k=Math.min(r.width*.93/720,(ground-8)/530);
   return {x:r.left+(r.width-720*k)/2+316*k,y:r.top+ground-579*k+268*k};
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
  const screen=async([x,y])=>p.$eval("canvas",(el,v)=>{
   const r=el.getBoundingClientRect(),[px,py,k]=JSON.parse(el.dataset.camera);
   return {x:r.left+px+v[0]*k,y:r.top+py+v[1]*k};
  },[x,y]);
  const stationary=await screen([405,267]);
  for(let n=1;n<=7;n++){
   await press("#next");
   assert.deepEqual((await get()).cuts,{"1":{level:0,readings:n}});
   if(n===4){
    const moving=width!==320;
    assert.equal(await p.$eval("#trellis",e=>e.disabled),moving);
    assert.equal(await p.$eval("#cuts select",e=>e.disabled),moving);
    await tap(stationary);
    assert.equal((await get()).pick,moving?"":"2:0");
    await settled();
    assert.equal(await p.$eval("#trellis",e=>e.disabled),false);
    assert.equal(await p.$eval("#cuts select",e=>e.disabled),false);
    const childTarget=await p.$eval("canvas",el=>JSON.parse(el.dataset.targets).find(m=>m.id==="1:0:1").p);
    await tap(await screen(childTarget));
    assert.equal((await get()).pick,"1:0:1");
    assert.equal(await p.$eval("#confirm",e=>e.disabled),false);
    await p.select("#cuts select","");
   }
   await settled();
   if(n===4||n===7)await snap("repousse-"+n);
  }
  await press("#next");await settled();
  assert.deepEqual((await get()).cuts,{"1":{level:0,readings:7}});
  await press("#trellis");
  const handles=()=>p.$eval("canvas",el=>JSON.parse(el.dataset.handles).sort((a,b)=>b.key.length-a.key.length));
  const readAngles=()=>p.$eval("main",el=>JSON.parse(el.dataset.angles));
  const before=await handles();
  assert.equal(before.length,6);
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
  const untouched=(await handles())[1],untouchedAngle=(await readAngles())["1:1"];
  await snap("palissage");
  // Chromium suppresses a synthetic click immediately following a touch drag.
  await new Promise(resolve=>setTimeout(resolve,450));
  await press("#mode");
  await wait("#cuts:not([hidden])");
  await p.select("#cuts select","3:1");await press("#confirm");
  assert.deepEqual((await get()).cuts,{"1":{level:0,readings:7},"3":{level:1,readings:0}});
  assert.equal(await p.$eval('option[value="1:0"]',e=>e.disabled),true);
  for(const candidate of ["0:0","2:1"]){
   await p.select("#cuts select",candidate);await press("#confirm");
  }
  assert.deepEqual(Object.keys((await get()).cuts).sort(),["0","1","2","3"]);
  for(const key of ["1:0","1:0:1"]){
   const id=key+":1";
   const mark=await p.$eval("canvas",(el,id)=>JSON.parse(el.dataset.targets).find(m=>m.id===id).p,id);
   await tap(await screen(mark));
   assert.equal((await get()).pick,id);
   const camera=await p.$eval("canvas",el=>el.dataset.camera);
   await press("#confirm");
   assert.equal(await p.$eval("canvas",el=>el.dataset.camera),camera);
   assert.equal((await get()).cuts[key].level,1);
   for(let i=0;i<7;i++)await press("#next");
   await settled();
  }
  await press("#trellis");
  const deep=await handles();
  const leaf=deep.find(h=>h.key==="1:0:1:0"),sibling=deep.find(h=>h.key==="1:0:1:1");
  assert.deepEqual(leaf.j,sibling.j);
  // A shaded sibling may still be growing after reading seven. Its joint
  // and orientation must not move when another branch is cut.
  const siblingAfter=deep.find(h=>h.key==="1:1");
  assert.deepEqual(siblingAfter.j,untouched.j);
  assert.equal((await readAngles())["1:1"],untouchedAngle);
  const length=h=>Math.hypot(h.tip[0]-h.j[0],h.tip[1]-h.j[1]);
  assert.ok(length(siblingAfter)>=length(untouched));
  await drag(leaf,.31,true);
  assert.deepEqual(await handles(),deep);
  await drag(leaf,.31);
  assert.ok((await readAngles())[leaf.key]>.15);
  assert.deepEqual((await handles()).find(h=>h.key===sibling.key),sibling);
  await p.select("#child",sibling.key);await p.focus("#angle");await p.keyboard.press("ArrowRight");
  assert.ok((await readAngles())[sibling.key]>0);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await snap("generation-3");
  const final=await get(),angles=await readAngles(),retained=await handles();
  await press('[data-stage="1"]');await p.reload();await wait("main[data-ready=true]");
  assert.deepEqual(await get(),{...final,pose:1});
  await press('[data-stage="3"]');await settled();await press("#trellis");
  assert.deepEqual(await get(),final);assert.deepEqual(await readAngles(),angles);
  assert.deepEqual(await handles(),retained);
  await press("#trellis");await snap("reprise");
  p.once("dialog",d=>void d.accept());
  await press("#reset");
  await p.reload();await wait("main[data-ready=true]");
  assert.deepEqual(await get(),{pose:0,cuts:{},pick:""});
  const data=key=>p.$eval("main",(el,k)=>JSON.parse(el.dataset[k]),key);
  await press("#foliage");await settled();
  const leafMarks=()=>p.$eval("canvas",el=>JSON.parse(el.dataset.targets));
  const marks=await leafMarks();assert.equal(marks.length,19);
  // A tap halfway between the closest marks must not arm a blade.
  const [a,b]=marks.flatMap((m,i)=>marks.slice(i+1).map(n=>[m.p,n.p]))
   .sort(([a,b],[c,d])=>Math.hypot(a[0]-b[0],a[1]-b[1])-Math.hypot(c[0]-d[0],c[1]-d[1]))[0];
  await tap(await screen(a.map((x,i)=>(x+b[i])/2)));
  assert.equal((await get()).pick,"");
  assert.ok(await p.$$eval("#cuts optgroup option",els=>els.length>=2));
  assert.equal(await p.$eval("#confirm",e=>e.disabled),true);
  await tap(await screen(marks.find(m=>m.id==="base@0").p));
  assert.equal((await get()).pick,"base@0");
  assert.match(await p.$eval("#impact",el=>el.textContent),/→/);
  await snap("feuille");
  await p.focus("#confirm");await p.keyboard.press("Enter");
  assert.deepEqual(await data("removed"),["base@0"]);
  assert.equal(await p.evaluate(()=>document.activeElement===document.querySelector("#cuts select")),true);
  assert.equal((await leafMarks()).length,18);
  await press("#undo");assert.deepEqual(await data("removed"),[]);
  await press("#redo");assert.deepEqual(await data("removed"),["base@0"]);
  await press("#mode");await p.select("#cuts select","1:1");await snap("taille");
  await press("#confirm");await press("#next");await settled();
  await press("#foliage");await p.select("#cuts select","1@1");
  await press("#confirm");await press("#trellis");
  await p.select("#child","1");await p.focus("#angle");await p.keyboard.press("ArrowRight");
  await p.reload();await wait("main[data-ready=true]");
  assert.deepEqual(await data("removed"),["base@0","1@1"]);
  assert.ok((await readAngles())["1"]>0);
  assert.equal(await p.$eval("#undo",e=>e.disabled),true);
  await p.select("#lamp","off");await press("#flower");
  const frozen=await data("progress");
  await press("#next");await settled();
  assert.deepEqual(await data("progress"),frozen);assert.deepEqual(await data("blooms"),{});
  await p.select("#lamp","left");await snap("exposition");
  await press("#map");
  for(let n=0;n<4;n++)await press("#next");
  await settled();
  const blooms=await data("blooms");
  assert.ok(blooms["0"]>(blooms["3"]??0));
  assert.notDeepEqual(await data("progress"),frozen);
  await snap("floraison");
  await press("#undo");assert.notDeepEqual(await data("blooms"),blooms);
  await press("#redo");assert.deepEqual(await data("blooms"),blooms);
  await p.reload();await wait("main[data-ready=true]");
  assert.deepEqual(await data("blooms"),blooms);
  assert.equal(await p.$eval("#lamp",e=>e.value),"left");
  await press("summary");
  await wait("tbody tr");
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  p.once("dialog",d=>void d.accept());await press("#reset");
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log(width,height,"poses dans les deux sens, trois générations, orientation tactile et clavier, effeuillage, annulation et reprise locale, lumière et floraison");
  await p.close();
 }
}finally{await browser.close();}

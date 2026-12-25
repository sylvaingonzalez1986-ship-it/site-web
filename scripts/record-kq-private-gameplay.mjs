/* Real CDP screen capture of explicitly labelled private local fixtures.
   No synthetic game state injection, no external traffic, no audio. */
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile,stat} from 'node:fs/promises';
import {writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import puppeteer from 'puppeteer-core';
const planPath=resolve(process.argv[2]||''),out=resolve(process.argv[3]||'../private-captures');
const plan=JSON.parse(await readFile(planPath,'utf8'));assert(plan.label&&plan.version&&Array.isArray(plan.scenes)&&plan.scenes.length);
const wait=ms=>new Promise(r=>setTimeout(r,ms));const hash=b=>createHash('sha256').update(b).digest('hex');
const report={createdAt:new Date().toISOString(),plan:hash(await readFile(planPath)),version:plan.version,label:plan.label,scope:'Pixels du navigateur Chromium sur composants réels, fixtures locales fictives. Sans musique ni audio. Pas iPhone physique.',scenes:[],external:[],errors:[]};
const allowed=new Set(plan.scenes.map(s=>{const url=new URL(s.url);assert.equal(url.protocol,'http:');assert(['127.0.0.1','localhost'].includes(url.hostname),'origine locale uniquement');return url.origin}));
await mkdir(out,{recursive:true});let browser;
function call(cmd,args){const result=spawnSync(cmd,args,{encoding:'utf8'});if(result.status!==0)throw Error(`${cmd} ${result.stderr}`);return result.stdout}
try{browser=await puppeteer.launch({executablePath:process.env.KQ_CHROME||resolve(process.cwd(),'../browser/chromium'),headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-renderer-backgrounding']});const page=await browser.newPage();await page.setViewport({width:390,height:844,deviceScaleFactor:1,hasTouch:true,isMobile:true});page.setDefaultTimeout(45000);await page.evaluateOnNewDocument(()=>{if(location.hostname==="127.0.0.1"||location.hostname==="localhost")localStorage.setItem("kanab-quest.language.v1","fr")});page.on('pageerror',e=>report.errors.push(String(e)));await page.setRequestInterception(true);page.on('request',req=>{const u=new URL(req.url());if(u.protocol==='data:'||u.protocol==='blob:'||allowed.has(u.origin))void req.continue();else{report.external.push(u.origin);void req.abort()}});const c=await page.createCDPSession();
for(const [i,s] of plan.scenes.entries()){
 assert(typeof s.name==='string'&&s.name.match(/^[a-zA-Z0-9_-]+$/));assert(Array.isArray(s.actions));await page.goto(s.url,{waitUntil:'domcontentloaded',timeout:90000});await page.waitForSelector(s.ready,{visible:true});await wait(600);const dir=join(out,String(i+1).padStart(2,'0')+'-'+s.name+'-raw');await mkdir(dir,{recursive:false});const frames=[];const log=[];const frame=e=>{void c.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});const stamp=e.metadata.timestamp??Date.now()/1000;const path=join(dir,`${String(frames.length).padStart(6,'0')}.jpg`);writeFileSync(path,Buffer.from(e.data,'base64'));frames.push({stamp,path});};c.on('Page.screencastFrame',frame);const start=Date.now();await c.send('Page.startScreencast',{format:'jpeg',quality:90,maxWidth:390,maxHeight:844,everyNthFrame:2});
 try{await wait(500);for(const action of s.actions){
  if(action.tap){const node=await page.waitForSelector(action.tap,{visible:true});await node.tap();}
  else if(action.key){assert(['Escape','Enter','Tab','ArrowRight','ArrowLeft'].includes(action.key));await page.keyboard.press(action.key);}
  else if(action.scroll){assert(Number.isFinite(action.scroll));const {width,height}=page.viewport();await page.mouse.move(width/2,height*.65);await page.mouse.wheel({deltaY:action.scroll});}
  if(action.visible)await page.waitForSelector(action.visible,{visible:true});
  if(action.gone)await page.waitForSelector(action.gone,{hidden:true});
  if(action.text){await page.waitForFunction(text=>document.body.innerText.includes(text),{},action.text);}
  if(action.title)log.push({t:Date.now()-start,action:action.title,state:(await page.evaluate(()=>document.body.innerText.slice(0,450))).replace(/\s+/g,' ')});
  await wait(Number(action.hold??700));
 }}finally{await c.send('Page.stopScreencast');c.off('Page.screencastFrame',frame);}
 const stop=Date.now(),valid=frames.filter((f,k)=>k===0||f.stamp>frames[k-1].stamp);assert(valid.length>1,'aucune capture authentique');const list=valid.map((f,k)=>`file '${f.path}'\nduration ${(k<valid.length-1?valid[k+1].stamp-f.stamp:Math.max(.05,stop/1000-f.stamp)).toFixed(6)}`).join('\n')+`\nfile '${valid.at(-1).path}'\n`;const concat=join(dir,'frames.txt');await writeFile(concat,list);const video=join(out,`${String(i+1).padStart(2,'0')}-${s.name}.mp4`);const label=String(s.label||plan.label).replace(/[^a-zA-Z0-9 ._\/-]/g,'').slice(0,72);const vf=`scale=380:822:force_original_aspect_ratio=decrease,pad=390:860:(ow-iw)/2:35:color=0x203a31,drawtext=text='${label}':fontcolor=0xffecd4:fontsize=12:x=(w-tw)/2:y=11,fps=24,format=yuv420p`;
 call('ffmpeg',['-n','-v','error','-f','concat','-safe','0','-i',concat,'-vf',vf,'-c:v','libx264','-preset','veryfast','-crf','20','-an','-movflags','+faststart',video]);call('ffmpeg',['-v','error','-xerror','-i',video,'-f','null','-']);const probe=JSON.parse(call('ffprobe',['-v','error','-show_entries','format=duration,size:stream=codec_name,width,height,nb_frames','-of','json',video]));report.scenes.push({name:s.name,url:s.url,realFrames:valid.length,started:start,stopped:stop,wallSeconds:(stop-start)/1000,video,sha256:hash(await readFile(video)),bytes:(await stat(video)).size,probe,log});console.log(s.name,valid.length,'real frames',probe.format.duration,'s');await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2));
}
assert.equal(report.external.length,0);assert.equal(report.errors.length,0);
}finally{await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2));await browser?.close();}

/** Immutable, deterministic navigation-only wrapper revision. Preserve prior asset. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const dir=resolve('public/kanab-quest/arene-v9'),base='championnat-16b446bf96bf.js';
let code=readFileSync(resolve(dir,base),'utf8');
function replace(before,after){assert.equal(code.split(before).length,2,before);code=code.replace(before,after);}
replace("const view=opening91();\n return load9('',boardViews91.includes(view)||practiceViews91.includes(view)?view:'auto')", "return openEntry91()\n}\nfunction openEntry91(){\n const view=opening91();\n if(view==='defi')return load9('', 'duels').then(()=>{if(screen==='hub'&&ligue?.day===ligue?.liveDay&&!defis120.active())defis120.open('daily')});\n const day=new URLSearchParams(location.search).get('jour')||'';\n return load9(view==='duels'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(day)?day:'',boardViews91.includes(view)||practiceViews91.includes(view)?view:'auto')");
replace("boardViews91.includes(opening91())||practiceViews91.includes(opening91())?'?vue='+opening91():''", "boardViews91.includes(opening91())||practiceViews91.includes(opening91())||opening91()==='defi'?'?'+new URLSearchParams(location.search).toString():''");
replace("case 'refresh9':load9('',onBoard91()?view91():opening91()||'auto');break;", "case 'refresh9':if(screen==='connection')openEntry91();else load9('',onBoard91()?view91():opening91()||'auto');break;");
const name='championnat-'+createHash('sha256').update(code).digest('hex').slice(0,12)+'.js',file=resolve(dir,name);
if(existsSync(file))assert.equal(readFileSync(file,'utf8'),code);else writeFileSync(file,code,{flag:'wx'});
const index=resolve(dir,'index.html'),original=readFileSync(index,'utf8');assert.equal(original.match(/\.\/championnat-[0-9a-f]{12}\.js/g)?.length,1);writeFileSync(index,original.replace(/\.\/championnat-[0-9a-f]{12}\.js/,'./'+name));console.log(name);

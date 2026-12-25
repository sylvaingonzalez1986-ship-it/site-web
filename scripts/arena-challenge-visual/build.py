from pathlib import Path
from PIL import Image
import base64, json, hashlib, io,re
root=Path(__file__).resolve().parents[2]; assets=root/'public/kanab-quest/arene-v9'; source=Path(__file__).parent
old_child='defis-a08f6a7f908d.html'; old_parent='championnat-625795100f48.js'
s=(assets/old_child).read_text()
# The existing engine permits card 41 as Elektra's extra harvest card.
# Storage normalization omitted it and silently discarded a legal medal.
# Only accept this already legal card in the local cosmetic receipt.
old_ids='const version=1, ids=[34,36,32]'
new_ids='const version=1, ids=[34,36,32,41]'
assert s.count(old_ids)==1;s=s.replace(old_ids,new_ids,1)

files={32:'botte-032-loupe-trichomes-front-v7.webp',34:'botte-034-gros-molosse-front-v7.webp',36:'botte-036-secateur-propre-front-v7.webp',41:'botte-041-equipe-recolte-sylvain-front-v7.webp'}
art={}
for k,n in files.items():
 im=Image.open(root/'public/app/kanab-quest/card-fronts'/n).convert('RGB');im.thumbnail((256,384));b=io.BytesIO();im.save(b,'WEBP',quality=84);art[str(k)]='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
for i in [4,9]:
 im=Image.open(root/f'public/app/kanab-quest/buddies/hh2026-{i:03d}-scene-v2.webp').convert('RGB');im.thumbnail((256,384));b=io.BytesIO();im.save(b,'WEBP',quality=84);art[f'bud{i}']='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
assert s.count('</style>')==1
# Use the exact validated bevel controls as embedded assets, preserving CSP.
skin=':root{'+''.join('--solo-'+color+':url(data:image/svg+xml;base64,'+base64.b64encode((root/f'public/placard/ui/estran-control-{color}.svg').read_bytes()).decode()+');' for color in ('gold','blue','apricot','teal','sage','ink'))+'}'
s=s.replace('</style>',skin+(source/'daily.css').read_text()+'</style>',1)
a=s.index('function drawDaily130(){');b=s.index('function show130(v){',a)
s=s[:a]+'const DAILY_ART130='+json.dumps(art,separators=(',',':'))+';\n'+(source/'daily.js').read_text()+s[b:]
s=s.replace("feedback130='';hint130=false;pending130=false;\n}", "feedback130='';hint130=false;pending130=false;outcome130=null;\n}",1)
s=s.replace(' view130=v;\n for(const x', ' view130=v;document.querySelector("main").dataset.soloView=v;heading130();\n for(const x',1)
s=s.replace("if(v==='daily')drawDaily130();", "if(v==='daily'){drawDaily130();entrance130();}",1)
s=s.replace("else if(b.id==='retry130'){reset130();drawDaily130()}", "else if(b.id==='retry130'){reset130();drawDaily130();entrance130()}",1)

s=s.replace(" if(view130==='daily')drawDaily130();\n}", " if(view130==='daily')drawDaily130();\n heading130();\n}",1)
s=s.replace('function place130(i){\n let x=lay130[i];','function place130(i){\n if(pending130)return;\n const origin=die130?(lay130.includes(die130)?document.querySelector(\'[data-da="\'+lay130.indexOf(die130)+\'"] .die\'):document.querySelector(\'[data-dd="\'+die130+\'"] .die\')):null;const before=origin?.getBoundingClientRect();\n let x=lay130[i];',1)
s=s.replace(" boost130=-1;feedback130='';drawDaily130()\n}"," boost130=-1;feedback130='';outcome130=null;drawDaily130();moveAnimation130(before,i)\n}",1)
s=s.replace(' feedback130=a.result.reason;', ' outcome130=a.result.legal?a.result:null;feedback130=a.result.reason;',1)
s=s.replace("if(a.result.legal&&a.result.won)feedback130+=(a.newMedal?", "if(!isFrame&&a.result.legal&&a.result.won)feedback130+=(a.newMedal?",1)
s=s.replace("if(b.id.startsWith('tab130-'))show130(b.id.slice(7));", "if(b.id.startsWith('tab130-'))show130(b.id.slice(7));\n else if(b.dataset.preview130)inspect130(b.dataset.preview130);\n else if(pending130&&b.closest('#daily130'))return;",1)
s=s.replace("state130=daily.normalize(x.state);persistent130=x.persistent===true;pending130=false;\n   sync130()", "state130=daily.normalize(x.state);persistent130=x.persistent===true;pending130=false;\n   if(x.type==='kq-defis130/result'){outcome130=x.result?.legal?x.result:null;feedback130=x.result?.reason??'Résultat non confirmé.';if(x.result?.won)feedback130+=(x.newMedal?' · Nouvelle médaille !':' · Défi réussi de nouveau.')+' Tactique : '+x.result.tactic+'.';}\n   sync130();if(x.type==='kq-defis130/result')resultAnimation130()",1)
s=s.replace(' drawDaily130()\n}\ndocument.addEventListener(\'click\',e=>{\n const b=e.target.closest(\'button\');if(!b||b.disabled)return;', ' drawDaily130();resultAnimation130()\n}\ndocument.addEventListener(\'click\',e=>{\n const b=e.target.closest(\'button\');if(!b||b.disabled)return;',1)
s=s.replace("die130=Number(b.dataset.dd);drawDaily130()", "die130=Number(b.dataset.dd);outcome130=null;feedback130='';drawDaily130()",1)
s=s.replace("boost130=boost130===n?-1:n;feedback130='';drawDaily130()", "boost130=boost130===n?-1:n;feedback130='';outcome130=null;drawDaily130()",1)
s=s.replace("paid130=!paid130;feedback130='';drawDaily130()", "paid130=!paid130;feedback130='';outcome130=null;drawDaily130()",1)
# Don't claim a confirmed medal if transport fails.
s=s.replace("pending130=false;feedback130='Confirmation non reçue.", "pending130=false;outcome130=null;feedback130='Confirmation non reçue.",1)
s=s.replace("pending130=false;feedback130='Le geste n’a pas pu être vérifié.", "pending130=false;outcome130=null;feedback130='Le geste n’a pas pu être vérifié.",1)
# The initial show happens after the new declarations; keep existing guide initialization intact.
def hashed(prefix,s,ext): return prefix+'-'+hashlib.sha256(s.encode()).hexdigest()[:12]+ext
child=hashed('defis',s,'.html');(assets/child).write_text(s)
p=(assets/old_parent).read_text();assert p.count('./'+old_child)==1
assert p.count(old_ids)==1;p=p.replace(old_ids,new_ids,1)
p=p.replace('./'+old_child,'./'+child)
parent=hashed('championnat',p,'.js');(assets/parent).write_text(p)
index=assets/'index.html';i=index.read_text();i=re.sub(r'\./championnat-[0-9a-f]{12}\.js', './'+parent,i,count=1);index.write_text(i)
for f in [root/'next.config.ts',root/'scripts/test-arena-solo-frame.mjs']:
 t=f.read_text();t=re.sub(r'/kanab-quest/arene-v9/defis-[0-9a-f]{12}\.html(?=")', '/kanab-quest/arene-v9/'+child,t,count=1);f.write_text(t)
print(child,parent)

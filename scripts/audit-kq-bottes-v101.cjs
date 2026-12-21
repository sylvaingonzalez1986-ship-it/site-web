async function run(){
const [{PGlite},{readFileSync},{join},{default:assert}]=await Promise.all([
  import('@electric-sql/pglite'), import('node:fs'), import('node:path'), import('node:assert/strict'),
]);
// Base en mémoire uniquement. Aucun accès à un compte ou à la production.
const db=new PGlite();
try {
const sql=readFileSync(join(__dirname,'../supabase/migrations/20261220151500_kq_bottes_v101.sql'),'utf8');
const uuid=i=>'11111111-2222-4333-8444-'+String(i).padStart(12,'0');
const q=async(t,p=[])=> (await db.query(t,p)).rows;
const f=async(t,p=[])=>Object.values((await q(t,p))[0])[0];
const read=(owner,act='read',id=null,n=null,lot=null)=>f('select public.rpc_kq_bottes_v101($1,$2,$3,$4,$5)',[owner,act,id,n,lot]);
const owner=uuid(1), other=uuid(2),solo=uuid(3),blank=uuid(4);
await db.exec(`create role anon;create role authenticated;create role service_role;
create schema auth;create table auth.users(id uuid primary key);
create table public.kq_support_booster_entitlements(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users(id),ticket_id uuid,source text,reward_key text,status text default 'available',created_at timestamptz not null default now(),opened_at timestamptz,card_count int not null default 10,check ((status='opened')=(opened_at is not null)));
create table public.kq_v8_attempts(owner_id uuid,day date,submitted_at timestamptz,unique(owner_id,day));
create table public.lottery_card_collections(id uuid primary key default gen_random_uuid(),code text,is_active boolean default true);
create table public.lottery_card_definitions(id uuid primary key default gen_random_uuid(),code text,name text,rarity text,image_url text,collection_id uuid,is_active boolean default true);
create table public.lottery_card_instances(id uuid primary key default gen_random_uuid(),user_id uuid,ticket_id uuid,kq_support_entitlement_id uuid,pack_slot integer check(pack_slot between 1 and 13),card_definition_id uuid, unique(ticket_id,pack_slot), unique(kq_support_entitlement_id,pack_slot));
insert into public.lottery_card_collections(code) values ('BOTTE_DU_CHANVRIER_2026');
insert into public.lottery_card_definitions (code,name,collection_id) select 'BOTTE-'||lpad(i::text,3,'0'),'nom',c.id from generate_series(1,42) i cross join public.lottery_card_collections c;
create function public.lottery_secure_random_int(lo int,hi int) returns int language sql as 'select hi';
insert into auth.users values ('${owner}'),('${other}'),('${solo}'),('${blank}');
insert into public.kq_support_booster_entitlements(id,user_id,source,status,opened_at,card_count) values
 ('${uuid(5)}','${owner}','points_purchase','opened',now(),10),
 ('${uuid(6)}','${owner}','mission','opened',now(),3),
 ('${uuid(7)}','${owner}','points_purchase','available',null,10),
 ('${uuid(8)}','${other}','pioneer_pack','available',null,10),
 ('${uuid(9)}','${owner}','arena_streak','opened',now(),10);
insert into public.kq_v8_attempts select '${solo}',date_trunc('week',(now() at time zone 'Europe/Paris')+interval '3 hours')::date + i,now() from generate_series(0,1) i;`);
await db.exec('begin;'+sql+'\ncommit;');
const migration=sql.slice(sql.indexOf('-- Une repioche par reçu'),sql.indexOf('-- Anciens clients'));
await db.exec(migration);assert.equal(await f('select count(*)::int from kq_bottes_v101_packs'),8);
let a=await read(owner);assert.equal(a.available,5);assert.equal(a.compensation,3);assert.equal(a.nextKind,'replay');
assert.equal((await read(solo)).weekPacks,1);assert.equal((await read(blank)).available,0);
assert.equal((await read(owner,'read',null,null,uuid(7))).nextKind,'pack');
assert.equal((await read(owner,'read',null,null,uuid(8))).nextId,a.nextId);
await assert.rejects(()=>read(other,'open',a.nextId),/unknown_pack/);
await assert.rejects(()=>read(blank,'gild',null,34),/unowned/);
const [b,c]=await Promise.all([read(owner,'open',a.nextId),read(owner,'open',a.nextId)]);
assert.equal(b.firstOpen,true);assert.equal(c.firstOpen,false);assert.equal(c.copies,4);assert.equal(c.available,4);
assert.deepEqual(c.pack,[34,34,34,34,34]);assert.deepEqual(c.isNew,[true,false,false,false,false]);
const d=await read(owner,'open',c.nextId);assert(d.protect);assert.equal(d.copies,9);
const e=await read(owner,'open',d.nextId);assert.equal(e.gift,0);assert.equal(e.pack[0],38);assert.equal(e.compensation,0);assert(!e.protect);
const g=await read(owner,'gild',null,34);assert.equal(g.copies,10);assert.equal((await read(owner,'gild',null,34)).copies,10);
const h=await read(owner,'open',a.nextId);assert.deepEqual(h.pack,b.pack);assert.equal(h.copies,10);assert.equal(h.available,2);
assert.equal(await f('select count(*)::int from lottery_card_instances'),0);
console.log('OK Rattrapage des reçus, droits cloisonnés, doublons dans le pack, protection, reprise, dorure, zéro carte de culture offerte à tort.');
await db.exec("update lottery_card_definitions set is_active=false where code='BOTTE-034'");
await assert.rejects(()=>read(owner,'open',h.nextId),/kq_v101_catalog/);assert.equal((await read(owner)).available,2);
await db.exec("update lottery_card_definitions set is_active=true");
let j=await read(owner,'open',h.nextId);assert.equal(j.available,1);assert.equal(await f('select count(*)::int from lottery_card_instances'),5);
const old=id=>f('select public.rpc_kq_open_support_booster($1,$2)',[id,owner]);
assert.equal((await old(uuid(7))).cards.length,5);assert.equal(await f('select count(*)::int from lottery_card_instances'),5);
assert.equal((await read(owner,'open',j.nextId)).available,0);
assert.equal(await f('select count(*)::int from lottery_card_instances'),10);
assert.equal(await f('select status from kq_support_booster_entitlements where id=$1',[uuid(7)]),'opened');
await db.exec(migration);assert.equal((await read(owner)).available,0);
await db.exec(`insert into kq_support_booster_entitlements(user_id,source,card_count) values ('${owner}','welcome_pack',10),('${owner}','mission',3);`);
const welcomed=await read(owner);assert(!welcomed.welcomeAvailable);assert.equal(welcomed.available,2);
const newTicket=await f("insert into kq_support_booster_entitlements(user_id,source,ticket_id) values ($1,'ticket',gen_random_uuid()) returning id",[owner]);
for(let i=0;i<2;i++){let p=await read(owner,'read',null,null,newTicket);await read(owner,'open',p.nextId)}
assert.deepEqual(await f('select array_agg(pack_slot order by pack_slot) from lottery_card_instances where ticket_id is not null'),[4,5,6,7,8,9,10,11,12,13]);
assert.equal((await read(other)).available,2);
console.log('OK Lot 10 = deux ouvertures distinctes, accueil, petite récompense, compatibilité tickets, RPC historique, erreur catalogue annulée.');
await db.exec(`insert into public.kq_v8_attempts select '${blank}',date_trunc('week',(now() at time zone 'Europe/Paris')+interval '3 hours')::date + i,null from generate_series(0,6) i;`);
for(let z=1;z<=7;z++){await q('update kq_v8_attempts set submitted_at=now() where owner_id=$1 and day=(select min(day) from kq_v8_attempts where owner_id=$1 and submitted_at is null)',[blank]);
 const w=await read(blank);assert.equal(w.days,z);assert.equal(w.weekPacks,Math.min(2,Math.floor(z/2)));assert.equal(w.available,w.weekPacks)}
await db.exec(migration);assert.equal((await read(blank)).available,2);
for(const who of ['anon','authenticated','service_role']){
assert.equal(await f("select has_table_privilege($1,'public.kq_bottes_v101_packs','SELECT,INSERT,UPDATE,DELETE')",[who]),false);
assert.equal(await f("select has_function_privilege($1,'public.rpc_kq_bottes_v101(uuid,text,uuid,integer,uuid)','execute')",[who]),who==='service_role')}
console.log('OK 7 journées, 2 récompenses, permissions des tables et RPC.');
await db.exec("create or replace function public.lottery_secure_random_int(lo int,hi int) returns int language sql as 'select lo+floor(random()*(hi-lo+1))::int';");
await db.exec(`insert into kq_support_booster_entitlements(user_id,source) select '${other}','points_purchase' from generate_series(1,50)`);
for(let i=0;i<100;i++){const w=await read(other),p=await read(other,'open',w.nextId);assert.equal(p.pack.length,5);assert([14,15,18,20,26,35,16,30,32,39,40,41,42,34].includes(p.pack[4]));assert.equal(p.copies+p.album.length,5*(i+1));if(w.protect)assert(p.isNew.includes(true));}
assert.equal((await read(other)).album.length,24);
console.log('OK 100 packs SQL, cinquième Argent ou mieux, conservation des copies, 24 illustrations.');
} finally { await db.close(); }
}
run().catch(e=>{console.error(e.message,e.detail,e.where,e.position,e.stack?.slice(0,450));process.exit(1)});


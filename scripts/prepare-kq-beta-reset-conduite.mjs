import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const inventory = JSON.parse(readFileSync(new URL("./lib/kq-beta-reset-conduite-v1.json", import.meta.url), "utf8"));
const template = readFileSync(new URL("./sql/kq-beta-reset-conduite-v1.sql", import.meta.url), "utf8");
const { progress, resetInPlace, preserve, protectedOutsideGame } = inventory.classifications;
const changes = [...progress, ...resetInPlace].sort();
const scope = `SELECT user_id FROM public.kq_equipment_wallets
 UNION SELECT user_id FROM public.arena_chanvrier_profiles
 UNION SELECT owner_id FROM public.kq_competition_attempts
 UNION SELECT user_id FROM public.kq_school_tournament_players
 UNION SELECT user_id FROM public.kq_runs
 UNION SELECT user_id FROM public.kq_beta_reset_notices`;
const ident = x => {
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(x)) throw new Error("Unreviewed SQL identifier");
  return `public.${x}`;
};
const sqlVal = x => `'${x.replaceAll("'", "''")}'`;
const items = arr => arr.map(sqlVal).join(",");
const array = arr => `ARRAY[${items(arr)}]::text[]`;

export function preflightSql() {
  return `BEGIN READ ONLY;
WITH scope AS (${scope}) SELECT count(*) AS players,
 md5(string_agg(user_id::text,',' ORDER BY user_id)) AS owner_digest FROM scope;
SELECT c.relname AS unclassified_game_table
 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relkind IN ('r','p')
 AND c.relname ~ '^(kq_|chanvrier_|arena_)'
 AND c.relname <> ALL(${array([...changes, ...preserve])})
 ORDER BY c.relname;
SELECT tab, num_rows FROM (
${changes.map(t=>` SELECT ${sqlVal(t)} AS tab, count(*) AS num_rows FROM ${ident(t)}`).join("\n UNION ALL\n")}
) q WHERE num_rows>0 ORDER BY tab;
COMMIT;
`;
}

export function resetSql({ owners, digest, commit = false, windowClosed = false }) {
  if (!Number.isSafeInteger(owners) || owners < 1 || typeof digest!=="string" || !/^[a-f0-9]{32}$/.test(digest)) {
    throw new Error("Supply the expected owners and lowercase digest from the separate read-only preflight.");
  }
  if (commit && !windowClosed) throw new Error("Commit requires explicit maintenance and queue pause acknowledgement.");
  const params = {
    SCOPE_SQL: scope,
    LOCK_TABLES: changes.map(ident).join(", "),
    MANAGED: array(changes),
    PROGRESSION: array(progress),
    KNOWN_GAME_TABLES: array([...changes, ...preserve]),
    PROTECTED: array([...preserve, ...protectedOutsideGame]),
    MANUAL_EDGES: inventory.manualDependencies.map(edge => `(${items(edge)})`).join(","),
    EXPECTED_OWNERS: String(owners),
    EXPECTED_DIGEST: sqlVal(digest),
    GENERATION: sqlVal(inventory.generation),
    END_TRANSACTION: commit ? "COMMIT" : "ROLLBACK",
  };
  return template.replace(/@@([A-Z_]+)@@/g, (_, key) => {
    if (!Object.hasOwn(params,key)) throw new Error(`Unknown reset parameter ${key}`);
    return params[key];
  });
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const args=process.argv.slice(2);
  if (args.length===1 && args[0]==="--preflight") {
    process.stdout.write(preflightSql());
  } else {
    let commit=false,windowClosed=false,owners,digest;
    for(let i=0;i<args.length;i++){
      if(args[i]==="--owners" && owners===undefined)owners=Number(args[++i]);
      else if(args[i]==="--owner-digest" && digest===undefined)digest=args[++i];
      else if(args[i]==="--commit" && !commit)commit=true;
      else if(args[i]==="--maintenance-and-queue-paused" && !windowClosed)windowClosed=true;
      else throw new Error("Use --preflight or --owners N --owner-digest DIGEST [--commit --maintenance-and-queue-paused].");
    }
    process.stdout.write(resetSql({owners,digest,commit,windowClosed}));
  }
}

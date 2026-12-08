import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const db = new PGlite();
const migration = (name: string) => readFile(`supabase/migrations/${name}`, "utf8");
const shopSql = "20261207000100_admin_store_atomic_save.sql";

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
  `);
  for (const file of [
    "20260215_0001_init.sql", "20260223000400_product_category_resines.sql", "20260220_0006_product_analyses.sql",
    "20260221000400_site_content_profile_loyalty.sql",
    "20260223000200_products_printful_variant_options.sql", "20260223000600_product_inventory.sql",
    "20260226000100_producer_tcg_fields.sql", "20260228000100_producer_social_links.sql",
    "20260228000300_product_weight_grams.sql", "20260228000400_product_video_url.sql",
    "20260228000600_product_bonus_points.sql", "20260312173000_product_culture_mode.sql",
    "20260318000100_products_featured_in_popup.sql", "20260810000100_product_seo_freshness.sql",
  ]) {
    const source = await migration(file);
    // Migrations which also configure object storage: execute only their product column additions.
    const sql = source.includes("storage.buckets")
      ? source.match(/ALTER TABLE (?:public\.)?products\s+ADD COLUMN[^;]+;/gi)?.join("\n") ?? ""
      : source;
    await db.exec(sql);
  }
  // Foreign-key fixtures use the production ID types and deletion rules.
  await db.exec(`
    CREATE TABLE public.contest_entries(id text PRIMARY KEY, product_id text NOT NULL REFERENCES products(id) ON DELETE RESTRICT, producer_id text REFERENCES producers(id) ON DELETE SET NULL);
    CREATE TABLE public.contest_reviews(id uuid PRIMARY KEY,entry_id text NOT NULL REFERENCES contest_entries(id) ON DELETE CASCADE,customer_id uuid NOT NULL);
    CREATE TABLE public.contest_review_votes(review_id uuid NOT NULL REFERENCES contest_reviews(id) ON DELETE CASCADE,voter_customer_id uuid NOT NULL);
    CREATE TABLE public.contest_tester_points(review_id uuid REFERENCES contest_reviews(id) ON DELETE SET NULL);
    CREATE TABLE public.kq_notebook_flower_reward_grants(entry_id text REFERENCES contest_entries(id) ON DELETE RESTRICT);
    CREATE TABLE public.kq_producer_reward_entries(entry_id text REFERENCES contest_entries(id) ON DELETE RESTRICT);
    CREATE TABLE public.contest_profile_badges(customer_id uuid, reward_claimed_at timestamptz);
  `);
  const checkout = await migration("20261110000300_security_payment_boundaries.sql");
  await db.exec(checkout.slice(checkout.indexOf("CREATE OR REPLACE FUNCTION"),checkout.indexOf("-- All manual status")));
  await db.exec(await migration(shopSql));
  const notice = await migration("20261208000100_product_stock_notice.sql");
  await db.exec(notice);
  await db.exec(notice);
}, 30_000);

afterAll(async () => { await db.close(); });

const adult = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const voter = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const review = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
beforeEach(async () => {
  await db.exec(`
    TRUNCATE products, producers, blog_posts, orders, contest_profile_badges CASCADE;
    UPDATE site_content SET home='{}', updated_at=clock_timestamp() WHERE id=1;
    UPDATE page_sections SET home='[]' WHERE id=1;
    INSERT INTO products(id,name,category,price,track_stock,stock_quantity,variant_options,source) VALUES
      ('a-simple','Stock simple','fleurs',10,true,10,null,'local'),
      ('b-variant','Stock option','fleurs',10,false,null,'[{"id":"small","label":"Small","price":10,"stockQuantity":3,"inStock":true,"enabled":true}]','local'),
      ('sync-1','Accessoire synchronisé','accessoires',7,false,null,null,'printful');
  `);
});

async function snapshot() {
  const { rows } = await db.query<{ stamp: string; products: Record<string, string>; editable: Record<string, unknown>[] }>(`
    SELECT (SELECT updated_at::text FROM site_content WHERE id=1) AS stamp,
      jsonb_object_agg(id,updated_at::text) AS products,
      jsonb_agg(to_jsonb(p) ORDER BY id) AS editable FROM products p WHERE source<>'printful'
  `);
  return rows[0]!;
}

type Snapshot = Awaited<ReturnType<typeof snapshot>>;
function save(view: Snapshot, extra: Record<string, unknown> = {}) {
  const payload = {
    products: view.editable, producers: [], packs: [], blog: [],
    content: { home:{heroLine1:"Nouvel accueil"}, boutique:{}, application:{}, blog:{}, profile:{}, footer:{} },
    sections: {id:1,home:[],boutique:[],application:[],blog:[]},
    ...extra,
  };
  return db.query<{ affected: string[] }>(
    "SELECT public.rpc_admin_save_store($1,$2::jsonb,$3::jsonb) AS affected",
    [view.stamp, JSON.stringify(view.products), JSON.stringify(payload)],
  );
}

async function pay(orderId: string, productId: string, quantity: number) {
  await db.query("INSERT INTO orders(id,payment_state) VALUES ($1,'paid')", [orderId]);
  await db.query("INSERT INTO order_items(order_id,product_id,name,quantity,unit_price,line_total) VALUES ($1,$2,'Fictif',$3,10,$3::integer*10)", [orderId,productId,quantity]);
  return db.query("SELECT public.rpc_apply_order_inventory($1)", [orderId]);
}

describe("catalogue transactions against checkout", () => {
  it("rejects a stale save after a real inventory debit and does not change content", async () => {
    const old = await snapshot();
    await pay("simple-sale","a-simple",2);
    await expect(save(old)).rejects.toThrow("admin_store_inventory_conflict");
    const fresh = await snapshot();
    expect(fresh.stamp).toBe(old.stamp);
    expect(fresh.editable[0]?.stock_quantity).toBe(8);
    await save(fresh);
    expect((await snapshot()).editable[0]?.stock_quantity).toBe(8);
  });

  it("preserves a sold-out variant and the order on a rejected save", async () => {
    const old = await snapshot();
    await pay("option-sale","b-variant::small",3);
    await expect(save(old)).rejects.toThrow("admin_store_inventory_conflict");
    expect((await snapshot()).editable[1]?.variant_options).toEqual([
      expect.objectContaining({id:"small",stockQuantity:0,inStock:false}),
    ]);
    const result = await db.query("SELECT id,stock_applied_at FROM orders");
    expect(result.rows).toEqual([{id:"option-sale",stock_applied_at:expect.any(Date)}]);
  });

  it("does not allow two admin saves from the same revision", async () => {
    const old = await snapshot();
    const writes = await Promise.allSettled([save(old), save(old)]);
    expect(writes.map(r=>r.status).sort()).toEqual(["fulfilled","rejected"]);
    expect(writes.find(r=>r.status==="rejected")).toMatchObject({reason:{message:"admin_store_revision_conflict"}});
    expect((await db.query("SELECT name FROM products WHERE id='sync-1'")).rows).toEqual([{name:"Accessoire synchronisé"}]);
  });

  it("allows intentional restocking, then honours a subsequent checkout debit", async () => {
    const fresh = await snapshot();
    fresh.editable[0]!.stock_quantity = 12;
    await save(fresh);
    await pay("post-save","a-simple",3);
    expect((await snapshot()).editable[0]?.stock_quantity).toBe(9);
  });

  it("rolls back earlier writes if a later pack reference is invalid", async () => {
    const old = await snapshot();
    old.editable[0]!.stock_quantity = 99;
    await expect(save(old,{packs:[{pack_id:"a-simple",product_id:"b-variant",qty:1}]})).rejects.toThrow("is_pack");
    const fresh=await snapshot();
    expect(fresh.stamp).toBe(old.stamp);
    expect(fresh.editable[0]?.stock_quantity).toBe(10);
  });

  it("refuses omissions and renames; withdraws and reinstates without erasing any history", async () => {
    await db.exec(`
      INSERT INTO contest_entries(id,product_id) VALUES ('entry','a-simple');
      INSERT INTO contest_reviews VALUES ('${review}','entry','${adult}');
      INSERT INTO contest_review_votes VALUES ('${review}','${voter}');
      INSERT INTO contest_tester_points VALUES ('${review}');
      INSERT INTO kq_notebook_flower_reward_grants VALUES ('entry');
      INSERT INTO kq_producer_reward_entries VALUES ('entry');
      INSERT INTO contest_profile_badges VALUES ('${adult}',NULL),('${adult}',now()),('${voter}',NULL);
    `);
    await pay("existing-sale","a-simple",2);
    const old = await snapshot();
    const target = old.editable[0]!;
    await expect(save(old,{products:old.editable.filter(({id})=>id!==target.id)})).rejects.toThrow("admin_store_product_removal_protected");
    await expect(save(old,{products:[{...target,id:"renamed"}, ...old.editable.slice(1)]})).rejects.toThrow("admin_store_product_removal_protected");
    expect((await snapshot()).stamp).toBe(old.stamp);
    expect(target.stock_quantity).toBe(8);
    await save(old,{products:[{...target,withdrawn_from_sale:true}, ...old.editable.slice(1)]});
    const withdrawn = await snapshot();
    expect(withdrawn.editable[0]).toMatchObject({id:"a-simple",stock_quantity:8,withdrawn_from_sale:true});
    for (const [table, count] of Object.entries({contest_entries:1,contest_reviews:1,contest_review_votes:1,contest_tester_points:1,kq_notebook_flower_reward_grants:1,kq_producer_reward_entries:1,contest_profile_badges:3,orders:1,order_items:1})) {
      expect((await db.query(`SELECT count(*)::int AS count FROM ${table}`)).rows).toEqual([{count}]);
    }
    await save(withdrawn,{products:[{...withdrawn.editable[0],withdrawn_from_sale:false}, ...withdrawn.editable.slice(1)]});
    expect((await snapshot()).editable[0]).toMatchObject({id:"a-simple",stock_quantity:8,withdrawn_from_sale:false});
  });

  it("refuses to delete a producer linked to a persisted product", async () => {
    await db.exec("INSERT INTO producers(id,name) VALUES ('farm','Ferme'); UPDATE products SET producer_id='farm' WHERE id='a-simple';");
    const fresh = await snapshot();
    await expect(save(fresh)).rejects.toThrow("admin_store_producer_removal_protected");
    expect((await snapshot()).editable[0]).toMatchObject({producer_id:"farm"});
  });

  it("keeps the transaction entry point limited to service_role", async () => {
    const result = await db.query(`SELECT
      has_function_privilege('anon','public.rpc_admin_save_store(timestamptz,jsonb,jsonb)','EXECUTE') AS anonymous,
      has_function_privilege('authenticated','public.rpc_admin_save_store(timestamptz,jsonb,jsonb)','EXECUTE') AS customer,
      has_function_privilege('service_role','public.rpc_admin_save_store(timestamptz,jsonb,jsonb)','EXECUTE') AS server`);
    expect(result.rows).toEqual([{anonymous:false,customer:false,server:true}]);
  });
});


describe("display-only stock notices", () => {
  it("persists both states without changing availability and preserves the notice on an old payload", async () => {
    let current = await snapshot();
    current.editable[0]!.stock_notice = "restocking";
    current.editable[1]!.stock_notice = "sold_out";
    await save(current);
    current = await snapshot();
    expect(current.editable[0]).toMatchObject({ stock_notice: "restocking", stock_quantity: 10 });
    expect(current.editable[1]).toMatchObject({ stock_notice: "sold_out" });
    for (const product of current.editable) delete product.stock_notice;
    await save(current);
    current = await snapshot();
    expect(current.editable[0]!.stock_notice).toBe("restocking");
    current.editable[0]!.stock_notice = "auto";
    await save(current);
    await pay("notice-sale","a-simple",1);
    expect((await snapshot()).editable[0]).toMatchObject({ stock_notice: "auto", stock_quantity: 9 });
  });

  it("rejects unknown values and retains the old quantity", async () => {
    const current = await snapshot();
    current.editable[0]!.stock_notice = "unknown";
    current.editable[0]!.stock_quantity = 0;
    await expect(save(current)).rejects.toThrow("products_stock_notice_check");
    expect((await snapshot()).editable[0]).toMatchObject({ stock_notice: null, stock_quantity: 10 });
  });
});

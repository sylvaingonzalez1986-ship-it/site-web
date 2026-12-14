// Laboratory adapter from the pinned SQL geometry. Fail closed if its contract changes.
export function roomAllocationSql(source) {
  function replaceOnce(s, from, to) {
    if (s.split(from).length !== 2) throw new Error("Drift in room allocation witness: " + from);
    return s.replace(from, to);
  }
  let fn = replaceOnce(source, "kq_warehouse_room_equipment_service(plan jsonb)", "kq_room_life_lab_allocation(plan jsonb)");
  fn = replaceOnce(fn, "current_item record;", "attribution jsonb := '{}'; current_item record;");
  fn = replaceOnce(fn, "z:=result->c.zid;", `IF attribution ? item_id THEN
     attribution:=jsonb_set(attribution,ARRAY[item_id,c.zid],to_jsonb(1+coalesce((attribution#>>ARRAY[item_id,c.zid])::int,0)));
    ELSE
     attribution:=jsonb_set(attribution,ARRAY[item_id],jsonb_build_object(c.zid,1));
    END IF;
    z:=result->c.zid;`);
  return replaceOnce(fn, "RETURN result;", "RETURN jsonb_build_object('service',result,'cellsByFixture',attribution);");
}

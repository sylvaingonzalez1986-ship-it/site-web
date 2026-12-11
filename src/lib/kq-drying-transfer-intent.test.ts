import { describe, expect, it } from "vitest";
import { readKqDryingTransferIntent, writeKqDryingTransferIntent } from "./kq-drying-transfer-intent";

const now = 1_000_000;
const hint = { flowerId: "exact-lot", units: 600, savedAt: now };

describe("drying transfer navigation hint", () => {
  it("only remembers the intended lot for this account, until opened or expired", () => {
    const values = new Map<string, string>();
    const store = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); }, removeItem: (key: string) => { values.delete(key); } };
    writeKqDryingTransferIntent(store, "farm-one", hint);
    expect(readKqDryingTransferIntent(store,"farm-one",now)).toEqual(hint);
    expect(readKqDryingTransferIntent(store,"farm-two",now)).toBeNull();
    expect(readKqDryingTransferIntent(store,"farm-one",now+30*60_000)).toBeNull();
    expect(readKqDryingTransferIntent(store,"farm-one",now-1)).toBeNull();
    writeKqDryingTransferIntent(store,"farm-one",null);
    expect(readKqDryingTransferIntent(store,"farm-one",now)).toBeNull();
  });

  it("ignores unavailable, malformed and invalid hints", () => {
    expect(readKqDryingTransferIntent({getItem:()=>{throw new Error();}},"farm",now)).toBeNull();
    expect(readKqDryingTransferIntent({getItem:()=>"{"},"farm",now)).toBeNull();
    for (const bad of [{...hint,units:0},{...hint,flowerId:""},{...hint,savedAt:"1"}]) {
      expect(readKqDryingTransferIntent({getItem:()=>JSON.stringify(bad)},"farm",now)).toBeNull();
    }
  });
});

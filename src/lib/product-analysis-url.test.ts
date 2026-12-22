import { describe, expect, it } from "vitest";
import { getProductAnalysisPublication } from "./product-analysis-url";

const original = "https://eyowwwpdmfrulhkpvlnf.supabase.co/storage/v1/object/public/product-analyses/e3a728b0-c5c3-48a5-969c-7b8b3d07c40f.pdf";
describe("lot-specific public report qualification", () => {
  it("preserves the source document but marks its unconfirmed current lot association, even with viewer parameters", () => {
    const url = original + "#page=1";
    expect(getProductAnalysisPublication({ id:"product-1773870065552", analysisPdf:url })).toEqual({ url, matchUnverified:true });
  });
  it("does not suppress an independent replacement or treat a missing link as a failed match", () => {
    expect(getProductAnalysisPublication({ id:"product-1773870065552", analysisPdf:"/replacement.pdf" })).toEqual({ url:"/replacement.pdf", matchUnverified:false });
    expect(getProductAnalysisPublication({ id:"another-product", analysisPdf:original }).matchUnverified).toBe(false);
    expect(getProductAnalysisPublication({ id:"product-1773870065552" })).toEqual({ url:null, matchUnverified:false });
  });
});

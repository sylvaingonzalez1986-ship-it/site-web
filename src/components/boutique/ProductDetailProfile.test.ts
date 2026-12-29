import { describe, expect, it } from "vitest";
import { productProfilePreview } from "./ProductDetailProfile";
describe("product profile preview",()=>{
 it("keeps short supplied descriptions exact",()=>{const text="Petites têtes de fleurs CBD.";expect(productProfilePreview(text)).toEqual({preview:text,expanded:false})});
 it("takes a real whole sentence and leaves the full description accessible",()=>{const text="La Legendary Platinium offre un profil aromatique profond mêlant notes terreuses, boisées et légèrement épicées. Une variété au caractère affirmé, appréciée pour son authenticité et sa richesse aromatique.";const result=productProfilePreview(text);expect(result.preview).toBe(text.split(". ")[0]+".");expect(result.expanded).toBe(true)});
 it("preserves a word boundary when a description has a single very long sentence",()=>{const text="Chanvre ".repeat(38);const r=productProfilePreview(text);expect(r.preview.length).toBeLessThanOrEqual(161);expect(r.preview.endsWith("Chanvre…")).toBe(true);expect(r.expanded).toBe(true)});
 it("does not invent details when the description is empty",()=>expect(productProfilePreview("  ")).toEqual({preview:"",expanded:false}));
});

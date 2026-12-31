import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { KQ_SHOP_CATALOG } from "@/lib/kanab-quest-shop-catalog";
import { KqPostHarvestActionScene } from "./KqPostHarvestActionScene";
import { buyerArt, shopFrontSrc } from "./kq-shop-front";

describe("Enseignes du commerce", () => {
  it("réserve une image WebP distincte à chaque boutique et aux circuits génériques", () => {
    const shops = KQ_SHOP_CATALOG.flatMap(city => city.names.map((_, i) => shopFrontSrc(`${city.id}:${i + 1}`)));
    const files = [...shops, ...Object.values(buyerArt)];
    const contents = files.map(file => {
      expect(file).toMatch(/^\/placard\/enseignes-v1\/[a-z0-9-]+\.webp$/);
      const data = readFileSync(resolve("public", file!.slice(1)));
      expect(data.toString("ascii", 8, 12)).toBe("WEBP");
      return data.toString("base64");
    });
    expect(new Set(contents).size).toBe(files.length);
  });
  it("ne transforme pas un identifiant manquant ou inconnu en chemin", () => {
    for (const id of [null, undefined, "", "rennes:0", "rennes:11", "rennes:02", "fougeres:4", "autre:1", "../rennes:1"]) {
      expect(shopFrontSrc(id)).toBeUndefined();
    }
  });
  it.each(["preview", "confirmed", "recovered"] as const)("reconnaît le même acheteur sur le devis et les reçus (%s)", phase => {
    const scene = (shopId: string, channel: "wholesale" | "cbd-shop" = "cbd-shop") =>
      renderToStaticMarkup(createElement(KqPostHarvestActionScene, { action: "sale", channel, phase, shopId }));
    expect(scene("rennes:2")).toContain("/placard/enseignes-v1/rennes-2.webp");
    expect(scene("rennes:2", "wholesale")).not.toContain("rennes-2.webp");
    expect(scene("inconnue:1")).not.toContain("data-shop-front");
  });
});

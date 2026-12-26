import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KqAudienceProgress, KqNetworkProgress, networkPieces } from "./KqCommercialProgress";

describe("Commercial illustrations follow recorded counts", () => {
  it("adds only the recorded new shop", () => {
    expect(networkPieces(4, 1)).toEqual({count: 4, change: 1, changed: 1, stable: 3, hidden: 0});
  });
  it("bounds crowds and labels the exact total and unshown remainder", () => {
    expect(networkPieces(103, 3)).toEqual({count: 103, change: 3, changed: 3, stable: 2, hidden: 98});
  });
  it("shows departed rather than new people on loss", () => {
    expect(networkPieces(89, -11)).toEqual({count:89,change:-11,changed:3,stable:2,hidden:87});
    const html = renderToStaticMarkup(createElement(KqNetworkProgress,{kind:"clients",total:89,delta:-11,label:"Clients fidèles",deltaLabel:"11 clients perdus"}));
    expect(html.match(/data-piece="loss"/g)).toHaveLength(3);
    expect(html).not.toContain('data-piece="gain"');
    expect(html).toContain('11 clients perdus');
  });
  it("leaves missing and inconsistent counts unknown", () => {
    expect(networkPieces(undefined,undefined)).toEqual({count:undefined,change:undefined,changed:0,stable:0,hidden:0});
    expect(networkPieces(0,1).change).toBeUndefined();
    expect(networkPieces(-1,NaN).count).toBeUndefined();
  });
  it("does not animate a repeat receipt by default", () => {
    const html = renderToStaticMarkup(createElement(KqNetworkProgress,{kind:"shops",total:2,delta:1,label:"Boutiques partenaires"}));
    expect(html).not.toContain('data-fresh');
    expect(html).toContain('data-network-total="2"');
  });
  it("distinguishes estimated visits/orders from people and completed sales", () => {
    const html = renderToStaticMarkup(createElement(KqAudienceProgress,{visits:12.4,orders:2.1}));
    expect(html).toContain('Estimations / jour');
    expect(html).toContain('12,4');
    expect(html).toContain('2,1');
    expect(html).toContain('paquets estimés');
  });
});

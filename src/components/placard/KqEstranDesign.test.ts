import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const oldArt = /\/placard\/ui\/(?:control-(?:paper|gold|ink|apricot|teal)-v2\.webp|panel-(?:paper|gold|apricot)-v1\.webp)/;
const root = process.cwd();
const list = (dir: string): string[] => readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?list(join(dir,entry.name)):[join(dir,entry.name)]);

describe("DA actuelle Kanab Quest — plaques biseautées",()=>{
 it("conserve les SVG canoniques exacts de la palette actuelle, y compris les couleurs secondaires",()=>{
  const css=readFileSync(join(root,"src/components/placard/kq-estran.css"),"utf8");
  const matches=[...css.matchAll(/--estran-(control|panel)-([a-z]+): url\("data:image\/svg\+xml,([^"\n]+)"\)/g)];
  expect(matches.length).toBe(17);
  for(const [,kind,color,encoded] of matches){
   const path=join(root,`public/placard/ui/estran-${kind}-${color}.svg`);
   expect(existsSync(path),path).toBe(true);
   expect(readFileSync(path,"utf8"),path).toBe(decodeURIComponent(encoded));
  }
 });
 it("interdit l'ancien papier déchiré comme fallback dans les styles et composants du jeu",()=>{
  const files=[...list(join(root,"src/components/placard")),...list(join(root,"src/components/contest")),...(["AlbumBinder","AlbumArena","PackOpening","CardDetailModal"].map(name=>join(root,`src/components/lottery/${name}.module.css`)))].filter(file=>/\.(css|tsx?|jsx?)$/.test(file)&&!file.endsWith(".test.ts"));
  const outdated=files.filter(file=>oldArt.test(readFileSync(file,"utf8")));
  expect(outdated).toEqual([]);
 });
 it("ne réintroduit pas les anciens boutons dans l'entrée active de l'Arène",()=>{
  const html=readFileSync(join(root,"public/kanab-quest/arene-v9/index.html"),"utf8");
  expect(oldArt.test(html)).toBe(false);
 });
});

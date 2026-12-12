import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { parseKqLotLeagueBoard } from "@/lib/kq-lot-league-board";
import { KqLotLeagueBoard } from "./KqLotLeague";

const row = {lot:"00001234",variety:"Brume",rank:1,mine:true,played:0,wins:0,losses:0,pending:0};
const render = (rows: unknown[], upcoming: unknown[] = []) => {
  const snapshot = {season:"S1",status:"closed",lots:2,pending:0,seasons:[],rows,upcoming};
  const board = parseKqLotLeagueBoard(JSON.parse(JSON.stringify(snapshot)))!;
  return renderToStaticMarkup(createElement(KqLotLeagueBoard,{board}));
};
it("distinguishes scheduled, late, frozen alone, undated and played on a restored board", () => {
  const planned = {lot:row.lot,variety:row.variety,day:"2026-03-30",due:false};
  expect(render([], [planned])).toContain("Tirage prévu le 30 mars 2026 à 21 h (Paris)");
  expect(render([], [{...planned,due:true}])).toContain("Admission à confirmer");
  expect(render([{...row,closedDay:planned.day}])).toContain("Ce lot ne sera pas rejoué");
  expect(render([row])).toContain("Date du tirage indisponible");
  expect(render([{...row,closedDay:"2026-02-31"}])).not.toContain("clos sans adversaire");
  expect(render([{...row,closedDay:planned.day,played:1,wins:1}])).toContain("terminé");
});

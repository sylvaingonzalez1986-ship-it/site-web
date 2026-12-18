// Node 24 · node scripts/audit-kq-four-light.mjs > scenarios.json
// Les assertions portent sur les valeurs complètes. Seul le JSON est arrondi.
import assert from "node:assert/strict";
import * as m from "../src/components/placard/kq-four-study.ts";
const base = { ...m.initialStudy(), stage: 3 }, run = (s, n) => Array.from({ length: n }).reduce(state => m.advance(state), s), exp = m.exposure;
const reload = s => m.recover(JSON.stringify({ version: 1, ...s }), () => assert.fail("reprise rejetée"));
const report = { unites: "Indices fictifs du moteur 2D, sans équivalent physique", runtime: process.version, formuleGain: 'Variations de réveil + pousse + induction + 4 × remplissage, plus 0,1 × (induction + 4 × remplissage) aux axilles' };
const tips = s => Object.fromEntries(exp(s).tips.map(t => [t.key, t]));
const growth = s => ({ pointes: exp(s).tips.map(t => [t.key, t.progress, t.induction, t.bloom]), reveil: s.wake, axilles: s.florets, structure:s.fill });
const strip = (s, keep = []) => exp(s).leaves.reduce((state, l) => keep.includes(l.id) ? state : m.defoliate(state, l.id), s);

// 1. Dans le noir, les relevés peuvent avancer sans modifier pousse ni floraison.
const cut = m.section(base, "1", 0), sprouted = run(cut, 3);
const frozen = m.illuminate(run(m.flower(sprouted, true), 1), "off"), later = run(frozen, 12);
assert.deepEqual(growth(frozen), growth(later));
assert.deepEqual(reload(later), later);
report.lampeEteinte = { releves: 12, avant: growth(frozen), apres: growth(later) };

// 2. Comparer un même départ, au même instant, sous deux éclairages.
const alternate = m.illuminate(sprouted, "right");
const compare = (s, key) => ({ lumiere: tips(s)[key].light, avant: tips(s)[key].progress, apres: tips(m.advance(s))[key].progress });
const lit = compare(sprouted, "1:0"), shade = compare(alternate, "1:0");
assert.ok(lit.lumiere > shade.lumiere && lit.apres > shade.apres && lit.avant === shade.avant);
report.memeRameau = { id: "1:0", centre: lit, droite: shade };

// 3. Chercher une orientation qui dégage une pointe et en ombrage une autre.
let bending;
for (const b of m.branches(sprouted).filter(b => b.ready)) {
    for (const degrees of [-57, -48, -36, -24, -12, 12, 24, 36, 48, 57]) {
        const bent = m.orient(sprouted, b.key, degrees * Math.PI / 180);
        const afterBend = tips(bent);
        const changes = exp(sprouted).tips.map(t => ({ id: t.key, avant: t.light, apres: afterBend[t.key].light })).filter(t => t.avant !== t.apres);
        if (changes.some(t => t.avant < t.apres) && changes.some(t => t.avant > t.apres)) {
            assert.deepEqual(growth(bent), growth(sprouted));
            bending = { tige: b.key, degres: degrees, expositions: changes, gainImmediat: 0 };
            break;
        }
    }
    if (bending)
        break;
}
assert.ok(bending);
report.palissage = bending;

// 4. Comparer la plante entière, une seule feuille et un effeuillage total.
// Une unité de progression florale coûte quatre unités de pousse dans cet essai.
const sum = record => Object.values(record).reduce((a,v)=>a+v,0);
const work = s => sum(s.wake)+sum(s.progress)+sum(s.induction)+4*sum(s.blooms)
    + .1*Object.values(s.florets).reduce((a,t)=>a+t.induction+4*t.bloom,0);
const scores = s => {
    const e = exp(s), gain = work(m.advance(s))-work(s);
    assert.ok(Math.abs(gain-e.spent)<1e-8 && gain<=e.budget+1e-8);
    return { pointes: e.tips.length, feuilles: e.leaves.length, surface: e.leaves.reduce((a, l) => a + l.surface, 0), captation: e.capture, facteur: e.factor, budget: e.budget, gain };
};
const mature = m.flower(base, true), few = strip(mature, ["base@2"]), none = strip(mature);
const a = scores(mature), b = scores(few), c = scores(none);
assert.ok(a.gain > b.gain && b.gain > 0 && c.gain === 0 && c.feuilles === 0);
report.effeuillage = { entier: a, partiel: b, total: c };

// 5. Séparer croissance végétative et progression des inflorescences.
assert.deepEqual(run(base, 12).blooms, {});
const steps = [0, 1, 2, 3, 4, 5, 6, 7].map(n => {
    const s = run(mature,n);
    return { releve: n, induction:s.induction, fleurs:s.blooms, axilles:Object.values(s.florets).filter(t=>t.bloom>0).length, masse:exp(s).mass };
});
assert.ok(!steps[0].fleurs["1"] && !steps[1].fleurs["1"] && steps[1].induction["1"]===1 && steps[2].fleurs["1"]>0 && steps[3].axilles>0);
report.floraison = { vegetatifApres12: run(base, 12).blooms, floraison: steps };

// 6. Vérifier la réversibilité et le rechargement sans crédit supplémentaire.
const history = m.createHistory();
const first = history.record(mature, m.advance(mature));
const second = history.record(first, m.advance(first));
const back = history.undo(second), redo = history.redo(back);
assert.deepEqual(first, back);
assert.deepEqual(redo, second);
assert.deepEqual(reload(redo), second);
assert.deepEqual(m.advance(reload(first)), second);
report.reprise = { annule: back.blooms, retabli: redo.blooms, recharge: reload(redo).blooms };

// Même feuille conservée sur 4, 8 puis 16 pointes. Les ombres peuvent changer.
// Le plafond de 12 unités par unité captée est une règle de cette maquette.
let many = base;
report.partage = [];
for (let i = 0; i < 3; i++) {
    const same = strip(m.flower(many, true), ["base@2"]);
    const score = scores(same);
    report.partage.push(score);
    assert.equal(score.feuilles, 1);
    assert.equal(score.surface, b.surface);
    assert.ok(score.gain <= score.captation * 12 + 1e-8);
    if (i === 2)
        break;
    for (const t of exp(many).tips)
        many = m.section(many, t.key, 1);
    many = run(many, 48);
    assert.deepEqual(reload(many), many);
}
assert.deepEqual(report.partage.map(t => t.pointes), [4, 8, 16]);

// Suspendre la floraison conserve les fleurs. Sectionner la pointe les retire.
const floweringLeft = run(m.illuminate(second, "left"), 2);
assert.ok(floweringLeft.blooms["0"] > floweringLeft.blooms["3"]);
assert.deepEqual(run(m.flower(floweringLeft, false), 10).blooms, floweringLeft.blooms);
const trimmed = m.section(floweringLeft, "0", 0);
assert.ok(!("0" in trimmed.blooms));
assert.ok(!("0" in run(trimmed, 14).blooms));
report.floraison.phaseLaterale = { apresDeuxPasCentres: second.blooms, puisDeuxAGauche: floweringLeft.blooms, apresCoupe: trimmed.blooms };

// La même suppression peut dégager une pointe tout en réduisant la captation totale.
const facing = run(m.section(base, "2", 0), 6);
const observe = s => Object.fromEntries(["left", "right"].map(lamp => {
    const v = m.illuminate(s, lamp), t = tips(v)["2:0"];
    return [lamp, { p: t.p, field: t.field, direct: t.direct, light: t.light, capture: exp(v).capture, avant: t.progress, apres: tips(m.advance(v))["2:0"].progress }];
}));
const before = observe(facing), after = observe(m.defoliate(facing, "1@3"));
assert.ok(before.left.direct < after.left.direct && before.right.direct === after.right.direct);
assert.ok(before.left.capture > after.left.capture && before.left.apres < after.left.apres && before.right.apres > after.right.apres);
report.ouvertureLocale = { id: "2:0", obstacle: "1@3", avantRetrait: before, apresRetrait: after };

// Garder fixes les coordonnées et le champ pour isoler le rôle de l’obstacle.
const witness = (s, id) => Object.fromEntries(["left", "right"].map(lamp => {
    const { p, field, direct, light } = exp(m.illuminate(s, lamp)).leaves.find(l => l.id === id);
    return [lamp, { p, field, direct, light }];
}));
report.occlusion = [];
for (const [id, mask, affected, stable] of [["base@0", "0@2", "left", "right"], ["base@1", "3@3", "right", "left"]]) {
    const avant = witness(base, id), apres = witness(m.defoliate(base, mask), id);
    assert.deepEqual(avant.left.p, avant.right.p);
    assert.deepEqual(avant.left.p, apres.left.p);
    assert.ok(avant.left.field > 0 && avant.right.field > 0 && avant[affected].direct > avant[stable].direct);
    assert.equal(avant[affected].field, apres[affected].field);
    assert.ok(apres[affected].direct > avant[affected].direct);
    assert.deepEqual(avant[stable], apres[stable]);
    report.occlusion.push({ id, obstacle: mask, avant, apres });
}

// Une même coupe haute garde les petites inflorescences sous la lame.
// Après la perte de la pointe, leur lumière provient du nœud conservé.
const floralView = s => {
    const {mass,quality,uniformity,nodes,tips,capture} = exp(s);
    return {masse:mass,qualite:quality,homogeneite:uniformity,captation:capture,
        pointes:tips.filter(t=>t.bloom>0).length, axilles:nodes.filter(n=>n.floret>0).length,
        rameaux:m.branches(s).length};
};
const onStem=run(mature,3),high=m.section(onStem,"1",1),low=m.section(onStem,"1",0);
const onAxil=s=>s.florets["1:2"]?.bloom??0;
assert.ok(onAxil(high)>0 && onAxil(high)===onAxil(onStem) && !onAxil(low));
assert.ok(onAxil(m.advance(high))>onAxil(high));
assert.equal(m.sectionImpact(onStem,"1",1).flowers,1);
assert.equal(m.sectionImpact(onStem,"1",0).flowers,3);
report.tailleEnFleurs=Object.fromEntries([["temoin",onStem],["haute",high],["basse",low]].map(([key,s])=>
    [key,[0,1,6].map(n=>{const state=run(s,n);return {apres:n,...floralView(state),axille12:onAxil(state)};})]));

// Même durée que le rejeu serveur, sans reprendre ses règles économiques.
// Le témoin et les variantes ne diffèrent que par les gestes explicités.
const comparisons = {
    temoin:base,
    palissage:m.orient(m.orient(base,"3",-.6),"2",-.5),
    palissageIsole:m.orient(base,"2",1),
    retrait:m.defoliate(base,"1@3"),
    coupeHaute:m.section(base,"1",1),
    coupeBasse:m.section(base,"1",0),
    effeuillageIntegral:strip(base)
};
report.cycles={croissance:18,floraison:12,gestesAuDepart:{
    palissage:[["3",-.6],["2",-.5]],palissageIsole:[["2",1]],uniteAngles:"radian",
    retrait:"1@3",axeCoupe:"1"
}};
for(const lamp of ["left","center","right"]){
    const records={};
    for(const [name,initial] of Object.entries(comparisons)){
        const start=m.illuminate(initial,lamp),grown=run(start,18),end=run(m.flower(grown,true),12);
        assert.deepEqual(end,reload(end));
        records[name]={depart:floralView(start),avantFloraison:floralView(grown),fin:floralView(end)};
    }
    assert.equal(records.effeuillageIntegral.fin.masse,0);
    report.cycles[lamp]=records;
}
assert.ok(report.cycles.left.palissage.fin.masse>report.cycles.left.temoin.fin.masse);
assert.ok(report.cycles.left.palissageIsole.fin.masse<report.cycles.left.temoin.fin.masse);

// Huit essais de 120 gestes, y compris les refus. La graine et l’ordre des tirages
// permettent de rejouer exactement la séquence. Vérifier chaque état sauvegardé.
let seed = 20261218;
function pick(values) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return values[seed % values.length]; }
const actions = {}, effective = {};
for (let k = 0; k < 8; k++) {
    let s = base;
    const h = m.createHistory();
    for (let i = 0; i < 120; i++) {
        const bs = m.branches(s).filter(b => b.ready);
        let next;
        const op = pick(["section", "thin", "advance", "advance", "defoliate", "orient", "undo", "redo", "advance", "illuminate", "flower"]);
        actions[op] = (actions[op] || 0) + 1;
        if (op === "undo" || op === "redo")
            next = h[op](s);
        else {
            if (op === "section")
                next = m.section(s, pick(bs.filter(b => b.canCut))?.key, pick([0, 1]));
            else if (op === "thin")
                next = m.thin(s, pick(m.branches(s).filter(b=>b.key.includes(":")))?.key??"");
            else if (op === "defoliate")
                next = m.defoliate(s, pick([...bs.flatMap(b => b.leaves), ...m.baseLeaves(s)])?.id);
            else if (op === "orient")
                next = m.orient(s, pick(bs).key, pick([-.85, .72, 0]));
            else if (op === "illuminate")
                next = m.illuminate(s, pick(["left", "off", "right", "center"]));
            else if (op === "flower")
                next = m.flower(s, !s.flowering);
            else {
                next = m.advance(s);
                const v = scores(s);
                assert.ok(v.gain <= v.captation * 12 + 1e-8);
            }
            h.record(s, next);
        }
        if(next!==s)effective[op]=(effective[op]??0)+1;
        s = next;
        assert.deepEqual(reload(s), s);
    }
}

// Publier seulement les résultats des contrôles réussis.
report.controleAleatoire = { graine: 20261218, essais: actions, changements:effective };
assert.equal(Object.values(actions).reduce((sum, n) => sum + n, 0), 960);
console.log(JSON.stringify(report, (_, x) => typeof x === "number" ? Number(x.toFixed(5)) : x, 2));

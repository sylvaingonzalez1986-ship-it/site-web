import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { buildKqFilReactionInput } from "./kq-social-fil-context";
import { kqFilTopic, type KqFilReaction } from "./kq-social-unified";
import { applyKqSocialCommand, createKqSocialSnapshot } from "./kanab-quest-social";
import type { KqSocialCommand, KqSocialSnapshot } from "./kanab-quest-social-types";
import { pilotReply, strongModel } from "./kq-social-beta/dialogue.mjs";
import { priceFixture } from "./kq-social-beta/grounding.mjs";

const now = Date.parse("2026-12-05T16:00:00Z");
const base = (state: KqSocialSnapshot) => ({ modelVersion: 2 as const, requestKey: randomUUID(), expectedRevision: state.revision });
const run = (state: KqSocialSnapshot, command: KqSocialCommand) =>
  applyKqSocialCommand(state, command, now, 0, 50, false, false, false, false, { unified: true });
function publish(text = priceFixture) {
  const state = createKqSocialSnapshot(now);
  return run(state, { ...base(state), action: "fil-publish", platform: "x", topicId: "terrain-1", text });
}
function reply(state: KqSocialSnapshot, rootId: string, text: string) {
  return run(state, { ...base(state), action: "fil-reply", rootId, text });
}
const simulated = (entryId: string, text: string, person = "anne"): KqFilReaction => ({ entryId, text, person, name: "Anne" });
const derailed = "Le prix « juste toute l’année », je l’entends, mais si l’étiquette n’explique pas où passe l’écart, le client voit surtout qu’il paie plein pot pendant que d’autres barrent des gros chiffres.";
const coherent = "Je regarde ce qui sort du portefeuille, pas la taille du chiffre barré. Si le prix tient mardi aussi, je commande quand j’en ai besoin.";
async function mockCompletion(input: NonNullable<ReturnType<typeof buildKqFilReactionInput>>, line: string) {
  const send = vi.fn(async (endpoint: string, payload: { instructions: string; input: string; model: string }) => {
    expect(payload.model).toBe("gpt-5.4");
    if (endpoint.endsWith("input_tokens")) return Response.json({ input_tokens: 700 });
    return Response.json({ status: "completed", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: line }] }] });
  });
  const result = await pilotReply(input, { chosenModel: strongModel, reserve: async () => true, send });
  return { result, send, sent: JSON.parse(send.mock.calls[0][1].input) };
}

describe("contexte du fil dans le jeu", () => {
  it("donne à Mika un angle concret sans confirmer une règle ni un montant", async () => {
    const post = "Le novel food risque de fermer la porte aux petites fermes. On parle d’une licence pour vendre à 150 000 euros.";
    const state = publish(post);
    const input = buildKqFilReactionInput(state, state.history[0].id)!;
    expect(input).toMatchObject({ post, character: "mika", facts: [] });
    const good = "Pour ma ferme, le problème serait de sortir cette somme avant même d’avoir vendu un sachet.";
    const retry = { ...input, recoveryAngle: "Reste sur la dépense à avancer avant la première vente." };
    const seen = await mockCompletion(retry, good);
    expect(seen.send.mock.calls[0][1].instructions).toContain("Seconde lecture");
    expect(seen.result).toMatchObject({ kind: "reply", text: good });
    expect((await mockCompletion(retry, "Pour ma ferme, la licence obligatoire coûte bien 150 000 euros.")).result).toEqual({ kind: "silent" });
    expect((await mockCompletion(retry, "Je préfère regarder les terpènes.")).result).toEqual({ kind: "silent" });
  });
  it("réagit au prix payé ; refuse la réponse hors sujet vue dans le jeu", async () => {
    const state = publish();
    const input = buildKqFilReactionInput(state, state.history[0].id)!;
    expect(input).toMatchObject({ post: priceFixture, character: "anne", stance: { id: "prix-stable" } });
    expect(input.facts[0]).toContain("Situation fictive avant le post");
    expect((await mockCompletion(input, derailed)).result).toEqual({ kind: "silent" });
    const good = await mockCompletion(input, coherent);
    expect(good.sent.post).toBe(priceFixture);
    expect(good.send.mock.calls[0][1].instructions).toContain("Un prix barré n’est pas un montant payé");
    expect(good.result).toMatchObject({ kind: "reply", text: coherent });
    expect(good.send).toHaveBeenCalledTimes(2); // token count + a single completion, no retry
  });

  it("interprète le bon texte préparé sans inventer la position du joueur pour l’autre", () => {
    const [regular, smallFormat] = kqFilTopic("terrain-1")!.options;
    const first = publish(regular), second = publish(smallFormat);
    expect(buildKqFilReactionInput(first, first.history[0].id)).toMatchObject({ allowQuestion: true, stance: { id: "prix-stable" } });
    expect(buildKqFilReactionInput(second, second.history[0].id)?.stance).toBeUndefined();
  });

  it("ne transmet pas l’amorce des soldes si le texte libre parle d’autre chose", () => {
    const post = "La pluie revient vendredi. Je rentre ce qui est prêt jeudi, le reste attendra.";
    const state = publish(post);
    const input = buildKqFilReactionInput(state, state.history[0].id);
    expect(input).toMatchObject({ post, character: "luz", facts: [] });
  });

  it("suit la correction du joueur sans réitérer l’objection ni inventer d’écart", async () => {
    const published = publish(), root = published.history[0];
    const latest = "Non, je parle du prix payé au panier, pas du prix barré.";
    const state = reply(published, root.id, latest);
    const input = buildKqFilReactionInput(state, state.history[0].id, [simulated(root.id, derailed)])!;
    const answer = "J’ai lu trop vite. Deux paniers au même prix, et le gros pourcentage ne change rien à ce qui sort de ma poche.";
    const real = await mockCompletion(input, answer);
    expect(real.sent.exchange).toMatchObject({ nora: derailed, player: latest });
    expect(real.result).toMatchObject({ kind: "reply", text: answer });
    expect((await mockCompletion(input, derailed)).result).toEqual({ kind: "silent" });
    expect((await mockCompletion(input, "Au panier, tu devrais surtout mieux lire l’étiquette : c’est là que se joue le prix.")).result).toEqual({ kind: "silent" });
  });

  it("relie le dernier commentaire au bon tour même avec une horloge identique et ignore tout commentaire futur", () => {
    const first = publish(), root = first.history[0];
    const second = reply(first, root.id, "Tu regardes le total avec les frais de port ?");
    const third = reply(second, root.id, "J’attends d’avoir fini mon panier.");
    const fourth = reply(third, root.id, "Je parle du total livré, pas du prix au gramme.");
    const responses = [
      simulated(fourth.history[0].id, "Travail déjà fait sur ce tour, pas avant lui.", "mika"),
      simulated(second.history[0].id, "Parfois, les frais de port changent tout."),
      simulated(root.id, coherent),
    ];
    expect(buildKqFilReactionInput(fourth, third.history[0].id, responses)).toMatchObject({
      character: "anne", closing: false,
      exchange: { nora: responses[1].text, previousPlayer: second.history[0].filText, player: third.history[0].filText },
    });
    expect(buildKqFilReactionInput(fourth, fourth.history[0].id, responses)).toMatchObject({
      character: "anne", closing: true,
      exchange: { nora: responses[1].text, previousPlayer: second.history[0].filText, player: fourth.history[0].filText },
    });
    expect(buildKqFilReactionInput(fourth, fourth.history[0].id, [responses[0]])).toBeNull();
    expect(buildKqFilReactionInput(fourth, randomUUID(), responses)).toBeNull();
  });

  it("conserve le même personnage et le dernier commentaire quand le joueur change de sujet", async () => {
    const state = publish(), root = state.history[0];
    const next = reply(state, root.id, "Et pour la récolte demain, je rentre ce qui est prêt avant la pluie.");
    const input = buildKqFilReactionInput(next, next.history[0].id, [simulated(root.id, coherent)])!;
    expect(input.character).toBe("anne");
    const result = await mockCompletion(input, "Après la pluie, j’imagine que tu attends de revoir la parcelle avant de décider pour le reste.");
    expect(result.sent.exchange.player).toBe(next.history[0].filText);
    expect(result.sent.exchange.nora).toBe(coherent);
    expect(result.sent.facts).toEqual([]);
  });
});

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Supabase Data API permissions

- Every migration creating a `public` table must declare its Data API permissions in the same file. RLS policies do not replace `GRANT` statements, including for `service_role`.
- Grant only the operations used by the application. Its database queries run on the server as `service_role`; do not copy generic `anon` / `authenticated` grants onto private tables.
- Keep tables written through `SECURITY DEFINER` RPCs read-only or inaccessible to API roles as intended. For a private table, explicitly revoke all table privileges from `PUBLIC`, `anon`, `authenticated`, and `service_role`.
- Grant sequence `USAGE` explicitly when a permitted insert uses a `SERIAL` / `BIGSERIAL` default. Give API views their own grants and check underlying relations for `security_invoker` views.
- Do not restore automatic grants with `ALTER DEFAULT PRIVILEGES`, or grant privileges on all tables/functions in `public`. Use named objects.
- Run `npm run check:supabase-grants` after changing migrations. Historical application access is completed by `20260923000200_explicit_data_api_grants.sql`; new tables must not rely on that catch-up migration.

## Game UI: visual clarity

- Follow the Quartier's cartoon village direction: readable paper panels and hand-cut, inked signs for buttons and navigation. Controls use complete textured plate artwork through nine-slice `border-image` with `fill`; make their native background, border colour and decorative shadow transparent/none so no geometric rectangle remains underneath. Use the `--game-control-art`, palette, slice and edge tokens from `ArenaRetro.module.css` (with fallbacks for portals), and update the material for selected/hover states. Do not replace this with corner drawings over ordinary CSS buttons. Preserve the intentional shapes of illustrated playing cards, dice, avatars and charts; never skew text or clip focus rings to decorate a control. Material sources and prompts: `docs/bete-de-concours/ui-control-material-provenance.json`.
- Reuse `src/components/placard/KqPrintedArt.tsx` for destination illustrations in navigation controls. Keep page and section headings free of decorative vignettes. Keep text, amounts and interactions in HTML. Artwork provenance is recorded in `docs/bete-de-concours/ui-print-provenance.json` and `docs/bete-de-concours/ui-navigation-provenance.json`.
- Content surfaces use the quieter printed sheets in `public/placard/ui/panel-*-v1.webp`, with `--game-panel-art`, palette, slice and edge tokens. Keep their native background/border transparent so the illustrated contour stays visible. Reserve framed sheets for main panels and key numbers; use simple ink rules for rows inside a register. Keep charts, cards, dice and map geometry intact. Use `KqChapterHeading.tsx` for chapter headings, and give existing scenes space without hiding costs or the next action on mobile. Panel prompts and processing: `docs/bete-de-concours/ui-panel-material-provenance.json`.
- Across game screens, lead with the player's key numbers, a useful visualization, and the next action. Keep labels short; put secondary explanations and formulas in expandable details.
- Use one clear heading per section. Do not add decorative uppercase overlines, repeated game/section branding, or slogans above titles. Keep short context labels only when they convey useful state, progress, dates, quantities or distinctions the title does not already express.
- Reuse `src/components/placard/KqVisuals.tsx` for progress toward a real goal, comparable quantities, and parts of a total. Preserve existing useful interactive charts and the game's cream, teal, gold and ink palette.
- Use `--game-surface-warm` for warm game panels and accents: warm apricot orange, alongside cream surfaces. Do not reintroduce the former brown panel backgrounds or pale peach.
- Show actual data with units and readable values. Never invent history, mix different units on a common scale, present an estimate as a result, or treat missing data as zero. The server's offered amounts remain authoritative.
- Preserve visible costs, prerequisites, errors and confirmation details. Graphs must work at 320 px, by keyboard where interactive, and without relying on colour alone.

## Quota-conscious workflow

- Prefer one agent for a bounded task. Delegate only a distinct, substantial investigation or review when the benefit justifies the extra context; send a focused brief instead of the full conversation where possible.
- For continued game UX work, read `docs/bete-de-concours/ux-progress.json` first. Read only the relevant audit section and source files; do not reload the entire audit or repeat a completed audit by default.
- Group related small changes into one screen-level task with a clear finish condition. Separate required fixes from optional polish; do not turn each completion into an unbounded new audit.
- Pour le Quartier, prendre au plus trois spécialistes simultanés, chacun sur des fichiers distincts. Les rôles et leur vérification sont décrits dans [l’équipe Codex](docs/bete-de-concours/equipe-codex.md).
- Charger les disciplines utiles depuis le routeur local. Avant toute mise à jour des [skills tiers](.agents/third-party/awesome-gamedev-agent-skills/manifest.json), comparer les fichiers au SHA du manifeste et examiner les scripts avant usage.
- Pour le village, conserver la boucle Fiber à la demande. Pour le créateur et les intérieurs, réutiliser leur renderer Three.js. Rejouer le geste signalé sur les composants joués avec un profil fictif. Pour le tutoriel, distinguer première partie et reprise. Si une action écrit, vérifier son effet unique après reconnexion. Préciser version, matériel ou émulation et limites.
- Keep search output bounded and tool logs concise. Read targeted ranges rather than whole large files. Use existing scripts before creating another harness.
- Run relevant tests once after changes; rerun after a failure or material change. Preserve payment, data-loss, accessibility and migration checks when affected. Broad checks belong at shared-code changes or integration milestones.
- Keep updates concise. Report the verified outcome and any open decision first. Separate proposals, local tests, integration and observed production behavior. For authorized changes, update the project checkpoint with evidence and the next task. For read-only work, report findings in chat.

## Coordination, vérification et reprises

- Pour une mission longue, préciser le résultat, les limites et la preuve de fin. Enchaîner les tâches autorisées sans attendre de relance. Utiliser le mode persistant pour les essais successifs si le client le permet. Respecter le budget et signaler une limite réelle. Voir les [profils de travail](docs/environnement-codex.md#profils-de-travail).
- Avant d’écrire, relever la branche, le commit, les modifications et les copies de travail ouvertes. Isoler les chantiers concurrents avec Git worktree ou des branches distinctes. Ne jamais écraser, masquer ni inclure le travail d’un autre chantier. Une seule intégration après relecture de la tête cible, contrôle du diff et tests de la version réunie. Aucun envoi forcé.
- Après les tests ciblés d’une modification des sauvegardes, droits, paiements, classements ou calculs économiques, confier à `contre_verification` les critères, la base, le diff final et les preuves de la même version. Corriger les écarts et refaire les contrôles affectés. Signaler toute seconde lecture indisponible.
- Pour un geste filmé, examiner avant, pendant et après l’action. Relever les instants, séparer les observations des hypothèses et reproduire avec des données fictives. Utiliser [l’extraction locale](docs/environnement-codex.md#preuve-vidéo) si utile. Garder les captures, les données privées et les fichiers de reprise personnels hors du dépôt.
- Dans le suivi privé disponible, séparer les projets et chantiers. Pour chaque jalon autorisé, conserver la décision, la version, les preuves, le point ouvert et la prochaine vérification. Vérifier la version réelle à la reprise. En lecture seule, restituer ce point en réponse.

## Référencement de la boutique

Pour un cycle SEO, partir du [mandat et des limites de publication](.agents/seo/mandat.md), du [dernier bilan](.agents/seo/reports/) et de la [file de travail](.agents/seo/backlog.md). Charger ensuite seulement la compétence et les sources utiles au lot.

## Spécialistes du site et du jeu

Pour choisir un rôle boutique ou jeu, suivre le [guide de l’environnement Codex](docs/environnement-codex.md). Pour un petit correctif, diagnostiquer, corriger puis vérifier le parcours concerné. Pour une refonte importante, Astra tient le dossier Spec Kit Lean actif et attribue à chaque intervenant ses chemins, son critère de réussite et ses fichiers. Charger les skills techniques à la demande. Préserver le prix juste dès 1 g et soumettre tout changement de politique tarifaire à Sylvain.

Pour un lot de discussions, leçons ou quiz, Astra fixe les identifiants et confie au plus deux lots d’exécution simultanés à l’[équipe éditoriale](docs/bete-de-concours/narration/production.md). Mobiliser `lcb-narrative-writing`, `lcb-learning-content` ou `lcb-editorial-validation` selon la tâche. Toute publication passe par un relecteur distinct de son auteur.

Dans `.agents/skills/`, mobiliser `$lcb-jeu-3d` pour les scènes et la progression, `$lcb-seo` pour la recherche organique et `$lcb-ui-ux` pour les parcours et les interfaces. Pour une interaction en scène, associer jeu et UI autour du même geste et de la même capture. Pour une page d’acquisition, associer SEO et UI autour de la même URL. La [configuration du projet](.codex/config.toml) fixe les modèles par défaut. Si un modèle précis est demandé, distinguer sa présence au catalogue de son exécution et signaler tout écart. Confier à chaque intervenant une question, les fichiers utiles et une preuve attendue, puis centraliser les modifications. Garder la comptabilité sur le Mac mini. Utiliser d’abord les outils déjà présents. Obtenir l’accord de Sylvain avant tout abonnement, achat de crédits, essai à renouvellement payant ou génération facturée. Une mission de diagnostic se termine par ses preuves et ses propositions. La réalisation d’une refonte, un changement de gameplay ou un déploiement nécessitent une demande distincte.

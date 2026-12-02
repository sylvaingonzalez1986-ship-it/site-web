import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Launcher } from "chrome-launcher";
import puppeteer from "puppeteer-core";
import sharp from "sharp";
import { createQuarterTeamFixture } from "./audit-quarter-team-scenarios.mjs";

export const calendarAuditEntry = `
  import React, { useState } from 'react';
  import { createRoot } from 'react-dom/client';
  import { VillagePrototype } from '/src/components/placard/world/VillagePrototype';
  import BuildingRoom from '/src/components/placard/world/BuildingRoom';
  import { KqQuarterTeamAccess } from '/src/components/placard/KqQuarterTeamAccess';
  import { KqStaffRecoveryProvider } from '/src/components/placard/KqStaffRecoveryContext';
  import styles from '/src/components/placard/PlacardPlayerShell.module.css';
  const noop = () => {};
  function Fixture() {
    const [room, setRoom] = useState(null);
    const navigate = React.useCallback(href => setRoom(new URL(href, location.origin).searchParams.get('room')), []);
    return <KqStaffRecoveryProvider ownerId="world-audit-player">
      <VillagePrototype onNavigate={noop} onNavigateHref={navigate} onOpenOverview={noop} activityOpen={!!room}>
        <KqQuarterTeamAccess onAvailabilityChange={noop} />
        {room && <div className={styles.worldPanel} onClick={event => {
          const anchor = event.target.closest('a');
          if (anchor?.getAttribute('href') === '/arene/placard?view=hub') {
            event.preventDefault();
            navigate(anchor.href);
          }
        }}><BuildingRoom id={room} onNavigate={navigate} /></div>}
      </VillagePrototype>
    </KqStaffRecoveryProvider>;
  }
  createRoot(document.getElementById('main-content')).render(<Fixture />);
`;

export const calendarCostProbe = `
  import { _roots as fiberRoots } from '@react-three/fiber';
  window.__villageGeometry = measureSeasonCache => {
    const canvas = document.querySelector('canvas[data-village-ready="true"]');
    const scene = fiberRoots.get(canvas)?.store.getState().scene;
    if (!scene) throw new Error('Scène Fiber indisponible');
    const geometries = new Set(), buffers = new Set(), morphBuffers = new Set();
    // The CPU cache keeps one Float32Array copy of position on these six batches.
    const seasonalBatches = new Set(['crown', 'crownWarm', 'spring-blossom', 'summer-blossom', 'wildflowers', 'autumn-litter']
      .map(layer => 'landscape-' + layer));
    let seasonPositionCacheBytes = 0;
    const size = collection => [...collection].reduce((total, buffer) => total + buffer.byteLength, 0);
    const add = attribute => {
      const buffer = (attribute?.data?.array ?? attribute?.array)?.buffer;
      if (buffer) buffers.add(buffer);
    };
    scene.traverse(object => {
      const geometry = object.geometry;
      if (!geometry || geometries.has(geometry)) return;
      geometries.add(geometry);
      Object.values(geometry.attributes).forEach(add);
      for (const attribute of Object.values(geometry.morphAttributes).flat()) {
        add(attribute);
        morphBuffers.add((attribute.data?.array ?? attribute.array).buffer);
      }
      if (measureSeasonCache && seasonalBatches.has(object.name)) seasonPositionCacheBytes += geometry.getAttribute('position').array.length * Float32Array.BYTES_PER_ELEMENT;
      add(geometry.index);
    });
    return { geometries: geometries.size, buffers: buffers.size,
      bytes: size(buffers), morphBytes: size(morphBuffers), seasonPositionCacheBytes, aspect: canvas.width / canvas.height };
  };
`;

const output = resolve(process.env.VILLAGE_CALENDAR_OUTPUT ?? "output/calendrier-culture/village");
const district = "canvas[data-village-ready=true]";
const sign = "[data-village-season]";
const scenarios = [
  ["printemps", 106, 720, "spring", "day"],
  ["ete", 198, 720, "summer", "day"],
  ["automne", 290, 720, "autumn", "day"],
  ["hiver", 16, 720, "winter", "day"],
  ["aube", 198, 390, "summer", "dawn"],
  ["soir", 198, 1170, "summer", "dusk"],
  ["nuit", 198, 1380, "summer", "night"],
];

async function contactSheet(file, frames) {
  const width = 680, height = 425, caption = 33;
  const items = [];
  for (const [i, [frame, title]] of frames.entries()) {
    const left = i % 2 * width, top = Math.floor(i / 2) * (height + caption);
    items.push({ input: await sharp(resolve(output, frame + ".png")).resize(width, height).png().toBuffer(), left, top });
    const label = Buffer.from(`<svg width="${width}" height="${caption}"><text x="12" y="23" font-family="sans-serif" font-size="16" fill="#213e35">${title}</text></svg>`);
    items.push({ input: label, left, top: top + height });
  }
  await sharp({ create: { width: width * 2, height: (height + caption) * Math.ceil(frames.length / 2), channels: 3, background: "#f3e6c8" } })
    .composite(items).webp({ quality: 92 }).toFile(resolve(output, file + ".webp"));
}

// Sample open water in the fixed desktop framing, away from signs, birds and the boat.
async function seaColor(image) {
  const sample = await sharp(image).extract({ left: 530, top: 122, width: 24, height: 18 }).png().toBuffer();
  const { channels } = await sharp(sample).stats();
  return channels.slice(0, 3).map(channel => channel.mean);
}

// Mean channel difference across the village/shore, leaving the overlay landmarks alone.
async function landscapeDifference(first, second) {
  const crop = { left: 165, top: 290, width: 900, height: 410 };
  const [a, b] = await Promise.all([first, second].map(name =>
    sharp(resolve(output, name + ".png")).extract(crop).removeAlpha().raw().toBuffer()));
  return a.reduce((total, value, i) => total + Math.abs(value - b[i]), 0) / a.length;
}

export async function auditVillageCalendar(origin, server) {
  await mkdir(output, { recursive: true });
  const team = await createQuarterTeamFixture(server);
  const browser = await puppeteer.launch({ executablePath: Launcher.getInstallations()[0], headless: true,
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(60000);
    const errors = [];
    const writes = [];
    page.on("pageerror", error => errors.push(error.message));
    const startedAt = team.snapshot().context.businessStartedAt;
    const dayMs = 4 * 60 * 60 * 1000;
    let serverNowMs = Date.parse(startedAt) + 152 * dayMs - 5000;
    await page.setRequestInterception(true);
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.pathname.startsWith("/api/") && !["GET", "HEAD"].includes(request.method())) {
        writes.push(`${request.method()} ${url.pathname}`);
      }
      if (url.pathname === "/api/arena/placard/equipment") {
        return void request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({
          activeRun: true, cashCents: 125000, readyLotCount: 3, availableFlowerCount: 2,
          businessClock: { startedAt, serverNow: new Date(serverNowMs).toISOString() },
        }) });
      }
      if (url.pathname === "/api/arena/placard/staff") return void team.handle(request);
      if (url.origin === origin && !url.pathname.startsWith("/api/") || ["blob:", "data:"].includes(url.protocol)) return void request.continue();
      void request.abort();
    });
    const paint = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    async function preview(day, minute, season, phase, weather = "clear") {
      await page.evaluate(({ day, minute, weather }) => {
        history.replaceState(null, "", `?villageDay=${day}&villageMinute=${minute}&villageWeather=${weather}`);
        window.dispatchEvent(new PopStateEvent("popstate"));
      }, { day, minute, weather });
      await page.waitForSelector(`${sign}[data-village-season="${season}"][data-village-phase="${phase}"] [role=meter][aria-valuenow="${minute}"]`);
      await paint();
    }
    const capture = name => page.screenshot({ path: resolve(output, name + ".png") });
    const scenery = async name => {
      await page.$eval(sign, node => node.style.visibility = "hidden");
      try { await capture(name); }
      finally { await page.$eval(sign, node => node.style.visibility = ""); }
    };
    await page.setViewport({ width: 1280, height: 800 });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.goto(origin + "/?villageDay=1&villageMinute=720", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(district);
    await page.waitForSelector("[data-team-expanded] [data-team-close]");
    await page.click("[data-team-close]");
    await page.waitForSelector("[data-team-player-time]");
    await page.evaluate(() => document.fonts.ready);
    const canvas = await page.$(district);
    for (const [file, day, minute, season, phase] of scenarios) {
      await preview(day, minute, season, phase);
      assert.ok(await page.evaluate(node => node === document.querySelector("canvas"), canvas));
      assert.notEqual(await canvas.evaluate(node => node.dataset.motionState), "running");
      await scenery(file);
    }
    await contactSheet("saisons", [["printemps", "Printemps"], ["ete", "Été"], ["automne", "Automne"], ["hiver", "Hiver"]]);
    await contactSheet("journee", [["aube", "6 h 30 · Aube"], ["ete", "12 h · Journée"], ["soir", "19 h 30 · Crépuscule"], ["nuit", "23 h · Nuit"]]);
    const comparisons = [["printemps", "Printemps"], ["ete", "Été"], ["automne", "Automne"], ["hiver", "Hiver"]];
    if (comparisons.every(([file]) => existsSync(resolve(output, "../village-avant", file + ".png")))) {
      await contactSheet("avant-apres", comparisons.flatMap(([file, label]) => [
        ["../village-avant/" + file, label + " · Avant"], [file, label + " · Après"],
      ]));
    }
    const dayColor = await seaColor(resolve(output, "ete.png"));
    const nightColor = await seaColor(resolve(output, "nuit.png"));
    assert.ok(dayColor[1] > nightColor[1] + 60, "The sea darkens with the landscape");
    await preview(199, 720, "summer", "day");
    const nextDayColor = await seaColor(await page.screenshot());
    assert.ok(nextDayColor.every((channel, i) => Math.abs(channel - dayColor[i]) < 10), "Daylight returns after night");
    const transitions = [
      [["automne-nov16", 321, "autumn", "16 novembre"], ["automne-nov30", 335, "autumn", "30 novembre"],
        ["hiver-dec01", 336, "winter", "1ᵉʳ décembre"], ["hiver-dec13", 348, "winter", "13 décembre"]],
      [["hiver-fev16", 47, "winter", "16 février"], ["hiver-fev29", 60, "winter", "29 février"],
        ["printemps-mar01", 61, "spring", "1ᵉʳ mars"], ["printemps-mar15", 75, "spring", "15 mars"]],
    ];
    const transitionDifferences = [];
    for (const [i, sequence] of transitions.entries()) {
      for (const [name, day, season] of sequence) {
        await preview(day, 720, season, "day");
        await scenery(name);
      }
      const adjacent = await landscapeDifference(sequence[1][0], sequence[2][0]);
      const full = await landscapeDifference(sequence[0][0], sequence[3][0]);
      assert.ok(full > 1 && adjacent < full / 2, `Progression visuelle douce au changement de saison (${adjacent} / ${full})`);
      transitionDifferences.push({ adjacent, full });
      await contactSheet(i === 0 ? "automne-hiver" : "hiver-printemps", sequence.map(([name, , , title]) => [name, title]));
    }
    await preview(198, 720, "summer", "day", "rain");
    await scenery("ete-pluie");
    const rainDifference = await landscapeDifference("ete", "ete-pluie");
    assert.ok(rainDifference > 1, "La météo modifie la lumière et les sols d'une même journée");
    await page.focus('[data-village-building="shop"]');
    await page.keyboard.press("Enter");
    await page.waitForSelector('[data-building="shop"] a[href*="room=shop"]');
    await page.focus('[data-building="shop"] a[href*="room=shop"]');
    await page.keyboard.press("Enter");
    const roomCanvas = '[data-building-room="shop"] canvas[data-live="true"]';
    await page.waitForSelector(`${roomCanvas}[data-outdoor-season="summer"][data-outdoor-weather="rain"]`);
    await paint();
    await capture("interieur-ete-pluie");
    await page.evaluate(() => {
      history.replaceState(null, "", "?villageDay=16&villageMinute=720&villageWeather=clear");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.waitForSelector(`${roomCanvas}[data-outdoor-season="winter"][data-outdoor-weather="clear"]`);
    await paint();
    await capture("interieur-hiver");
    await page.click('[data-building-room="shop"] a[href$="view=hub"]');
    await page.waitForSelector(sign, { visible: true });
    await preview(198, 1380, "summer", "night");
    await page.focus('[data-village-building="bank"]');
    await page.keyboard.press("Enter");
    await page.waitForSelector('[data-building="bank"]');
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement?.getAttribute("data-village-building") === "bank");
    for (const [width, height] of [[320, 680], [844, 390]]) {
      await page.setViewport({ width, height, isMobile: true, hasTouch: true });
      await page.waitForSelector(district, { visible: true });
      await page.waitForSelector('[aria-label="Vue 3D du quartier"] [role="status"]', { hidden: true });
      await page.click('[aria-label="Recentrer la vue isométrique"]');
      await paint();
      const layout = await page.evaluate(selector => {
        const box = document.querySelector(selector).getBoundingClientRect();
        const overlaps = [...document.querySelectorAll("fieldset button,[data-team-open],header summary,header button")].flatMap(node => {
          const r = node.getBoundingClientRect();
          if (!r.width || !r.height || r.x >= box.right || r.right <= box.x || r.y >= box.bottom || r.bottom <= box.y) return [];
          const label = node.getAttribute("aria-label") ?? node.getAttribute("title") ?? node.textContent.trim();
          return [{ label, bounds: r.toJSON() }];
        });
        const viewport = { width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth };
        const clear = !overlaps.length && box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight && viewport.scrollWidth <= innerWidth;
        return { clear, overlaps, viewport, sign: box.toJSON() };
      }, sign);
      await capture("nuit-" + width);
      assert.ok(layout.clear, `Indicateur et commandes à ${width} px : ${JSON.stringify(layout)}`);
      await page.click("[data-village-settings] > summary");
      const menuFits = await page.$eval("[data-village-settings][open] [role=group]", (menu, selector) => {
        const bounds = menu.getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= innerWidth && bounds.bottom <= innerHeight
          && bounds.top >= document.querySelector(selector).getBoundingClientRect().bottom;
      }, sign);
      assert.ok(menuFits, `Réglages ouverts à ${width} px sans masquer la date`);
      await page.click("[data-village-settings] > summary");
    }
    await page.click("[data-village-motion-toggle]");
    await page.waitForSelector('canvas[data-motion-state="running"]');
    await page.waitForFunction(() => Number(document.querySelector("canvas").dataset.motionTime) > .08);
    const metrics = await page.$eval("canvas", async node => {
      const frames = [];
      let previous = node.dataset.renderFrames;
      const deadline = performance.now() + 10_000;
      while (frames.length < 12 && performance.now() < deadline) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const d = node.dataset;
        if (d.renderFrames === previous) continue;
        previous = d.renderFrames;
        frames.push({ intervalMs: Number(d.frameInterval), submitMs: Number(d.renderSubmitMs) });
      }
      return { frames, drawCalls: Number(node.dataset.drawCalls), triangles: Number(node.dataset.triangles),
        geometries: Number(node.dataset.geometries), textures: Number(node.dataset.textures), dpr: Number(node.dataset.dpr) };
    });
    assert.equal(metrics.frames.length, 12, "Le rendu mobile doit produire 12 images mesurables après la reprise des animations");
    // Keep touch emulation so resizing does not reload and reset the motion preference.
    await page.setViewport({ width: 1280, height: 800, isMobile: true, hasTouch: true });
    await preview(198, 720, "summer", "day", "rain");
    await page.waitForSelector('canvas[data-motion-state="running"]');
    await scenery("ete-pluie-animee");
    await page.click("[data-village-motion-toggle]");
    // Leave preview and resynchronise the same saved game just before midnight.
    await page.evaluate(() => {
      history.replaceState(null, "", "/"); window.dispatchEvent(new PopStateEvent("popstate"));
      window.dispatchEvent(new Event("kq:equipment-updated"));
    });
    await page.waitForSelector(`${sign}[data-village-season="spring"] [aria-valuenow="1439"]`);
    await page.waitForSelector(`${sign}[data-village-season="summer"] [aria-valuenow="0"]`);
    assert.match(await page.$eval(sign, node => node.textContent), /1 juin 2024/);
    serverNowMs += 5000;
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector(district);
    await page.waitForSelector(`${sign}[data-village-season="summer"][data-village-phase="night"]`);
    await paint();
    const restoredColor = await seaColor(await page.screenshot());
    assert.ok(restoredColor[1] < dayColor[1] - 60, "A reloaded night uses night lighting");
    serverNowMs = Date.parse(startedAt) + (305 * dayMs) + (dayMs / 2);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector(district);
    await page.waitForSelector(`${sign}[data-village-season="autumn"][data-village-phase="day"]`);
    assert.match(await page.$eval(sign, node => node.textContent), /1 novembre 2024/);
    await paint();
    await capture("retour-novembre");
    assert.equal(team.mutations(), 0);
    assert.deepEqual(writes, [], "Les variantes, la pluie et les passages d'une saison ne modifient aucune donnée");
    assert.deepEqual(errors, []);
    await writeFile(resolve(output, "rapport.json"), JSON.stringify({ passed: true, renderer: "Chromium SwiftShader",
      browser: await browser.version(),
      viewports: [[1280, 800], [320, 680], [844, 390]], scenarios, midnight: true, seasonChange: true,
      transitionDifferences, rainDifference, indoorWeatherSync: true, reload: true, longAbsence: true,
      sameCanvas: true, keyboardAtNight: true, reducedMotion: true, dayColor, nightColor, restoredColor, metrics, writes, errors }, null, 2));
  } finally { await browser.close(); }
}

export async function auditVillageCalendarCost(origin, baseline, sources) {
  await mkdir(output, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: Launcher.getInstallations()[0], headless: true,
    args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage();
    const diagnostics = [];
    page.on("pageerror", error => diagnostics.push(error.message));
    await page.setCacheEnabled(false);
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
    await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
    await page.setRequestInterception(true);
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.pathname === "/api/arena/placard/equipment") {
        return void request.respond({ status: 200, contentType: "application/json", body: JSON.stringify({
          activeRun: true, cashCents: 125000, readyLotCount: 3, availableFlowerCount: 2,
          businessClock: { startedAt: "2026-11-18T08:00:00.000Z", serverNow: "2026-11-18T08:00:00.000Z" },
        }) });
      }
      if (url.origin === origin && !url.pathname.startsWith("/api/")) return void request.continue();
      void request.abort();
    });
    await page.evaluateOnNewDocument(() => {
      const observer = new MutationObserver(() => {
        if (!document.querySelector("canvas[data-village-ready=true]")) return;
        performance.mark("village-ready");
        observer.disconnect();
      });
      observer.observe(document, { subtree: true, attributes: true, attributeFilter: ["data-village-ready"] });
    });
    await page.goto(origin + "/?villageDay=198&villageMinute=720&villageWeather=clear", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(district, { timeout: 30_000 }).catch(error => {
      throw new Error(`${error.message}\n${diagnostics.join("\n")}`);
    });
    await page.waitForSelector(`${sign}[data-village-season="summer"][data-village-phase="day"]`);
    const result = await page.evaluate(measureSeasonCache => ({
      navigationToReadyMs: Math.round(performance.getEntriesByName("village-ready")[0].startTime),
      geometry: window.__villageGeometry(measureSeasonCache),
    }), !baseline);
    assert.ok(result.navigationToReadyMs > 0 && result.geometry.bytes > 0);
    if (!baseline) assert.ok(result.geometry.seasonPositionCacheBytes > 0, "Les buffers CPU de déformation doivent être comptés");
    const report = { baseline, sources, browser: await browser.version(), renderer: "SwiftShader",
      browserCache: "fresh browser context, HTTP cache disabled", view: "summer clear noon, reduced motion, 1280×800 DPR 1", ...result };
    await writeFile(resolve(output, baseline ? "cout-avant.json" : "cout-apres.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report));
  } finally { await browser.close(); }
}

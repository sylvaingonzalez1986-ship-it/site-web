import { ESTRAN } from "./world/estran-materials";
import { getKqCareProductArtwork } from "@/lib/kanab-quest-care-artwork";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { KqCareShelfProduct } from "./KqCareShelf";

type ProductShape = NonNullable<KqCareShelfProduct["shape"]>;
type ProductArt = Pick<KqCareShelfProduct, "id" | "name" | "family" | "shape">;
type Packaging = { shape: ProductShape; body: number; cap: number; ink: string; caption: string };
const COLORS = {
  feed: { body: 0x134c43, cap: 0x397666, ink: "#245f4c" },
  mineral: { body: 0xf3ebd2, cap: 0x296081, ink: "#25586b" },
  soil: { body: 0xd4b680, cap: 0x887446, ink: "#4f522c" },
  release: { body: 0xe9e5d8, cap: 0x8e7038, ink: "#474d29" },
};

const PACKAGING: Record<string, Packaging> = {
  "WAREHOUSE-NUTRITION-BASE": { ...COLORS.feed, shape: "jug", caption: "NOVAMAX GROW" },
  "WAREHOUSE-NUTRITION-SUPPLEMENT": { body: 0x684933, cap: 0xe9e6d7, ink: "#594730", shape: "bottle", caption: "CALMAG" },
  "CARE-ORGANIC-FEED": { ...COLORS.feed, shape: "bottle", caption: "ENGRAIS ORGANIQUE" },
  "CARE-SEAWEED": { ...COLORS.feed, cap: 0x987245, shape: "bottle", caption: "EXTRAIT D’ALGUES" },
  "CARE-COMPOST-TEA": { ...COLORS.soil, body: 0x68422d, shape: "jug", caption: "THÉ DE COMPOST" },
  "CARE-VERMICOMPOST": { ...COLORS.soil, shape: "bag", caption: "LOMBRICOMPOST" },
  "CARE-PERLITE": { ...COLORS.soil, body: 0xdddfd1, shape: "bag", caption: "PERLITE" },
  "CARE-IRON": { ...COLORS.mineral, cap: 0x914d33, shape: "bottle", caption: "FER CHÉLATÉ" },
  "CARE-SHADE": { ...COLORS.soil, body: 0x416559, shape: "sachet", caption: "FILET D’OMBRAGE" },
  "CARE-BLUE-TRAPS": { ...COLORS.mineral, body: 0x507889, shape: "box", caption: "PLAQUES BLEUES" },
  "CARE-APHIDIUS": { ...COLORS.release, shape: "bottle", caption: "APHIDIUS" },
  "CARE-PHYTOSEIULUS": { ...COLORS.release, cap: 0x8c4c46, shape: "bottle", caption: "PHYTOSEIULUS" },
  "CARE-SWIRSKII": { ...COLORS.release, shape: "sachet", caption: "SWIRSKII" },
  "CARE-ORIUS": { ...COLORS.release, cap: 0x436452, shape: "bottle", caption: "ORIUS" },
  "CARE-CHRYSOPERLA": { ...COLORS.release, shape: "box", caption: "CHRYSOPERLA" },
  "CARE-COCCINELLA": { ...COLORS.release, cap: 0x814b42, shape: "box", caption: "COCCINELLA" },
};

export function carePackaging(product: ProductArt): Packaging {
  const design = PACKAGING[product.id] ?? {
    ...(product.family === "Substrats" ? COLORS.soil : product.family === "Protéger" ? COLORS.release : COLORS.feed),
    caption: product.name.toLocaleUpperCase("fr"), shape: "bottle" as const,
  };
  return product.shape ? { ...design, shape: product.shape } : design;
}

function texture(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (context) paint(context);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function label(design: Packaging) {
  return texture(256, 150, context => {
    context.fillStyle = "#f4e5bf";
    context.fillRect(0, 0, 256, 150);
    context.fillStyle = design.ink;
    context.fillRect(0, 0, 256, 22);
    context.fillRect(0, 136, 256, 14);
    context.strokeStyle = design.ink;
    context.lineWidth = 2;
    context.strokeRect(9, 29, 238, 100);
    context.beginPath();
    context.ellipse(128, 58, 24, 11, -.52, 0, Math.PI * 2);
    context.fill();
    context.textAlign = "center";
    context.font = "bold 28px Georgia";
    context.fillText(design.caption, 128, 107, 226);
  });
}

function wood() {
  const map = texture(512, 96, context => {
    const color = context.createLinearGradient(0, 0, 0, 96);
    color.addColorStop(0, "#ddaa72");
    color.addColorStop(.64, "#b47b49");
    color.addColorStop(1, "#885333");
    context.fillStyle = color;
    context.fillRect(0, 0, 512, 96);
    for (let index = 0; index < 64; index++) {
      const y = (index * 37) % 97;
      context.strokeStyle = index % 3 === 0 ? "#fff0bc37" : "#59331c28";
      context.beginPath();
      context.moveTo(0, y);
      context.bezierCurveTo(144, y - 5, 283, y + 6, 512, y);
      context.stroke();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  return map;
}

function contactShadow() {
  return texture(64, 64, context => {
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "#311e15aa");
    gradient.addColorStop(.55, "#311e1560");
    gradient.addColorStop(1, "#311e1500");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
  });
}

function productModel(design: Packaging) {
  const object = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: design.body, ...ESTRAN.enamel });
  const cap = new THREE.MeshStandardMaterial({ color: design.cap, ...ESTRAN.canvas });
  const sticker = new THREE.MeshStandardMaterial({ map: label(design), roughness: .84 });
  function part(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    object.add(mesh);
  }
  // One merged draw for the closure grip, regardless of tooth count.
  function grip(radius: number, x: number, y: number) {
    const segments = 18;
    const ribs = Array.from({ length: segments }, (_, index) => {
      const angle = index * Math.PI * 2 / segments;
      return new THREE.BoxGeometry(.035, .211, .022).rotateY(-angle)
        .translate(x + Math.sin(angle) * radius, y, Math.cos(angle) * radius);
    });
    const combined = mergeGeometries(ribs);
    ribs.forEach(rib => rib.dispose());
    if (combined) part(combined, cap, 0, 0);
  }
  const { shape } = design;
  if (shape === "jug") {
    part(new RoundedBoxGeometry(1.66, 1.48, .73, 2, .14), shell, 0, .74);
    part(new RoundedBoxGeometry(.65, .19, .23, 2, .08), shell, .3, 1.78);
    part(new RoundedBoxGeometry(.2, .32, .25, 2, .08), shell, .62, 1.62);
    part(new RoundedBoxGeometry(.2, .32, .25, 2, .08), shell, -.02, 1.62);
    part(new THREE.CylinderGeometry(.24, .24, .29, 20), cap, -.54, 1.56);
    grip(.234, -.54, 1.56);
    part(new RoundedBoxGeometry(1.45, .076, .65, 1, .025), shell, 0, .098);
    part(new THREE.PlaneGeometry(1.32, .79), sticker, 0, .67, .368);
  } else if (shape === "bottle") {
    part(new RoundedBoxGeometry(.97, 1.53, .58, 2, .13), shell, 0, .765);
    part(new THREE.CylinderGeometry(.22, .29, .22, 20), shell, 0, 1.57);
    part(new THREE.CylinderGeometry(.29, .292, .29, 24), cap, 0, 1.76);
    part(new THREE.PlaneGeometry(.78, .87), sticker, 0, .71, .293);
    grip(.285, 0, 1.76);
    part(new RoundedBoxGeometry(.89, .085, .54, 1, .022), shell, 0, .072);
  } else {
    const width = shape === "bag" ? 1.45 : 1.17;
    const height = shape === "bag" ? 1.8 : 1.48;
    const depth = shape === "bag" ? .55 : shape === "sachet" ? .16 : .44;
    part(new RoundedBoxGeometry(width, height, depth, 2, Math.min(.13, depth / 3)), shell, 0, height / 2);
    if (shape !== "box") {
      part(new RoundedBoxGeometry(width * .86, .115, depth * .58, 2, .025), cap, 0, height);
      part(new RoundedBoxGeometry(width * .92, .09, depth * .82, 2, .025), shell, 0, .09);
    }
    if (shape === "box") {
      part(new RoundedBoxGeometry(width * .986, .04, depth * 1.015, 1, .014), cap, 0, height - .14);
    } else {
      part(new RoundedBoxGeometry(width * .77, .022, depth * .62, 1, .01), cap, 0, height + .052);
    }
    part(new THREE.PlaneGeometry(width * .83, height * .56), sticker, 0, height * .52, depth / 2 + .004);
  }
  object.rotation.y = -.21;
  return object;
}

function dispose(object: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  object.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry.dispose();
    if (child.material instanceof THREE.Material) materials.add(child.material);
  });
  materials.forEach(material => {
    if (material instanceof THREE.MeshStandardMaterial || material instanceof THREE.MeshBasicMaterial) material.map?.dispose();
    material.dispose();
  });
}

export function mountCareShelfScene(canvas: HTMLCanvasElement, track: HTMLDivElement, products: readonly ProductArt[], translate = (text: string) => text) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  } catch {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const stage = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 30);
  camera.position.set(0, 3.9, 12);
  camera.lookAt(0, .15, 0);
  stage.add(new THREE.HemisphereLight(0xffefd7, 0x87664d, 2.2));
  const key = new THREE.DirectionalLight(0xfff0d7, 2.5);
  key.position.set(-5, 7, 5);
  stage.add(key);
  const plankMap = wood();
  const plank = new THREE.Mesh(new THREE.BoxGeometry(1, .17, 1.85), new THREE.MeshStandardMaterial({ map: plankMap, ...ESTRAN.timber }));
  plank.position.y = -1.02;
  stage.add(plank);
  const shade = new THREE.MeshBasicMaterial({ map: contactShadow(), transparent: true, depthWrite: false });
  // A registered illustration is drawn once, in HTML over the shelf.
  const models = products.filter(product => !getKqCareProductArtwork(product.id)).map(product => {
    const slot = new THREE.Group();
    const design = carePackaging(product);
    const model = productModel({ ...design, caption: translate(design.caption) });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.2), shade);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = .003;
    slot.position.y = -.934;
    slot.add(shadow, model);
    stage.add(slot);
    return { id: product.id, slot, model };
  });
  // A soft, divided window reflection on the plank. It works underneath both
  // the HTML illustrations and WebGL packaging, without moving their anchors.
  const windowLight = texture(128, 16, context => {
    const band = context.createLinearGradient(0, 0, 128, 0);
    for (const [at, alpha] of [[0, 0], [.28, .9], [.33, .18], [.38, .95], [.71, .72], [1, 0]]) {
      band.addColorStop(at, `rgba(255,244,183,${alpha})`);
    }
    context.fillStyle = band;
    context.fillRect(0, 0, 128, 16);
  });
  const reflection = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.84),
    new THREE.MeshBasicMaterial({ map: windowLight, transparent: true, depthWrite: false, toneMapped: false }));
  reflection.rotation.x = -Math.PI / 2;
  reflection.position.y = -.934;
  reflection.renderOrder = -1;
  stage.add(reflection);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0, timer = 0, started = 0, targetX = 0;
  let lost = false, disposed = false, inView = true;
  let selected: string | undefined;
  const visible = () => !disposed && !lost && inView && !document.hidden;
  function illuminate(now: number) {
    timer = 0;
    if (!visible()) return;
    if (!started) started = now;
    const t = reduced.matches ? 1 : Math.min(1, (now - started) / 2800);
    reflection.position.x = targetX + (.5 - .5 * Math.cos(Math.PI * t) - 1) * reflection.scale.x * .64;
    reflection.material.opacity = (selected ? .24 : .10) + .22 * Math.sin(Math.PI * t);
    renderer.render(stage, camera);
    canvas.dataset.ready = "true";
    if (t < 1) timer = window.setTimeout(() => illuminate(performance.now()), 90);
  }
  function paint() {
    frame = 0;
    if (!visible()) return;
    const { width, height, left } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    if (canvas.width !== Math.floor(width * renderer.getPixelRatio()) || canvas.height !== Math.floor(height * renderer.getPixelRatio())) {
      renderer.setSize(width, height, false);
    }
    const units = 2.57 / height;
    camera.left = -width * units / 2;
    camera.right = width * units / 2;
    camera.top = 1.285;
    camera.bottom = -1.285;
    camera.updateProjectionMatrix();
    plank.scale.x = width * units + 2;
    plankMap.repeat.x = Math.max(1, width / 212);
    const trackBounds = track.getBoundingClientRect();
    const buttons = new Map(Array.from(track.querySelectorAll<HTMLButtonElement>("[data-care-product]"), node => [node.dataset.careProduct, node]));
    const active = Array.from(buttons.values()).find(button => button.getAttribute("aria-pressed") === "true");
    if (selected !== active?.dataset.careProduct) started = 0;
    selected = active?.dataset.careProduct;
    const focus = active?.getBoundingClientRect();
    targetX = focus ? (focus.left + focus.width / 2 - left - width / 2) * units : width * units * .17;
    reflection.scale.x = focus ? focus.width * units : Math.min(4, width * units * .69);
    models.forEach(({ id, slot, model }) => {
      const button = buttons.get(id);
      if (!button) {
        slot.visible = false;
        return;
      }
      const bounds = button.getBoundingClientRect();
      const middle = bounds.left + bounds.width / 2 - left;
      slot.visible = bounds.right > trackBounds.left && bounds.left < trackBounds.right;
      slot.position.x = (middle - width / 2) * units;
      model.visible = !button.hasAttribute("data-care-in-hand");
      model.rotation.y = button.getAttribute("aria-pressed") === "true" ? .10 : -.21;
    });
    clearTimeout(timer);
    illuminate(performance.now());
  }
  const requestPaint = () => { if (!frame && visible()) frame = requestAnimationFrame(paint); };
  function refresh() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = 0;
    started = 0;
    requestPaint();
  }
  const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    refresh();
  });
  observer?.observe(canvas);
  document.addEventListener("visibilitychange", refresh);
  reduced.addEventListener("change", refresh);
  const size = new ResizeObserver(requestPaint);
  size.observe(canvas);
  const buttons = new MutationObserver(requestPaint);
  buttons.observe(track, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "data-care-in-hand"] });
  track.addEventListener("scroll", requestPaint, { passive: true });
  const contextLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    refresh();
    delete canvas.dataset.ready;
  };
  const contextRestored = () => { lost = false; refresh(); };
  canvas.addEventListener("webglcontextlost", contextLost);
  canvas.addEventListener("webglcontextrestored", contextRestored);
  requestPaint();
  function drawProduct(id: string, preview: HTMLCanvasElement) {
    const model = models.find(entry => entry.id === id)?.model;
    const context = preview.getContext("2d");
    if (!model || !context || !canvas.dataset.ready || !canvas.width || !canvas.height) return;
    const thumbnail = new THREE.Scene();
    thumbnail.add(...stage.children.filter(child => child instanceof THREE.Light).map(child => child.clone()));
    const object = model.clone();
    object.visible = true;
    object.position.y = -.934;
    thumbnail.add(object);
    renderer.render(thumbnail, camera);
    const width = Math.min(canvas.width, Math.ceil(canvas.height * .84));
    preview.width = width;
    preview.height = canvas.height;
    context.drawImage(canvas, (canvas.width - width) / 2, 0, width, canvas.height, 0, 0, width, canvas.height);
    preview.dataset.ready = "true";
    renderer.render(stage, camera);
  }
  function cleanup() {
    disposed = true;
    clearTimeout(timer);
    observer?.disconnect();
    document.removeEventListener("visibilitychange", refresh);
    reduced.removeEventListener("change", refresh);
    size.disconnect();
    buttons.disconnect();
    track.removeEventListener("scroll", requestPaint);
    canvas.removeEventListener("webglcontextlost", contextLost);
    canvas.removeEventListener("webglcontextrestored", contextRestored);
    cancelAnimationFrame(frame);
    delete canvas.dataset.ready;
    dispose(stage);
    renderer.dispose();
  }
  return { drawProduct, cleanup };
}

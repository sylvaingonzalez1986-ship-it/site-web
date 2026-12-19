import { type Translate } from "./language";

// Older scenes mix React text, imperative labels and native dialogs. Keep the
// exact original per node, including whitespace. Never replace a node or write
// to the value of a control. This also lets the coach follow its French cues.
type Copy = { source: string; display: string };
const originals = new WeakMap<Node, Map<string, Copy>>();
const attrs = ["aria-label", "aria-description", "aria-valuetext", "title", "alt", "placeholder"];
const portal = [
  "dialog[data-playable-lesson]", "dialog[data-kq-skin]", "[data-chanvrier-palmares]", "[data-releve-journal-panel]",
  "[data-releve-letter-dialog]", "[data-beta-welcome]", "[data-beta-reset-notice]",
  "[data-tutorial-card-detail]", "[data-placard-collections]", "[data-mailbox-dialog]",
  "[data-activity-duration-dialog]", "[data-buddie-collection-detail]", "[data-terpene-dialog]",
  "[data-buddie-variety-popover]", "[data-releve-commerce-help]", "[data-releve-floating-guide]",
  "[data-kq-lang-portal]", "[data-tour-return]", "[data-care-drag]",
].join(",");
const ignore = 'script,style,noscript,code,pre,[translate="no"],[contenteditable]:not([contenteditable="false"]),[data-kq-original]';

function original(node: Node, key: string, value: string) {
  const prior = originals.get(node)?.get(key);
  return prior && prior.display === value ? prior.source : value;
}

export function guideText(element: Element): string {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let label = "";
  while (walker.nextNode()) {
    const node = walker.currentNode;
    label += original(node, "", node.nodeValue ?? "");
  }
  return label + " " + original(element, "aria-label", element.getAttribute("aria-label") ?? "");
}

export function guideSelector(selector: string) {
  return selector.replace(/\[aria-label([~|^$*]?=(?:"[^"]*"|'[^']*'))\]/g, ":is([aria-label$1],[data-kq-fr-label$1])");
}

function update(node: Text | Element, key: string, translate: Translate | null) {
  const raw = node instanceof Text ? node.data : node.getAttribute(key);
  const fields = originals.get(node);
  const prior = fields?.get(key);
  if (!prior && (!raw || !translate)) return;
  if (translate && prior && prior.display === raw) return;
  const source = prior && prior.display === raw ? prior.source : raw;
  const display = source && translate ? translate(source) : source;
  if (display && source && display !== source) {
    const map = fields ?? new Map<string, Copy>();
    map.set(key, { source, display });
    originals.set(node, map);
    if (node instanceof Element && key === "aria-label") node.setAttribute("data-kq-fr-label", source);
  } else if (prior) {
    fields?.delete(key);
    if (node instanceof Element && key === "aria-label") node.removeAttribute("data-kq-fr-label");
  }
  if (raw === display || display === null) return;
  if (node instanceof Text) node.data = display;
  else node.setAttribute(key, display);
}

export function localizeSurface(root: HTMLElement, translate: Translate) {
  const portals = new Map<Element, string | null>();
  const observer = new MutationObserver(records => {
    for (const change of records) {
      if (change.type === "childList") {
        for (const node of change.addedNodes) {
          if (root.contains(node) || inPortal(node)) visit(node, translate);
          else if (node instanceof Element) scanDialogs(node);
        }
        for (const el of portals.keys()) {
          if (!el.isConnected) release(el);
        }
      } else if (root.contains(change.target) || inPortal(change.target)) {
        const node = change.target;
        if (node instanceof Element && change.attributeName && !node.closest(ignore)) {
          update(node, change.attributeName, translate);
        } else if (node instanceof Text) visit(node, translate);
      }
    }
  });

  function inPortal(node: Node) {
    for (const el of portals.keys()) if (el.contains(node)) return true;
    return false;
  }

  function visit(node: Node, t: Translate | null) {
    if (node instanceof Text) {
      if (!node.data.trim() && !originals.has(node)) return;
      if (t && node.parentElement?.closest(ignore + ",textarea,option:not([value])")) return;
      update(node, "", t);
    } else if (node instanceof Element) {
      if (t && node.closest(ignore)) return;
      for (const key of attrs) if (node.hasAttribute(key) || originals.get(node)?.has(key)) update(node, key, t);
      for (const child of node.childNodes) visit(child, t);
    }
  }
  function adopt(el: Element) {
    if (root.contains(el) || inPortal(el)) return;
    portals.set(el, el.getAttribute("lang"));
    el.setAttribute("lang", "en");
    visit(el, translate);
  }
  function release(el: Element) {
    const lang = portals.get(el);
    if (lang == null) el.removeAttribute("lang");
    else el.setAttribute("lang", lang);
    visit(el, null);
    portals.delete(el);
  }
  function scanDialogs(el: Element) {
    if (el.matches(portal)) adopt(el);
    else for (const dialog of el.querySelectorAll(portal)) adopt(dialog);
  }
  visit(root, translate);
  scanDialogs(document.body);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: attrs });
  return () => {
    observer.disconnect();
    visit(root, null);
    for (const el of portals.keys()) release(el);
  };
}

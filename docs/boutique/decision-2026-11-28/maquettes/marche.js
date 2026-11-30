"use strict";

const products = window.marketProducts;
const main = document.querySelector("#main-content");
const cart = document.querySelector("#cart");
const cartContent = document.querySelector("#cart-content");
const cartAnnouncement = document.querySelector("#cart-announcement");
const gallery = document.querySelector("#gallery");
const cartOpen = document.querySelector("#cart-open");
const announcement = document.querySelector("#announcement");
const moneyFormat = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const scopes = { market: "Le Marché", house: "Nos fleurs", neighbors: "Mes voisins", friends: "Les copains" };
const cultures = { outdoor: "Plein air", greenhouse: "Sous serre", indoor: "Intérieur" };
const sorts = { default: "Sélection du Marché", price: "Prix au gramme ↑", name: "Nom (A à Z)" };
const flavours = { fresh: "Agrumes", fruity: "Fruité", floral: "Floral", creamy: "Gourmand" };
const pageSize = 4;
const storageKey = "lcb-maquette-2026-11-28";
const shipping = { relay: 490, home: 690, freeRelayAt: 8900 };

let quantity = 1;
let delivery = "relay";
let cartTrigger;
let galleryTrigger;
let loadingTimer;
let cartItems = readCart();
history.scrollRestoration = "manual";

function readCart() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) || "{}");
    return Object.fromEntries(products.filter(product => product.available && Number.isInteger(stored[product.slug]) && stored[product.slug] > 0).map(product => [product.slug, stored[product.slug]]));
  } catch {
    return {};
  }
}

function saveCart() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(cartItems));
    return true;
  } catch {
    return false;
  }
}

function money(cents) {
  return moneyFormat.format(cents / 100);
}

function announce(message) {
  announcement.textContent = message;
}

function urlFor(parameters) {
  const url = new URL(location.href);
  url.search = parameters.toString();
  url.hash = "";
  return url.href;
}

function fromQuery() {
  const params = new URLSearchParams(location.search);
  const knownProducers = products.map(product => product.producer);
  return {
    product: products.find(product => product.slug === params.get("fiche")),
    missingProduct: params.has("fiche"),
    source: params.get("depuis") === "resultats",
    anchor: products.find(product => product.slug === params.get("ancre"))?.slug,
    scope: Object.hasOwn(scopes, params.get("selection")) ? params.get("selection") : "market",
    category: params.get("categorie") === "resines" ? "resines" : "fleurs",
    culture: Object.hasOwn(cultures, params.get("culture")) ? params.get("culture") : "",
    producer: knownProducers.includes(params.get("producteur")) ? params.get("producteur") : "",
    flavour: Object.hasOwn(flavours, params.get("aromes")) ? params.get("aromes") : "",
    sort: Object.hasOwn(sorts, params.get("tri")) ? params.get("tri") : "default",
    count: Math.min(products.length, Math.max(pageSize, Number.parseInt(params.get("affiches"), 10) || pageSize)),
    filters: params.get("filtres") === "ouverts",
    test: params.get("essai"),
  };
}

function catalogQuery(state) {
  const params = new URLSearchParams();
  if (state.scope !== "market") params.set("selection", state.scope);
  if (state.category !== "fleurs") params.set("categorie", state.category);
  if (state.culture) params.set("culture", state.culture);
  if (state.producer) params.set("producteur", state.producer);
  if (state.flavour) params.set("aromes", state.flavour);
  if (state.sort && state.sort !== "default") params.set("tri", state.sort);
  if (state.count > pageSize) params.set("affiches", state.count);
  if (state.filters) params.set("filtres", "ouverts");
  return params;
}

function productURL(product, state, inherited = false) {
  const params = inherited && !state.source ? new URLSearchParams() : catalogQuery(state);
  params.set("fiche", product.slug);
  if (!inherited || state.source) {
    params.set("depuis", "resultats");
    params.set("ancre", (inherited && state.anchor) || product.slug);
  }
  return urlFor(params);
}

function matches(state) {
  if (state.category !== "fleurs") return [];
  const found = products.filter(product =>
    (state.scope === "market" || state.scope === product.scope) &&
    (!state.culture || product.culture === state.culture) &&
    (!state.producer || product.producer === state.producer) &&
    (!state.flavour || product.flavours.includes(state.flavour))
  );
  if (state.sort === "price") found.sort((left, right) => left.price - right.price);
  if (state.sort === "name") found.sort((left, right) => left.name.localeCompare(right.name, "fr"));
  return found;
}

function showStock(product) {
  return product.available ? '<span class="stock">En stock</span>' : '<span class="stock out">Rupture</span>';
}

function card(product, state, related = false, index = 0) {
  return `<a class="card" id="${related ? "related" : "card"}-${product.slug}" href="${productURL(product, state, related)}" ${related ? 'data-related' : 'data-product'}>
    <img class="card-photo" src="assets/${product.slug}-card.webp" width="480" height="360" alt="${product.alt}" ${!related && index < 4 ? 'fetchpriority="auto"' : 'loading="lazy"'}>
    <div class="card-copy">
      <span class="card-culture">${cultures[product.culture]}</span>
      <h3 class="card-name">${product.name}</h3>
      <p class="card-origin">${product.producer}<br>${product.region}</p>
      <p class="card-aroma">${product.aromas.join(" · ") || "Arômes non renseignés"}</p>
      <div class="card-end"><span class="price">${money(product.price)} / g</span>${showStock(product)}</div>
    </div>
  </a>`;
}

function selectOptions(options, selected) {
  return Object.entries(options).map(([value, label]) => `<option value="${value}"${selected === value ? " selected" : ""}>${label}</option>`).join("");
}

function renderCatalog(state) {
  const found = matches(state);
  const producerOptions = Object.fromEntries([...new Set(products.map(product => product.producer))].sort((left, right) => left.localeCompare(right, "fr")).map(producer => [producer, producer]));
  const activeFilters = Number(state.category !== "fleurs") + Number(Boolean(state.culture)) + Number(Boolean(state.flavour)) + Number(Boolean(state.producer));
  main.innerHTML = `<section class="catalogue-intro" aria-labelledby="market-heading">
    <div><h1 id="market-heading" tabindex="-1">Le Marché</h1><p>Fleurs de producteurs français. <strong>Prix fixe dès 1 g.</strong></p></div>
  </section>
  <div class="filter-row"><fieldset class="scope-set"><legend class="sr-only">Sélection</legend>
    ${Object.entries(scopes).map(([key, name]) => `<button class="pill" type="button" id="scope-${key}" data-scope="${key}" aria-pressed="${state.scope === key}">${key === "market" ? "Tout le Marché" : name}</button>`).join("")}
  </fieldset></div>
  <details id="filters" class="filters" ${state.filters ? "open" : ""}><summary>Filtres${activeFilters ? ` (${activeFilters})` : ""}</summary>
    <div class="filter-inputs">
      <label for="category">Catégorie<select id="category" data-filter="category">${selectOptions({ fleurs: "Fleurs CBD", resines: "Résines CBD" }, state.category)}</select></label>
      <label for="producer">Producteur<select id="producer" data-filter="producer">${selectOptions({ "": "Tous les producteurs", ...producerOptions }, state.producer)}</select></label>
      <label for="culture">Culture<select id="culture" data-filter="culture">${selectOptions({ "": "Toutes les cultures", ...cultures }, state.culture)}</select></label>
      <label for="flavour">Arômes<select id="flavour" data-filter="flavour">${selectOptions({ "": "Tous les profils", ...flavours }, state.flavour)}</select></label>
    </div>
  </details>
  <section aria-labelledby="results">
    <div class="sort-row">
      <h2 id="results" tabindex="-1">${found.length} ${state.category === "fleurs" ? (found.length === 1 ? "fleur" : "fleurs") : "résine"}${state.category === "resines" && found.length !== 1 ? "s" : ""}</h2>
      <label for="sort"><span>Trier</span><select aria-label="Trier les résultats" id="sort" data-filter="sort">${selectOptions(sorts, state.sort)}</select></label>
    </div>
    ${found.length ? `<div class="cards">${found.slice(0, state.count).map((product, index) => card(product, state, false, index)).join("")}</div>` :
      `<div class="notice"><h3>${state.category === "resines" ? "Aucune résine dans cet échantillon" : "Aucune fleur avec ces filtres"}</h3><p>Modifiez les filtres pour continuer votre découverte.</p><button class="plain" type="button" id="clear-filters">Réinitialiser les filtres</button></div>`}
    ${found.length > state.count ? `<button class="plain load-more" id="load-more" type="button">Voir ${Math.min(pageSize, found.length - state.count)} fleurs de plus</button>` : ""}
  </section>
  <aside class="producers" aria-labelledby="producers-heading">
    <img src="assets/sylvain.webp" width="92" height="106" alt="" loading="lazy">
    <div><h2 id="producers-heading">Rencontrer les producteurs</h2><p>Retrouvez les fleurs de Ty Kanna, dans le Morbihan.</p><a data-route href="${urlFor(catalogQuery({ ...state, scope: "neighbors", producer: "Ty Kanna", category: "fleurs", culture: "", flavour: "", filters: true, count: pageSize }))}">Voir les fleurs de Ty Kanna →</a></div>
  </aside>`;
}

function quantityControls(value, key, label) {
  return `<div class="qty" role="group" aria-label="Quantité de ${label}">
    <button class="plain" type="button" id="${key}-minus" data-qty="${key}" data-delta="-1" aria-label="Enlever 1 g de ${label}" ${value === 1 ? "disabled" : ""}>−</button>
    <output id="${key}-quantity">${value} g</output>
    <button class="plain" type="button" id="${key}-plus" data-qty="${key}" data-delta="1" aria-label="Ajouter 1 g de ${label}">+</button>
  </div>`;
}

function returnLabel(state) {
  const context = [state.producer || scopes[state.scope], state.category === "fleurs" ? "Fleurs CBD" : "Résines CBD", cultures[state.culture], flavours[state.flavour], state.sort !== "default" && sorts[state.sort]];
  return context.filter(Boolean).join(" · ");
}

function renderDetail(state) {
  const product = state.product;
  const related = products.filter(p => p.slug !== product.slug && p.producer === product.producer).slice(0, 2);
  const options = product.available ? `${quantityControls(quantity, "detail", product.name)}
    <div class="totals"><span>Total produits</span><strong id="detail-total">${money(product.price * quantity)}</strong></div>
    <button class="primary" id="add-product" type="button">Ajouter au panier</button>
    <div class="feedback" id="detail-feedback"></div>` :
    "<p>Cette fleur est actuellement indisponible.</p>";
  main.innerHTML = `<a class="back" id="catalog-back" data-return href="${urlFor(catalogQuery(state.source ? state : { scope: "market", category: "fleurs" }))}">← ${state.source ? "Retour aux résultats" : "Voir les fleurs CBD"}</a>
  ${state.source ? `<p class="origin-note">${returnLabel(state)}</p>` : ""}
  <article class="detail-layout" aria-labelledby="detail-heading">
    <div class="detail-title"><p class="category">Fleurs CBD</p><h1 id="detail-heading" tabindex="-1">${product.name}</h1>
      <p class="producer-line"><strong>${product.producer}</strong> · ${product.region}</p><span class="tag">${cultures[product.culture]}</span>
      <p class="unit-pricing"><span class="price">${money(product.price)} / g</span><small>TTC · Prix fixe dès 1 g</small>${showStock(product)}</p></div>
    <figure class="detail-gallery"><button id="zoom" class="detail-photo" type="button" aria-label="Agrandir le visuel de ${product.name}">
      <img src="assets/${product.slug}-detail.webp" width="960" height="600" alt="${product.alt}"><span class="zoom-label" aria-hidden="true">Agrandir</span>
    </button></figure>
    <div class="detail-description">
      ${product.aromas.length ? `<div class="aromas" aria-label="Arômes décrits sur la fiche">${product.aromas.map(aroma => `<span class="tag">${aroma}</span>`).join("")}</div>` : ""}
      <p>${product.description || "Profil aromatique non renseigné sur la fiche."}</p>
    </div>
    <section class="purchase" aria-labelledby="purchase-title"><h2 id="purchase-title" class="sr-only">Choisir la quantité</h2>${options}</section>
  </article>
  <details class="proof"><summary>Producteur et culture</summary><p>${product.producer} · ${product.location}. ${product.cultureNote || `Culture ${cultures[product.culture].toLowerCase()}.`}</p><p>Vendue par Les Chanvriers Bretons et expédiée de Bretagne.</p></details>
  <details class="proof"><summary>Livraison</summary><p>France métropolitaine · point relais ${money(shipping.relay)} ou domicile ${money(shipping.home)}. Relais offert à partir de ${money(shipping.freeRelayAt)}, tarif standard.</p><p>Expédition sous 3 jours ouvrés après confirmation du paiement (indicatif). L’acheminement dépend de la destination et du transporteur.</p></details>
  <details class="proof" id="lot"><summary>Lot et analyse</summary>
    <p>${product.analysis ? `<a href="${product.analysis}" target="_blank" rel="noopener">Consulter l’analyse publiée (PDF)</a>. La correspondance avec le lot actuellement proposé reste à confirmer.` : product.analysisAbsent ? "Aucune analyse de laboratoire publiée sur la fiche observée." : "Analyse à vérifier sur la fiche publique."}</p>
    <p>Identifiant du lot commercial et date de récolte à renseigner sur la fiche.</p></details>
  <details class="proof"><summary>Avis du Carnet${product.reviewCount ? ` · ${product.reviewCount} avis` : ""}</summary>
    <p>${product.reviewCount ? `${product.reviewScore.toLocaleString("fr-FR")} / 100 · ${product.reviewCount} avis au relevé.` : product.reviewEmpty ? "Aucun avis publié lors du relevé." : "Aucun avis reproduit dans cette maquette."} <a href="${product.source}" target="_blank" rel="noopener">Consulter la fiche publique</a></p></details>
  ${related.length ? `<section class="related" aria-labelledby="related-title"><h2 id="related-title">Du même producteur</h2><div class="cards">${related.map(p => card(p, state, true)).join("")}</div></section>` : ""}`;
}

function updateCartBadge() {
  const grams = Object.values(cartItems).reduce((sum, value) => sum + value, 0);
  document.querySelector("#cart-count").textContent = grams;
  cartOpen.setAttribute("aria-label", grams ? `Panier, ${grams} g` : "Panier, vide");
}

function renderCart(focusId) {
  const selected = products.filter(product => cartItems[product.slug]);
  const total = selected.reduce((sum, product) => sum + cartItems[product.slug] * product.price, 0);
  const fee = delivery === "relay" && total >= shipping.freeRelayAt ? 0 : shipping[delivery];
  cartContent.innerHTML = `<div class="cart-head"><h2 id="cart-heading">Ton panier</h2>
    <button class="plain" type="button" id="cart-close" autofocus>Fermer</button></div>
    ${selected.length ? `<div class="cart-list">${selected.map(product => `<article class="cart-item" aria-labelledby="item-${product.slug}">
      <img src="assets/${product.slug}-card.webp" width="62" height="62" alt="">
      <div><h3 id="item-${product.slug}">${product.name}</h3><p>${money(product.price)} / g · <strong>${money(product.price * cartItems[product.slug])}</strong></p></div>
      <div class="action-row">${quantityControls(cartItems[product.slug], product.slug, product.name)}<button class="text-button" type="button" data-remove="${product.slug}" id="${product.slug}-remove" aria-label="Retirer ${product.name}">Retirer</button></div>
    </article>`).join("")}</div>
    <fieldset class="cart-delivery"><legend>Livraison en France métropolitaine</legend>
      <label><input id="delivery-relay" type="radio" name="delivery" value="relay" ${delivery === "relay" ? "checked" : ""}>Point relais · ${total >= shipping.freeRelayAt ? "offert" : money(shipping.relay)}</label>
      <label><input id="delivery-home" type="radio" name="delivery" value="home" ${delivery === "home" ? "checked" : ""}>À domicile · ${money(shipping.home)}</label>
      <p>Expédition sous 3 jours ouvrés après confirmation du paiement (indicatif).</p>
    </fieldset>
    <div class="cart-total" aria-label="Récapitulatif de la commande">
      <div><span>Produits TTC</span><strong>${money(total)}</strong></div><div><span>Livraison</span><strong id="delivery-fee">${fee ? money(fee) : "Offerte"}</strong></div>
      <div class="total-estimate"><strong>Total estimé</strong><strong id="cart-estimate">${money(total + fee)}</strong></div>
      <button type="button" class="primary" id="cart-next">Continuer ma commande</button>
      <p>Connexion requise à l’étape suivante.</p><p id="cart-next-note" role="status" hidden></p>
    </div>` : `<div class="cart-empty"><h3>Ton panier est vide</h3><p>Choisis une fleur pour commencer.</p><button class="primary" type="button" id="cart-discover">Découvrir les fleurs</button></div>`}`;
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}

function openCart(trigger) {
  cartTrigger = trigger;
  cartAnnouncement.textContent = "";
  renderCart();
  cart.showModal();
}

function openGallery(product, trigger) {
  galleryTrigger = trigger;
  gallery.innerHTML = `<div class="cart-head"><h2 id="gallery-heading">${product.name}</h2><button class="plain" type="button" id="gallery-close" autofocus>Fermer</button></div>
    <div class="gallery-body"><img src="assets/${product.slug}-detail.webp" width="960" height="600" alt="${product.alt}"></div>`;
  gallery.showModal();
}

function render({ focus, restore, top = false } = {}) {
  clearTimeout(loadingTimer);
  const state = fromQuery();
  quantity = 1;
  if (state.product) {
    document.title = `${state.product.name} · Le Marché`;
    renderDetail(state);
  } else {
    document.title = "Le Marché · Les Chanvriers Bretons";
    if (state.test === "erreur" || state.missingProduct) {
      main.innerHTML = `<section class="notice"><h1 id="error-heading" tabindex="-1">${state.missingProduct ? "Fiche introuvable" : "Le Marché n’a pas pu charger"}</h1><p>Retrouvez les produits en revenant au catalogue.</p><a class="back" data-route href="${urlFor(new URLSearchParams())}">${state.missingProduct ? "Voir les fleurs CBD" : "Réessayer"}</a></section>`;
    } else if (state.test === "chargement") {
      main.innerHTML = '<p class="initial" role="status">Chargement des fleurs…</p>';
      loadingTimer = setTimeout(() => {
        renderCatalog(state);
        announce("Les fleurs sont chargées.");
      }, 1800);
    } else {
      renderCatalog(state);
    }
  }
  if (restore) {
    const target = document.getElementById(restore.focus || "") || document.querySelector("#results");
    window.scrollTo(0, restore.scroll);
    target?.focus({ preventScroll: true });
  } else if (focus) {
    const target = document.getElementById(focus);
    target?.focus({ preventScroll: true });
    if (top) {
      window.scrollTo(0, 0);
      if (focus.startsWith("card-")) target?.scrollIntoView({ block: "center" });
    }
  } else if (top) {
    window.scrollTo(0, 0);
  }
  updateCartBadge();
}

function setFilter(patch, focus) {
  const state = fromQuery();
  history.replaceState(null, "", urlFor(catalogQuery({ ...state, count: pageSize, ...patch })));
  render({ focus });
  announce(`${matches(fromQuery()).length} résultats`);
}

function route(url, focus, state = {}) {
  history.pushState(state, "", url);
  render({ focus, top: true });
}

function returnToCatalog(link) {
  const current = fromQuery();
  if (current.source && history.state?.depth) {
    history.go(-history.state.depth);
    return;
  }
  route(link.href, current.source && current.anchor ? `card-${current.anchor}` : "market-heading");
}

document.addEventListener("click", event => {
  const link = event.target.closest("a[data-product], a[data-related], a[data-return], a[data-route]");
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (link.hasAttribute("data-product")) {
    history.replaceState({ restore: { scroll: window.scrollY, focus: link.id } }, "", location.href);
    const product = products.find(product => link.id === "card-" + product.slug);
    route(productURL(product, fromQuery()), "detail-heading", { depth: 1 });
  } else if (link.hasAttribute("data-related")) {
    const depth = history.state?.depth;
    route(link.href, "detail-heading", depth ? { depth: depth + 1 } : {});
  } else if (link.hasAttribute("data-return")) {
    returnToCatalog(link);
  } else {
    route(link.href, "market-heading");
  }
});

main.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.scope) {
    setFilter({ scope: button.dataset.scope, producer: "" }, button.id);
  } else if (button.id === "clear-filters") {
    setFilter({ category: "fleurs", culture: "", producer: "", flavour: "" }, "results");
  } else if (button.id === "load-more") {
    const state = fromQuery();
    const firstNew = matches(state)[state.count];
    setFilter({ count: state.count + pageSize }, firstNew ? `card-${firstNew.slug}` : "results");
    document.getElementById(`card-${firstNew?.slug}`)?.scrollIntoView({ block: "center" });
  } else if (button.dataset.qty === "detail") {
    quantity += Number(button.dataset.delta);
    document.querySelector("#detail-quantity").value = `${quantity} g`;
    document.querySelector("#detail-total").textContent = money(fromQuery().product.price * quantity);
    document.querySelector("#detail-minus").disabled = quantity === 1;
    if (quantity === 1) document.querySelector("#detail-plus").focus({ preventScroll: true });
  } else if (button.id === "add-product") {
    const product = fromQuery().product;
    cartItems[product.slug] = (cartItems[product.slug] || 0) + quantity;
    const saved = saveCart();
    updateCartBadge();
    document.querySelector("#detail-feedback").innerHTML = `<span>${quantity} g ajoutés.</span><button class="text-button" id="cart-view" type="button">Voir le panier</button>${saved ? "" : "<p>Le panier sera perdu à la fermeture de cette page.</p>"}`;
    announce(`${quantity} g de ${product.name} ajoutés. ${cartItems[product.slug]} g de cette fleur dans le panier.`);
  } else if (button.id === "cart-view") {
    openCart(button);
  } else if (button.id === "zoom") {
    openGallery(fromQuery().product, button);
  }
});

main.addEventListener("change", event => {
  const key = event.target.dataset.filter;
  if (key) setFilter({ [key]: event.target.value }, event.target.id);
});

main.addEventListener("toggle", event => {
  if (event.target.id !== "filters") return;
  const state = fromQuery();
  if (state.filters !== event.target.open) {
    const next = { ...state, filters: event.target.open };
    history.replaceState(history.state, "", urlFor(catalogQuery(next)));
    for (const link of main.querySelectorAll("[data-product]")) {
      const product = products.find(product => link.id === "card-" + product.slug);
      link.href = productURL(product, next);
    }
  }
}, true);

cartOpen.addEventListener("click", () => openCart(cartOpen));
cart.addEventListener("close", () => {
  if (cartTrigger?.isConnected) cartTrigger.focus({ preventScroll: true });
});
gallery.addEventListener("close", () => galleryTrigger?.focus({ preventScroll: true }));
gallery.addEventListener("click", event => {
  if (event.target.id === "gallery-close") gallery.close();
});

cart.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.id === "cart-close") {
    cart.close();
  } else if (button.id === "cart-discover") {
    const current = fromQuery();
    if (current.product) cartTrigger = null;
    cart.close();
    if (current.product) returnToCatalog(document.querySelector("#catalog-back"));
  } else if (button.id === "cart-next") {
    const note = document.querySelector("#cart-next-note");
    note.hidden = false;
    note.textContent = "Maquette · la suite ouvre la connexion dans la boutique.";
  } else if (button.dataset.remove) {
    const key = button.dataset.remove;
    delete cartItems[key];
    saveCart();
    updateCartBadge();
    renderCart(Object.keys(cartItems).length ? "cart-close" : "cart-discover");
    cartAnnouncement.textContent = `${products.find(p => p.slug === key).name} a été retirée.`;
  } else if (button.dataset.qty) {
    const key = button.dataset.qty;
    cartItems[key] += Number(button.dataset.delta);
    saveCart();
    updateCartBadge();
    renderCart(cartItems[key] === 1 ? `${key}-plus` : button.id);
  }
});

cart.addEventListener("change", event => {
  if (event.target.name !== "delivery") return;
  delivery = event.target.value;
  const total = products.reduce((sum, product) => sum + (cartItems[product.slug] || 0) * product.price, 0);
  const fee = delivery === "relay" && total >= shipping.freeRelayAt ? 0 : shipping[delivery];
  document.querySelector("#cart-estimate").textContent = money(total + fee);
  document.querySelector("#delivery-fee").textContent = fee ? money(fee) : "Offerte";
  cartAnnouncement.textContent = `Total estimé ${money(total + fee)}.`;
});

window.addEventListener("popstate", () => {
  if (cart.open) cart.close();
  if (gallery.open) gallery.close();
  render({ restore: history.state?.restore, focus: fromQuery().product ? "detail-heading" : "market-heading", top: true });
});

render();

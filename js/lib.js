import { CONFIG } from './config.js';
export const P = CONFIG.pages;

/* ---------- утилиты ---------- */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const nf0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmtNum = (n) => nf0.format(n);
export function fmtPrice(n) {
  const v = Number(n) || 0;
  return (Number.isInteger(v) ? nf0.format(v) : nf2.format(v)) + '\u00A0' + CONFIG.currency;
}
export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
export const articleOf = (p) => p.article || p.ns || '—';
// Цена товара с учётом валюты из источника (например, BAXI: цены в EUR) и позиций без цены.
// Для обычных товаров прайса (рубли, цена > 0) результат совпадает с fmtPrice(p.price).
const CUR_SIGN = { EUR: '€', USD: '$', RUB: null };
export function fmtProductPrice(p) {
  const v = Number(p?.price) || 0;
  if (!v) return 'Цена по запросу';
  const cur = p?.currency;
  if (cur && cur !== 'RUB' && cur in CUR_SIGN) return (Number.isInteger(v) ? nf0.format(v) : nf2.format(v)) + ' ' + CUR_SIGN[cur];
  return fmtPrice(v);
}
export const isRubPriced = (p) => (Number(p?.price) || 0) > 0 && (!p?.currency || p.currency === 'RUB');

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20.5 8H6"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4-2v-4z"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  pdf: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  box: '<path d="m12 3 8 4v10l-8 4-8-4V7z"/><path d="m4 7 8 4 8-4M12 11v10"/>',
  pipe: '<path d="M3 9h5v6H3zM16 9h5v6h-5z"/><path d="M8 10.5h8v3H8z"/><path d="M12 10.5V6M10.5 6h3"/>',
  empty: '<path d="M3 4h2.5l2.2 10.5h9.6l2-7.5H7"/><circle cx="9.5" cy="19" r="1.3"/><circle cx="17" cy="19" r="1.3"/>',
};
ICONS['chev-l'] = '<path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
ICONS['chev-r'] = '<path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
export const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ---------- данные ---------- */
let _data;
const LOOK = { 'а': 'a', 'в': 'b', 'е': 'e', 'к': 'k', 'м': 'm', 'н': 'h', 'о': 'o', 'р': 'p', 'с': 'c', 'т': 't', 'у': 'y', 'х': 'x' };
// нормализация для поиска: регистр, ё/е, кириллица-двойники латиницы (артикулы смешанного набора)
export function normSearch(s) {
  return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/×/g, 'x').replace(/[авекмнортух]/g, (c) => LOOK[c]);
}
const squash = (s) => s.replace(/[\s.,\-_/\\"'()]+/g, '');

export async function loadData() {
  if (_data) return _data;
  const [res, mRes] = await Promise.all([
    fetch(CONFIG.dataUrl),
    CONFIG.mediaManifestUrl ? fetch(CONFIG.mediaManifestUrl).catch(() => null) : Promise.resolve(null),
  ]);
  if (!res.ok) throw new Error('Не удалось загрузить каталог (' + res.status + ')');
  const d = await res.json();
  d.media = (mRes && mRes.ok) ? await mRes.json().catch(() => ({})) : {};
  d.byId = new Map();
  d.nodes = new Map();
  const walk = (list, parent, depth) => list.forEach((n) => {
    n.parent = parent; n.depth = depth; d.nodes.set(n.id, n);
    n.path = parent ? [...parent.path, n] : [n];
    walk(n.children, n, depth + 1);
  });
  walk(d.sections, null, 0);
  d.products.forEach((p) => {
    d.byId.set(p.id, p);
    p.secIds = d.nodes.get(p.section).path.map((n) => n.id);
    const hay = normSearch([p.name, p.article, p.brand, p.series].join(' '));
    p._h = hay; p._s = squash(hay);
  });
  d.brandCounts = {};
  d.products.forEach((p) => { d.brandCounts[p.brand] = (d.brandCounts[p.brand] || 0) + 1; });
  _data = d;
  return d;
}

// Поиск: все слова запроса должны входить в название/артикул/бренд/серию.
export function searchProducts(data, q, list = data.products) {
  const nq = normSearch(q).trim();
  if (!nq) return list;
  const tokens = nq.split(/\s+/).filter(Boolean);
  const out = [];
  for (const p of list) {
    let ok = true, score = 0;
    for (const t of tokens) {
      const ts = squash(t);
      if (p._h.includes(t) || (ts && p._s.includes(ts))) {
        if (p.article && squash(normSearch(p.article)).startsWith(ts)) score += 5;
        else if (p.article && squash(normSearch(p.article)).includes(ts)) score += 3;
        if (p._h.startsWith(t)) score += 1;
      } else { ok = false; break; }
    }
    if (ok) out.push({ p, score });
  }
  out.sort((a, b) => b.score - a.score);
  return out.map((o) => o.p);
}

/* ---------- корзина (localStorage) ---------- */
const CART_KEY = 'catalog_cart_v1';
const META_KEY = 'catalog_cart_meta_v1';   // id -> цена на момент добавления: нужна только чтобы показать сумму в шапке без загрузки каталога
function readMeta() { try { return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {}; } catch { return {}; } }
function readCart() {
  try { const o = JSON.parse(localStorage.getItem(CART_KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; }
}
function writeCart(o) {
  try { localStorage.setItem(CART_KEY, JSON.stringify(o)); } catch { /* приватный режим */ }
  window.dispatchEvent(new CustomEvent('cart:change'));
}
const clampQty = (n) => Math.max(1, Math.min(CONFIG.maxQty, Math.round(Number(n)) || 1));
export const cart = {
  all: readCart,
  qty: (id) => readCart()[id] || 0,
  add(id, q = 1, price) {
    if (price != null) { try { const m = readMeta(); m[id] = price; localStorage.setItem(META_KEY, JSON.stringify(m)); } catch {} }
    const c = readCart(); c[id] = clampQty((c[id] || 0) + q); writeCart(c);
  },
  // быстрые итоги без каталога (по сохранённым ценам)
  lite() {
    const c = readCart(), m = readMeta(), ids = Object.keys(c);
    const known = ids.every((id) => m[id] != null);
    return { lines: ids.length, qty: ids.reduce((a, id) => a + c[id], 0), sum: known ? Math.round(ids.reduce((a, id) => a + c[id] * m[id], 0) * 100) / 100 : null };
  },
  set(id, q) { const c = readCart(); c[id] = clampQty(q); writeCart(c); },
  remove(id) { const c = readCart(); delete c[id]; writeCart(c); },
  clear() { writeCart({}); },
  // позиции корзины, существующие в каталоге
  lines(data) {
    const c = readCart(), out = [];
    for (const id of Object.keys(c)) { const p = data.byId.get(id); if (p) out.push({ p, qty: c[id], sum: Math.round(p.price * c[id] * 100) / 100 }); }
    return out;
  },
  totals(data) {
    const l = this.lines(data);
    return { lines: l.length, qty: l.reduce((a, x) => a + x.qty, 0), sum: Math.round(l.reduce((a, x) => a + x.sum, 0) * 100) / 100 };
  },
};
window.addEventListener('storage', (e) => { if (e.key === CART_KEY) window.dispatchEvent(new CustomEvent('cart:change')); });

/* ---------- URL ---------- */
export const getQuery = () => new URLSearchParams(location.search);
export function setQuery(params, { replace = false } = {}) {
  const qs = params.toString();
  const url = location.pathname + (qs ? '?' + qs : '');
  if (url === location.pathname + location.search) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', url);
}

/* ---------- toast ---------- */
export function toast(html, ms = 3200) {
  let w = $('.toast-wrap');
  if (!w) { w = document.createElement('div'); w.className = 'toast-wrap'; w.setAttribute('aria-live', 'polite'); document.body.appendChild(w); }
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = html; w.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

// в статической сборке у товаров/разделов есть готовое поле url (ЧПУ), иначе — адреса динамического прототипа
export const productUrl = (p) => p.url || 'product.html?id=' + encodeURIComponent(p.id);
export const sectionUrl = (n) => n.url || 'catalog.html?s=' + encodeURIComponent(n.id);
export const searchUrl = (q) => P.search + (P.search.includes('?') ? '&' : '?') + 'q=' + encodeURIComponent(q);

// Общая инициализация страницы: в динамическом прототипе рисует шапку/подвал, в статической сборке шапка уже в HTML
export async function boot(opts) {
  if (document.getElementById('app-header')) { const { initLayout } = await import('./layout.js'); return initLayout(opts); }
  return loadData();
}

export function breadcrumbs(items) {
  return '<ul class="breadcrumbs" aria-label="Навигация">' + items.map((it) => `<li>${it.href ? `<a href="${esc(it.href)}">${esc(it.label)}</a>` : esc(it.label)}</li>`).join('') + '</ul>';
}

export function placeholderImg() { return `<span class="pimg" aria-hidden="true">${icon('pipe')}</span>`; }
export const availBadge = (p) => p.avail === 'stock' ? '<span class="badge-status badge-stock">В наличии</span>' : '<span class="badge-status badge-order">Под заказ</span>';

// «1 1/2» «1/2» «2–3» «1~230 В» → число для сортировки значений фильтра
export function valueSortKey(v) {
  const s = String(v).replace(',', '.');
  let m = s.match(/^(\d+)\s+(\d+)\/(\d+)/); if (m) return +m[1] + m[2] / m[3];
  m = s.match(/^(\d+)\/(\d+)/); if (m) return m[1] / m[2];
  m = s.match(/(\d+(?:\.\d+)?)/); return m ? parseFloat(m[1]) + (s.startsWith('3~') ? 0.1 : 0) : NaN;
}
export function cmpValues(a, b) {
  const x = valueSortKey(a), y = valueSortKey(b);
  if (!isNaN(x) && !isNaN(y) && x !== y) return x - y;
  return String(a).localeCompare(String(b), 'ru');
}

export function productImages(data, p) {
  const list = data?.media?.[p?.id];
  if (!Array.isArray(list)) return [];
  // манифест: строки-пути или записи { variants: [{ w, h, path }] } — берём вариант ~640 px
  return list.map((x) => typeof x === 'string' ? x : mediaVariant(x, 640)).filter(Boolean);
}
function mediaVariant(rec, want) {
  const v = Array.isArray(rec?.variants) ? rec.variants : [];
  if (!v.length) return '';
  const pick = want ? (v.find((a) => a.w >= want) || v[v.length - 1]) : v.reduce((a, b) => (b.w > a.w ? b : a));
  return (CONFIG.staticSite ? '/media/' : 'media/') + pick.path;
}
// полноразмерные варианты для lightbox (в том же порядке, что productImages)
export function productImagesFull(data, p) {
  const list = data?.media?.[p?.id];
  if (!Array.isArray(list)) return [];
  return list.map((x) => typeof x === 'string' ? x : mediaVariant(x, 0)).filter(Boolean);
}
export function productThumb(data, p) {
  const imgs = productImages(data, p);
  if (!imgs.length) return icon('pipe');
  return '<img src="' + esc(imgs[0]) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async" />';
}

/* ---------- счётчик количества в карточках каталога (синхронизация через cart:change) ---------- */
export function cardStepper(id, n = 0) {
  return '<div class="qty qty-sm pcard-step" data-step data-id="' + esc(id) + '"><button type="button" data-sd="-1" aria-label="Уменьшить количество в корзине">−</button><input type="number" min="0" max="9999" value="' + n + '" aria-label="Количество в корзине" inputmode="numeric"/><button type="button" data-sd="1" aria-label="Увеличить количество в корзине">+</button></div>';
}
export function syncCardSteppers(root = document) {
  root.querySelectorAll('[data-step]').forEach((s) => {
    const n = cart.qty(s.dataset.id);
    s.closest('.pbuy')?.classList.toggle('in-cart', n > 0);
    const inp = s.querySelector('input');
    if (inp && document.activeElement !== inp) inp.value = n;
  });
}
const stepSet = (id, n) => { if (!(n > 0)) cart.remove(id); else cart.set(id, n); };
// capture: обрабатываем раньше обработчиков страниц; клик дальше не уходит и не ведёт на карточку товара
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-step] button');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const id = b.closest('[data-step]').dataset.id;
  stepSet(id, cart.qty(id) + Number(b.dataset.sd));
}, true);
document.addEventListener('change', (e) => {
  const inp = e.target.closest?.('[data-step] input');
  if (!inp) return;
  e.stopPropagation();
  stepSet(inp.closest('[data-step]').dataset.id, parseInt(inp.value, 10) || 0);
  syncCardSteppers();
}, true);
window.addEventListener('cart:change', () => syncCardSteppers());

/* ---------- lightbox главного фото товара ---------- */
export function initLightbox(gal) {
  const frame = gal?.querySelector('.gallery-frame');
  if (!frame) return;
  const imgs = [...frame.querySelectorAll('.gallery-slide img')];
  if (!imgs.length) return;
  const radios = [...gal.querySelectorAll('.gallery-radio')];
  const n = imgs.length;
  let idx = 0, box, im, cnt, lastFocus;
  gal.classList.add('can-zoom');
  const srcOf = (img) => {
    if (img.dataset.full) return img.dataset.full;
    const ss = img.closest('picture')?.querySelector('source')?.getAttribute('srcset') || img.getAttribute('srcset');
    if (ss) { const last = ss.split(',').pop().trim().split(/\s+/)[0]; if (last) return last; }
    return img.currentSrc || img.getAttribute('src');
  };
  const show = (i) => {
    idx = ((i % n) + n) % n;
    im.src = srcOf(imgs[idx]); im.alt = imgs[idx].alt || '';
    if (cnt) cnt.textContent = (idx + 1) + ' / ' + n;
    if (radios[idx] && !radios[idx].checked) { radios[idx].checked = true; radios[idx].dispatchEvent(new Event('change')); }
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if (n > 1 && e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); show(idx - 1); }
    else if (n > 1 && e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); show(idx + 1); }
    else if (e.key === 'Tab') {
      const f = [...box.querySelectorAll('button')];
      const k = f.indexOf(document.activeElement);
      e.preventDefault(); f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  };
  const build = () => {
    box = document.createElement('div');
    box.className = 'lightbox'; box.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Просмотр фото товара');
    box.innerHTML = '<img class="lb-img" alt="" />'
      + (n > 1 ? '<button type="button" class="lb-nav lb-prev" aria-label="Предыдущее фото">‹</button><button type="button" class="lb-nav lb-next" aria-label="Следующее фото">›</button><div class="lb-count" aria-live="polite"></div>' : '')
      + '<button type="button" class="lb-close" aria-label="Закрыть">×</button>';
    document.body.appendChild(box);
    im = box.querySelector('.lb-img'); cnt = box.querySelector('.lb-count');
    box.addEventListener('click', (e) => {
      if (e.target.closest('.lb-close')) close();
      else if (e.target.closest('.lb-prev')) show(idx - 1);
      else if (e.target.closest('.lb-next')) show(idx + 1);
      else if (e.target === box) close();
    });
  };
  const open = () => {
    if (!box) build();
    lastFocus = document.activeElement;
    box.hidden = false;
    document.documentElement.classList.add('lb-open');
    show(Math.max(0, radios.findIndex((r) => r.checked)));
    document.addEventListener('keydown', onKey, true);
    box.querySelector('.lb-close').focus();
  };
  const close = () => {
    box.hidden = true;
    document.documentElement.classList.remove('lb-open');
    document.removeEventListener('keydown', onKey, true);
    lastFocus?.focus?.();
  };
  frame.addEventListener('click', (e) => { if (!e.target.closest('.gallery-nav') && e.target.closest('.gallery-slide img')) open(); });
  frame.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); open(); } });
}

/* ---------- вертикальная галерея товара: миниатюры слева, стрелки вверх/вниз (на мобильном — лента снизу) ---------- */
export function initGalleryRail(gal) {
  const radios = [...gal.querySelectorAll('.gallery-radio')];
  if (radios.length < 2) return;
  const thumbs = [...gal.querySelectorAll('.gallery-thumb')];
  const list = gal.querySelector('.gallery-thumbs');
  const up = gal.querySelector('[data-gallery-up]');
  const down = gal.querySelector('[data-gallery-down]');
  const frame = gal.querySelector('.gallery-frame');
  const current = () => Math.max(0, radios.findIndex((r) => r.checked));
  const reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealActive = () => {
    const t = thumbs[current()]?.parentElement || thumbs[current()];
    if (!list || !t) return;
    const lr = list.getBoundingClientRect(), tr = t.getBoundingClientRect();
    const behavior = reduceMotion() ? 'auto' : 'smooth';
    const vertical = list.scrollHeight > list.clientHeight + 1 && getComputedStyle(list).flexDirection === 'column';
    if (vertical) {
      if (tr.top < lr.top) list.scrollBy({ top: tr.top - lr.top - 4, behavior });
      else if (tr.bottom > lr.bottom) list.scrollBy({ top: tr.bottom - lr.bottom + 4, behavior });
    } else {
      if (tr.left < lr.left) list.scrollBy({ left: tr.left - lr.left - 4, behavior });
      else if (tr.right > lr.right) list.scrollBy({ left: tr.right - lr.right + 4, behavior });
    }
  };
  const sync = () => {
    const i = current();
    thumbs.forEach((t, k) => {
      t.classList.toggle('is-active', k === i);
      if (k === i) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
    });
    if (up) { up.disabled = i <= 0; up.classList.toggle('is-muted', i <= 0); }
    if (down) { down.disabled = i >= radios.length - 1; down.classList.toggle('is-muted', i >= radios.length - 1); }
    revealActive();
  };
  const goto = (i) => {
    if (i < 0 || i >= radios.length || i === current()) return;
    radios[i].checked = true;
    sync();
  };
  radios.forEach((r) => r.addEventListener('change', sync));
  up?.addEventListener('click', () => goto(current() - 1));
  down?.addEventListener('click', () => goto(current() + 1));
  if (frame) {
    frame.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); goto(current() - 1); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); goto(current() + 1); }
      else if (e.key === 'Home') { e.preventDefault(); goto(0); }
      else if (e.key === 'End') { e.preventDefault(); goto(radios.length - 1); }
    });
    let x0 = null, y0 = null;
    frame.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; x0 = t.clientX; y0 = t.clientY; }, { passive: true });
    frame.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) goto(current() + (dx < 0 ? 1 : -1));
      x0 = y0 = null;
    });
  }
  window.addEventListener('resize', revealActive);
  sync();
}

/* ---------- копирование артикула по клику (карточка товара) ---------- */
const COPY_ICON = '<svg class="icon sku-copy-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
export function skuCopyHtml(sku) {
  const s = String(sku ?? '').trim();
  if (!s || s === '—') return '<b>' + esc(s) + '</b>';
  return '<button type="button" class="sku-copy" data-copy-sku="' + esc(s) + '" title="Нажмите, чтобы скопировать артикул" aria-label="Скопировать артикул ' + esc(s) + '"><b>' + esc(s) + '</b>' + COPY_ICON + '</button><span class="sku-copied" role="status" aria-live="polite" hidden>Скопировано</span>';
}
export function artCopyHtml(article, prefix = 'Арт. ') {
  const s = String(article ?? '').trim();
  if (!s || s === '—') return esc(prefix) + esc(s);
  return esc(prefix) + '<span class="sku-wrap art-copy-wrap"><button type="button" class="sku-copy art-copy" data-copy-sku="' + esc(s) + '" title="Нажмите, чтобы скопировать артикул" aria-label="Скопировать артикул ' + esc(s) + '"><b>' + esc(s) + '</b>' + COPY_ICON + '</button><span class="sku-copied" role="status" aria-live="polite" hidden>Скопировано</span></span>';
}
async function copyTextSafe(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) { /* fallback ниже */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0;';
  document.body.appendChild(ta);
  const sel = document.getSelection();
  const prev = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  ta.remove();
  if (prev && sel) { sel.removeAllRanges(); sel.addRange(prev); }
  return ok;
}
export function initSkuCopy(root = document) {
  if (root.__skuCopyBound) return;
  root.__skuCopyBound = true;
  root.addEventListener('click', async (e) => {
    const btn = e.target.closest?.('[data-copy-sku]');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    const sku = (btn.dataset.copySku || '').trim();
    if (!sku) return;
    const ok = await copyTextSafe(sku);
    const badge = btn.parentElement?.querySelector('.sku-copied');
    if (!badge) return;
    badge.textContent = ok ? 'Скопировано' : 'Не удалось скопировать';
    badge.classList.toggle('is-error', !ok);
    badge.hidden = false;
    clearTimeout(badge.__t);
    badge.__t = setTimeout(() => { badge.hidden = true; }, 1800);
  });
}

/* ---------- вкладки карточки товара: Описание | Характеристики | Документы ---------- */
export function initProductTabs(root = document) {
  root.querySelectorAll('[data-tabs]').forEach((box) => {
    if (box.__tabsBound) return;
    box.__tabsBound = true;
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const panels = [...box.querySelectorAll('[role="tabpanel"]')];
    // статические страницы: панели — секции с <h2>; помечаем их как панели по заголовку
    if (!panels.length) {
      const map = { 'Описание': 'desc', 'Характеристики': 'specs', 'Документы': 'docs' };
      box.querySelectorAll('.product-tabpanels > section').forEach((sec) => {
        const key = map[(sec.querySelector('h2')?.textContent || '').trim()];
        if (!key) return;
        sec.classList.add('product-tabpanel');
        sec.setAttribute('role', 'tabpanel');
        sec.id = 'panel-' + key;
        sec.setAttribute('aria-labelledby', 'tab-' + key);
        sec.dataset.panel = key;
        sec.tabIndex = 0;
        if (key !== 'desc') sec.hidden = true;
        panels.push(sec);
      });
    }
    const activate = (key, focus = false) => {
      tabs.forEach((t) => {
        const on = t.dataset.tab === key;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
      panels.forEach((p) => { p.hidden = p.dataset.panel !== key; p.scrollTop = 0; });
      const wrap = box.querySelector('.product-tabpanels');
      if (wrap) wrap.scrollTop = 0;
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => activate(t.dataset.tab));
      t.addEventListener('keydown', (e) => {
        let j = null;
        if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = tabs.length - 1;
        if (j == null) return;
        e.preventDefault();
        activate(tabs[j].dataset.tab, true);
      });
    });
    const current = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    if (current) activate(current.dataset.tab);
  });
}

/* ---------- слайдер баннеров на главной (конфиг: data/banners.json) ---------- */
const BANNER_FALLBACK = { autoplayMs: 6000, slides: [{ image: 'img/banners/banner-1.jpg?v=20261226b', webp: 'img/banners/banner-1.webp?v=20261226b', width: 1344, height: 756, alt: 'Каталог инженерных систем — инженерная сантехника', href: 'catalog.html' }] };
export async function loadBanners(base = '') {
  try {
    const r = await fetch(base + 'data/banners.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    if (Array.isArray(j.slides) && j.slides.length) return j;
  } catch (e) { /* запасной вариант ниже */ }
  return BANNER_FALLBACK;
}
export function bannerSliderHtml(cfg, { staticSite = false, base = '' } = {}) {
  const slides = (cfg?.slides || []).filter((s) => s && s.image);
  if (!slides.length) return '';
  const multi = slides.length > 1;
  const items = slides.map((s, i) => {
    const href = (staticSite && s.staticHref) || s.href || (staticSite ? '/katalog/' : 'catalog.html');
    const pic = `<picture>${s.webp ? `<source srcset="${esc(base + s.webp)}" type="image/webp" />` : ''}<img src="${esc(base + s.image)}" alt="${esc(s.alt || '')}"${s.title ? ` title="${esc(s.title)}"` : ""} width="${Number(s.width) || 1344}" height="${Number(s.height) || 756}" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" draggable="false" /></picture>`;
    return `<div class="home-banner-slide${i === 0 ? ' is-active' : ''}" role="group" aria-roledescription="слайд" aria-label="${i + 1} из ${slides.length}"${i === 0 ? '' : ' aria-hidden="true"'}><a class="home-banner-link" href="${esc(href)}" draggable="false"><span class="home-banner-vfill home-banner-vfill-top" aria-hidden="true" style="background-image:url('${esc(base + 'img/banners/banner-1-edge-top.jpg?v=20261226b')}')"></span><span class="home-banner-vfill home-banner-vfill-bottom" aria-hidden="true" style="background-image:url('${esc(base + 'img/banners/banner-1-edge-bottom.jpg?v=20261226b')}')"></span><span class="home-banner-edge home-banner-edge-left" aria-hidden="true" style="background-image:url('${esc(base + (s.edgeLeft || 'img/banners/banner-1-edge-left.jpg?v=20261226b'))}')"></span>${pic}<span class="home-banner-edge home-banner-edge-right" aria-hidden="true" style="background-image:url('${esc(base + (s.edgeRight || 'img/banners/banner-1-edge-right.jpg?v=20261226b'))}')"></span></a></div>`;
  }).join('');
  const arrows = multi ? `<button type="button" class="home-banner-arrow home-banner-prev" data-banner-prev aria-label="Предыдущий баннер"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="home-banner-arrow home-banner-next" data-banner-next aria-label="Следующий баннер"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></button>` : '';
  const dots = multi ? `<div class="home-banner-dots" role="tablist" aria-label="Выбор баннера">${slides.map((_, i) => `<button type="button" class="home-banner-dot${i === 0 ? ' is-active' : ''}" data-banner-dot="${i}" aria-label="Баннер ${i + 1}" aria-selected="${i === 0}"></button>`).join('')}</div>` : '';
  return `<section class="home-banner-slider${multi ? ' is-multi' : ' is-single'}" data-banner-slider data-autoplay="${Number(cfg.autoplayMs) || 6000}" aria-roledescription="карусель" aria-label="Баннеры"><h1 class="sr-only">Каталог инженерных систем</h1><div class="home-banner-viewport"><div class="home-banner-track">${items}</div>${arrows}</div>${dots}</section>`;
}
export function initBannerSlider(root = document) {
  root.querySelectorAll('[data-banner-slider]').forEach((box) => {
    if (box.__bannerBound) return;
    box.__bannerBound = true;
    const track = box.querySelector('.home-banner-track');
    const slides = [...box.querySelectorAll('.home-banner-slide')];
    const dots = [...box.querySelectorAll('[data-banner-dot]')];
    const viewport = box.querySelector('.home-banner-viewport');
    if (!track || slides.length < 2) return;
    let idx = 0;
    let timer = null;
    const delay = Number(box.dataset.autoplay) || 6000;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const show = (n) => {
      idx = (n + slides.length) % slides.length;
      track.style.transform = `translateX(${-idx * 100}%)`;
      slides.forEach((s, i) => {
        s.classList.toggle('is-active', i === idx);
        if (i === idx) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true');
        const a = s.querySelector('a');
        if (a) a.tabIndex = i === idx ? 0 : -1;
      });
      dots.forEach((d, i) => { d.classList.toggle('is-active', i === idx); d.setAttribute('aria-selected', i === idx ? 'true' : 'false'); });
    };
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    const start = () => { stop(); if (!reduce && !document.hidden) timer = setInterval(() => show(idx + 1), delay); };
    const go = (n) => { show(n); start(); };
    box.querySelector('[data-banner-prev]')?.addEventListener('click', () => go(idx - 1));
    box.querySelector('[data-banner-next]')?.addEventListener('click', () => go(idx + 1));
    dots.forEach((d) => d.addEventListener('click', () => go(Number(d.dataset.bannerDot))));
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
    });
    // свайп пальцем или мышью; после свайпа клик по ссылке не срабатывает
    let x0 = null, y0 = null, dx = 0, dragged = false, pid = null;
    viewport.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      x0 = e.clientX; y0 = e.clientY; dx = 0; dragged = false; pid = e.pointerId;
      stop();
    });
    viewport.addEventListener('pointermove', (e) => {
      if (x0 == null || e.pointerId !== pid) return;
      dx = e.clientX - x0;
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) {
        dragged = true;
        track.style.transition = 'none';
        track.style.transform = `translateX(calc(${-idx * 100}% + ${dx}px))`;
      }
    });
    const end = (e) => {
      if (x0 == null || (e.pointerId != null && e.pointerId !== pid)) return;
      track.style.transition = '';
      const threshold = Math.min(80, viewport.clientWidth * 0.15);
      if (dragged && Math.abs(dx) > threshold) show(idx + (dx < 0 ? 1 : -1)); else show(idx);
      x0 = null; pid = null;
      start();
      setTimeout(() => { dragged = false; }, 0);
    };
    viewport.addEventListener('pointerup', end);
    viewport.addEventListener('pointercancel', end);
    viewport.addEventListener('pointerleave', (e) => { if (x0 != null && e.pointerType === 'mouse') end(e); });
    viewport.addEventListener('click', (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); } }, true);
    viewport.addEventListener('dragstart', (e) => e.preventDefault());
    box.addEventListener('mouseenter', stop);
    box.addEventListener('mouseleave', start);
    box.addEventListener('focusin', stop);
    box.addEventListener('focusout', start);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    show(0);
    start();
  });
}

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
  return Array.isArray(list) ? list : [];
}
export function productThumb(data, p) {
  const imgs = productImages(data, p);
  if (!imgs.length) return icon('pipe');
  return '<img src="' + esc(imgs[0]) + '" alt="' + esc(p.name) + '" loading="lazy" decoding="async" />';
}

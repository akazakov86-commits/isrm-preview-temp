import { CONFIG } from '../config.js';
import { $, $$, esc, icon, fmtPrice, fmtNum, plural, getQuery, setQuery, cart, toast, articleOf, artCopyHtml, initSkuCopy, breadcrumbs, sectionUrl, productUrl, availBadge, placeholderImg, searchProducts, cmpValues, boot, P, cardStepper, productThumb, fmtProductPrice } from '../lib.js';

const data = await boot();
const main = $('#main');
// Статическая сборка: страница уже отрисована на сервере, приложение подключается как «улучшение»
const PAGE = window.__PAGE || null;
const PAGE_SECTION = PAGE?.section || '';

// Новые фильтры: значения товара лежат в p.filters, подписи — в filterDefs (filters.json),
// список фильтров узла — в node.filtersAvailable (categories_tree.json).
const FILTER_DEFS = data.filterDefs || {};
const FACET_ORDER = [...new Set([...Object.keys(FILTER_DEFS), 'brand', 'series', 'kind', 'dn', 'pn', 'size', 'conn', 'material', 'handle', 'outputs', 'power', 'volume', 'voltage', 'qmax', 'hmax', 'dpipe', 'pipe_d', 'insul', 'color', 'width'])];
const ROOT_FACETS = ['brand', 'avail'].filter((k) => !Object.keys(FILTER_DEFS).length || k in FILTER_DEFS);   // вне раздела — бренд и наличие
const DN_INCH = { '10': '3/8"', '15': '1/2"', '20': '3/4"', '25': '1"', '32': '1 1/4"', '40': '1 1/2"', '50': '2"', '65': '2 1/2"', '80': '3"', '100': '4"' };
// Дюймы показываем только там, где Ду относится к резьбовой арматуре и резьбовым фитингам.
function dnInchesHere() {
  const s = st.s || '';
  if (s.startsWith('truby-i-fitingi/rezbovye-fitingi')) return true;
  if (s === 'zapornaya-i-reguliruyuschaya-armatura/sharovye-krany/latunnye') return true;
  if (s === 'zapornaya-i-reguliruyuschaya-armatura/sharovye-krany/s-elektroprivodom') return true;
  if (s.startsWith('zapornaya-i-reguliruyuschaya-armatura/filtry-gruboy-ochistki')) return true;
  if (s.startsWith('zapornaya-i-reguliruyuschaya-armatura/klapany')) return true;
  return false;
}
function facetValueLabel(k, v) {
  if (k === 'dn' && dnInchesHere()) {
    const inch = DN_INCH[String(v).trim()];
    if (inch) return `${v} (${inch})`;
  }
  return String(v);
}
const facetMeta = (k) => FILTER_DEFS[k] || (k === 'brand' ? { label: 'Бренд', unit: '' } : k === 'series' ? { label: 'Серия', unit: '' } : data.paramDefs[k]) || { label: k, unit: '' };
const facetVal = (p, k) => {
  if (p.filters && p.filters[k] != null) return p.filters[k];
  if (k === 'brand') return p.brand;
  if (k === 'series') return p.series;
  return p.params ? p.params[k] : undefined;
};
function nodeFacetKeys(node) {
  if (!node) return ROOT_FACETS;
  const list = node.filtersAvailable || node.filters;
  return Array.isArray(list) && list.length ? list : ROOT_FACETS;
}
const SORTS = { default: 'По прайс-листу', price_asc: 'Цена: по возрастанию', price_desc: 'Цена: по убыванию', name_asc: 'Название: А → Я', name_desc: 'Название: Я → А' };

/* ---------- состояние <-> URL ---------- */
function readState() {
  const q = getQuery();
  const st = { s: q.get('s') || PAGE_SECTION, q: q.get('q') || '', sort: q.get('sort') || '', view: q.get('view') || localStorage.getItem('catalog_view') || 'grid',
    page: Math.max(1, parseInt(q.get('page'), 10) || 1), pmin: q.has('pmin') ? parseFloat(q.get('pmin')) : null, pmax: q.has('pmax') ? parseFloat(q.get('pmax')) : null, f: {} };
  if (!data.nodes.has(st.s)) st.s = '';
  for (const k of FACET_ORDER) { const v = q.getAll(k); if (v.length) st.f[k] = new Set(v); }
  if (!SORTS[st.sort] || (st.sort === 'default')) st.sort = '';
  return st;
}
function toParams(st) {
  const u = new URLSearchParams();
  if (st.s && st.s !== PAGE_SECTION) u.set('s', st.s);
  if (st.q) u.set('q', st.q);
  for (const k of FACET_ORDER) if (st.f[k]?.size) [...st.f[k]].forEach((v) => u.append(k, v));
  if (st.pmin != null) u.set('pmin', st.pmin);
  if (st.pmax != null) u.set('pmax', st.pmax);
  if (st.sort) u.set('sort', st.sort);
  if (st.view === 'list') u.set('view', 'list');
  if (st.page > 1) u.set('page', st.page);
  return u;
}
let st = readState();
let expandedFacets = new Set();       // раскрытые «Показать все»
let treeOpen = new Set();             // вручную раскрытые узлы дерева
let closedFacets = new Set();         // свёрнутые пользователем фильтры
const commit = (opts) => { setQuery(toParams(st), opts); render(true); };

/* ---------- скелет страницы ---------- */
main.innerHTML = `
<div class="container">
  <div id="crumbs"></div>
  <div class="page-head"><h1 id="title"></h1><span class="count" id="count"></span></div>
  <div class="catalog-layout">
    <aside class="sidebar" id="sidebar" aria-label="Разделы и фильтры">
      <div class="sidebar-head"><span>Разделы и фильтры</span><button class="icon-btn" id="closeSb" aria-label="Закрыть">${icon('close')}</button></div>
      <div class="sidebar-scroll">
        <div class="sb-block"><div class="sb-title">Разделы</div><div class="tree-wrap"><ul class="tree" id="tree"></ul></div></div>
        <div class="sb-block" id="filters"></div>
      </div>
      <div class="sidebar-foot"><button class="btn" id="sbReset" type="button">Сбросить</button><button class="btn btn-accent" id="sbApply" type="button"></button></div>
    </aside>
    <section>
      <div class="subsections" id="subs"></div>
      <div class="toolbar">
        <button class="btn only-mobile" id="openSb" type="button">${icon('filter')} Разделы и фильтры <span id="fbadge"></span></button>
        <div class="active-chips" id="chips"></div>
        <span class="spacer"></span>
        <label class="sr-only" for="sort">Сортировка</label>
        <select class="input" id="sort"></select>
        <div class="view-toggle" role="group" aria-label="Вид списка">
          <button type="button" data-view="grid" aria-label="Плитка" title="Плитка">${icon('grid')}</button>
          <button type="button" data-view="list" aria-label="Список" title="Список">${icon('list')}</button>
        </div>
      </div>
      <div id="list"></div>
      <nav class="pagination" id="pager" aria-label="Страницы"></nav>
    </section>
  </div>
</div>
<div class="overlay" id="overlay" hidden></div>`;

/* ---------- вычисления ---------- */
function compute() {
  const node = st.s ? data.nodes.get(st.s) : null;
  let scope = node ? data.products.filter((p) => p.secIds.includes(node.id)) : data.products;
  if (st.q) scope = searchProducts(data, st.q, scope);
  const prices = scope.map((p) => p.price);
  const pMin = prices.length ? Math.floor(Math.min(...prices)) : 0;
  const pMax = prices.length ? Math.ceil(Math.max(...prices)) : 0;
  const inPrice = (p) => (st.pmin == null || p.price >= st.pmin) && (st.pmax == null || p.price <= st.pmax);
  const inFacets = (p, except) => FACET_ORDER.every((k) => k === except || !st.f[k]?.size || st.f[k].has(facetVal(p, k)));
  const items = scope.filter((p) => inPrice(p) && inFacets(p, null));
  // фасеты с «живыми» счётчиками: счёт по товарам, прошедшим все ОСТАЛЬНЫЕ фильтры и цену
  const keys = node ? nodeFacetKeys(node) : (st.q ? [...new Set(data.sections.flatMap((s) => nodeFacetKeys(s)))] : ROOT_FACETS);
  const facets = [];
  for (const k of keys) {
    const all = new Set(scope.map((p) => facetVal(p, k)).filter((v) => v != null));
    if (all.size < 2 && !st.f[k]?.size) continue;
    if (all.size < 2) continue;
    const counts = new Map([...all].map((v) => [v, 0]));
    for (const p of scope) if (inPrice(p) && inFacets(p, k)) { const v = facetVal(p, k); if (v != null) counts.set(v, counts.get(v) + 1); }
    for (const v of st.f[k] || []) if (!counts.has(v)) counts.set(v, 0);
    const textKeys = new Set(['brand', 'series', 'kind', 'material', 'conn', 'thread', 'conn_type', 'handle', 'fullbore', 'orient', 'system', 'joint', 'reinforced', 'color', 'flowmeters', 'outlet_conn', 'pump_type', 'cartridge', 'purpose', 'coating', 'avail']);
    const vals = [...counts.keys()].sort(textKeys.has(k) ? (a, b) => String(a).localeCompare(String(b), 'ru') : cmpValues);
    facets.push({ key: k, meta: facetMeta(k), vals, counts });
  }
  // сортировка
  const sorted = [...items];
  const nameCmp = (a, b) => a.name.localeCompare(b.name, 'ru', { numeric: true });
  if (st.sort === 'price_asc') sorted.sort((a, b) => a.price - b.price || nameCmp(a, b));
  else if (st.sort === 'price_desc') sorted.sort((a, b) => b.price - a.price || nameCmp(a, b));
  else if (st.sort === 'name_asc') sorted.sort(nameCmp);
  else if (st.sort === 'name_desc') sorted.sort((a, b) => nameCmp(b, a));
  return { node, scope, pMin, pMax, facets, items: sorted };
}

/* ---------- рендер ---------- */
let C;
/* ---------- без скачков при выборе фильтров (Алексей, 26.12.2026) ----------
   Перед перерисовкой запоминаем прокрутку окна, боковой панели и дерева, фокус и высоту блока подразделов;
   после перерисовки возвращаем всё на место. Дерево разделов перерисовывается только при смене раздела/поиска. */
let lastTreeKey = null;
let subsReserved = 0;
let subsReservedFor = null;
function captureScroll() {
  const ae = document.activeElement;
  let focus = null;
  if (ae && ae !== document.body && main.contains(ae)) {
    if (ae.matches('input[data-k]')) focus = { sel: `input[data-k="${CSS.escape(ae.dataset.k)}"][value="${CSS.escape(ae.value)}"]` };
    else if (ae.id) focus = { sel: '#' + CSS.escape(ae.id) };
    else if (ae.matches('[data-more],[data-less]')) focus = { sel: ae.hasAttribute('data-more') ? `[data-more="${CSS.escape(ae.dataset.more)}"]` : `[data-less="${CSS.escape(ae.dataset.less)}"]`, alt: ae.hasAttribute('data-more') ? `[data-less="${CSS.escape(ae.dataset.more)}"]` : `[data-more="${CSS.escape(ae.dataset.less)}"]` };
  }
  return {
    y: (document.body.style.position === 'fixed' ? drawerScrollY : window.scrollY), x: window.scrollX,
    sb: $('#sidebar')?.scrollTop || 0,
    ss: $('.sidebar-scroll')?.scrollTop || 0,
    tw: $('.tree-wrap')?.scrollTop || 0,
    focus,
  };
}
function restoreScroll(sv) {
  if (!sv) return;
  const sb = $('#sidebar'), ss = $('.sidebar-scroll'), tw = $('.tree-wrap');
  if (tw && tw.scrollTop !== sv.tw) tw.scrollTop = sv.tw;
  if (ss && ss.scrollTop !== sv.ss) ss.scrollTop = sv.ss;
  if (sb && sb.scrollTop !== sv.sb) sb.scrollTop = sv.sb;
  if (sv.focus) {
    const el = main.querySelector(sv.focus.sel) || (sv.focus.alt ? main.querySelector(sv.focus.alt) : null);
    if (el && document.activeElement !== el) { try { el.focus({ preventScroll: true }); } catch (e) { /* старый браузер */ } }
  }
  if (window.scrollY !== sv.y || window.scrollX !== sv.x) window.scrollTo(sv.x, sv.y);
}
// Если после фильтрации список товаров стал коротким и найденные товары оказались выше окна
// (пользователь прокрутил длинный список далеко вниз), показываем начало списка — без пустого места снизу.
// Внутренняя прокрутка левой панели при этом сохраняется.
function revealResultsIfAbove(sv) {
  const layout = $('.catalog-layout');
  if (layout && layout.style.minHeight) layout.style.minHeight = '';
  if (!sv || sv.y <= 0) return;
  const list = $('#list');
  if (!list) return;
  // Пока мобильная панель открыта, body зафиксирован и высота документа схлопнута — не считаем это концом страницы.
  if (document.body.style.position === 'fixed') return;
  const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 68;
  const lr = list.getBoundingClientRect();
  const maxY = document.documentElement.scrollHeight - window.innerHeight;
  const listAbove = lr.bottom <= headerH + 8;          // весь список выше видимой области
  const beyondEnd = sv.y > maxY + 1;                     // прежняя прокрутка дальше нового конца страницы
  if (listAbove || (beyondEnd && lr.top < headerH)) {
    const sec = list.closest('section') || list;
    const top = Math.max(0, Math.round(sec.getBoundingClientRect().top + window.scrollY - headerH - 12));
    window.scrollTo(sv.x, Math.min(top, Math.max(0, maxY)));
    sv.y = window.scrollY;                              // restoreScroll не вернёт старую прокрутку
  }
}
function listDocTop() {
  const list = $('#list');
  return list ? list.getBoundingClientRect().top + window.scrollY : 0;
}
function render(keepScroll = false) {
  const sv = keepScroll ? captureScroll() : null;
  const beforeTop = sv ? listDocTop() : 0;
  renderInner();
  // Блок подразделов над тулбаром появляется или исчезает при смене раздела и сдвигает список.
  // Если страница уже прокручена, сдвигаем прокрутку на ту же величину — товары остаются на месте.
  if (sv && sv.y > 0) {
    const delta = Math.round(listDocTop() - beforeTop);
    if (delta) sv.y = Math.max(0, sv.y + delta);
  }
  revealResultsIfAbove(sv);
  restoreScroll(sv);
  if (sv) requestAnimationFrame(() => restoreScroll(sv));
}
function renderInner() {
  C = compute();
  const { node, items } = C;
  const pages = Math.max(1, Math.ceil(items.length / CONFIG.pageSize));
  if (st.page > pages) st.page = pages;

  // заголовок и крошки
  const title = st.q ? `Результаты поиска: «${st.q}»` : node ? node.name : 'Все товары';
  const crumbs = [{ label: 'Главная', href: P.home }];
  if (node) node.path.forEach((n, i) => crumbs.push({ label: n.name, href: i === node.path.length - 1 ? '' : sectionUrl(n) }));
  else crumbs.push({ label: st.q ? 'Поиск' : 'Все товары' });
  $('#crumbs').innerHTML = breadcrumbs(crumbs);
  $('#title').textContent = title;
  if (!PAGE) document.title = title + ' — Каталог';
  $('#count').textContent = `${fmtNum(items.length)} ${plural(items.length, 'товар', 'товара', 'товаров')}`;

  const treeKey = `${st.s}|${st.q ? 1 : 0}`;
  if (treeKey !== lastTreeKey) { renderTree(); lastTreeKey = treeKey; }
  renderFilters(); renderChips(); renderSubs();
  renderToolbar(); renderList(pages);
}

function renderTree() {
  const cur = st.s;
  const curNode = cur ? data.nodes.get(cur) : null;
  const open = new Set([...(curNode ? curNode.path.map((n) => n.id) : []), ...treeOpen]);
  const li = (n) => {
    const has = n.children.length > 0;
    return `<li class="${open.has(n.id) && has ? 'open' : ''}" data-id="${n.id}"><div class="row">
      <button class="tgl ${has ? '' : 'tgl-none'}" type="button" aria-label="Развернуть/свернуть" ${has ? `aria-expanded="${open.has(n.id)}"` : 'tabindex="-1"'}>${icon('chev')}</button>
      <a href="${sectionUrl(n)}" class="${n.id === cur ? 'current' : ''}"><span>${esc(n.name)}</span><span class="n">${n.count}</span></a></div>
      ${has ? `<ul>${n.children.map(li).join('')}</ul>` : ''}</li>`;
  };
  $('#tree').innerHTML = `<li><div class="row"><button class="tgl tgl-none" tabindex="-1">${icon('chev')}</button><a href="${P.catalog}" class="${!cur ? 'current' : ''}"><span>Все товары</span><span class="n">${data.products.length}</span></a></div></li>` + data.sections.map(li).join('');
}

function renderFilters() {
  const { facets, pMin, pMax } = C;
  const hasPrice = pMax > pMin;
  const priceHtml = hasPrice ? `
    <div class="facet" style="padding-top:0"><div class="sb-title" style="margin-bottom:8px">Цена, ₽</div>
      <div class="price-inputs"><div><label for="pmin">от</label><input class="input" id="pmin" type="number" inputmode="numeric" min="${pMin}" max="${pMax}" placeholder="${pMin}"/></div>
      <div><label for="pmax">до</label><input class="input" id="pmax" type="number" inputmode="numeric" min="${pMin}" max="${pMax}" placeholder="${pMax}"/></div></div>
      <div class="range"><div class="range-fill" id="rfill"></div><input type="range" id="rmin" min="0" max="1000" step="1" aria-label="Цена от"/><input type="range" id="rmax" min="0" max="1000" step="1" aria-label="Цена до"/></div>
    </div>` : '';
  const fh = facets.map((f) => {
    const sel = st.f[f.key] || new Set();
    const exp = expandedFacets.has(f.key);
    // показываем первые 8; выбранные и ненулевые — приоритетно не прячем
    const LIM = 8;
    let vals = f.vals;
    const hidden = !exp && vals.length > LIM + 2;
    if (hidden) {
      const head = vals.slice(0, LIM);
      const rest = vals.slice(LIM).filter((v) => sel.has(v));
      vals = [...head, ...rest];
    }
    const title = f.meta.label + (f.meta.unit ? ', ' + f.meta.unit : '');
    return `<details class="facet" data-key="${f.key}" ${closedFacets.has(f.key) ? '' : 'open'}><summary><span>${esc(title)}${sel.size ? `<span class="facet-sel">${sel.size}</span>` : ''}</span></summary>
      <div class="facet-body">
        ${vals.map((v) => { const n = f.counts.get(v); const id = `f_${f.key}_${esc(v)}`; return `<label class="fopt ${n === 0 ? 'is-zero' : ''}"><input type="checkbox" data-k="${f.key}" value="${esc(v)}" ${sel.has(v) ? 'checked' : ''}/><span>${esc(facetValueLabel(f.key, v))}</span><span class="cnt">${n}</span></label>`; }).join('')}
        ${hidden ? `<button class="facet-more" type="button" data-more="${f.key}">Показать все (${f.vals.length})</button>` : (exp && f.vals.length > LIM + 2 ? `<button class="facet-more" type="button" data-less="${f.key}">Свернуть</button>` : '')}
      </div></details>`;
  }).join('');
  const any = hasFilters();
  $('#filters').innerHTML = `<div class="sb-title">Фильтры <button class="btn btn-ghost btn-sm" type="button" data-reset ${any ? '' : 'disabled'}>Сбросить</button></div>${priceHtml}${fh || (hasPrice ? '' : '<p class="muted">Для этого раздела нет доступных фильтров.</p>')}`;
  if (hasPrice) initPrice();
  $('#sbApply').textContent = `Показать ${fmtNum(C.items.length)} ${plural(C.items.length, 'товар', 'товара', 'товаров')}`;
  $('#sbReset').disabled = !any;
}

/* ползунок цены: нелинейная (кубическая) шкала, чтобы мелкие цены были различимы рядом с очень дорогими */
function initPrice() {
  const { pMin, pMax } = C;
  const toPos = (v) => Math.round(1000 * Math.cbrt(Math.max(0, Math.min(1, (v - pMin) / (pMax - pMin)))));
  const toPrice = (pos) => Math.round(pMin + (pMax - pMin) * Math.pow(pos / 1000, 3));
  const iMin = $('#pmin'), iMax = $('#pmax'), rMin = $('#rmin'), rMax = $('#rmax'), fill = $('#rfill');
  const vMin = st.pmin ?? pMin, vMax = st.pmax ?? pMax;
  iMin.value = st.pmin != null ? st.pmin : ''; iMax.value = st.pmax != null ? st.pmax : '';
  rMin.value = toPos(vMin); rMax.value = toPos(vMax);
  const paint = () => { fill.style.left = (rMin.value / 10) + '%'; fill.style.right = (100 - rMax.value / 10) + '%'; };
  paint();
  const apply = (replace) => {
    const a = iMin.value === '' ? null : Math.max(pMin, parseFloat(iMin.value));
    const b = iMax.value === '' ? null : Math.min(pMax, parseFloat(iMax.value));
    st.pmin = a != null && a > pMin ? Math.min(a, b ?? Infinity) : null;
    st.pmax = b != null && b < pMax ? Math.max(b, a ?? 0) : null;
    st.page = 1; commit({ replace });
  };
  let t;
  const onSlide = (which) => () => {
    if (+rMin.value > +rMax.value) { if (which === 'min') rMin.value = rMax.value; else rMax.value = rMin.value; }
    paint();
    iMin.value = +rMin.value > 0 ? toPrice(+rMin.value) : ''; iMax.value = +rMax.value < 1000 ? toPrice(+rMax.value) : '';
    clearTimeout(t); t = setTimeout(() => apply(true), 250);
  };
  rMin.addEventListener('input', onSlide('min')); rMax.addEventListener('input', onSlide('max'));
  [iMin, iMax].forEach((el) => { el.addEventListener('change', () => apply(false)); el.addEventListener('keydown', (e) => { if (e.key === 'Enter') apply(false); }); });
}

function hasFilters() { return st.pmin != null || st.pmax != null || Object.values(st.f).some((s) => s.size); }

function renderChips() {
  const chips = [];
  if (st.q) chips.push(`<span class="chip chip-active">Поиск: ${esc(st.q)} <button type="button" data-rm-q aria-label="Убрать поиск">×</button></span>`);
  for (const k of FACET_ORDER) for (const v of st.f[k] || []) chips.push(`<span class="chip chip-active">${esc(facetMeta(k).label)}: ${esc(facetValueLabel(k, v))} <button type="button" data-rm-k="${k}" data-rm-v="${esc(v)}" aria-label="Убрать">×</button></span>`);
  if (st.pmin != null || st.pmax != null) chips.push(`<span class="chip chip-active">Цена: ${st.pmin != null ? 'от ' + fmtNum(st.pmin) : ''} ${st.pmax != null ? 'до ' + fmtNum(st.pmax) : ''} <button type="button" data-rm-price aria-label="Убрать">×</button></span>`);
  $('#chips').innerHTML = chips.join('') + (chips.length > 1 || hasFilters() ? '<button class="btn btn-ghost btn-sm" type="button" data-reset>Сбросить всё</button>' : '');
  const n = Object.values(st.f).reduce((a, s) => a + s.size, 0) + (st.pmin != null || st.pmax != null ? 1 : 0);
  $('#fbadge').textContent = n ? `(${n})` : '';
}

function renderSubs() {
  const { node } = C;
  const box = $('#subs');
  const key = `${st.s}|${st.q ? 1 : 0}`;
  if (subsReservedFor !== key) { subsReserved = 0; subsReservedFor = key; box.style.minHeight = ''; }
  const show = node && node.children.length && !hasFilters() && !st.q;
  if (show) {
    box.style.minHeight = '';
    box.style.visibility = '';
    box.hidden = false;
    box.innerHTML = node.children.map((c) => `<a class="chip" href="${sectionUrl(c)}">${esc(c.name)} <small>${c.count}</small></a>`).join('');
    subsReserved = Math.max(subsReserved, Math.round(box.getBoundingClientRect().height));
    return;
  }
  // при активных фильтрах подразделы скрываются, но место под ними остаётся — список товаров не прыгает вверх
  if (node && node.children.length && !st.q && subsReserved > 0) {
    box.innerHTML = '';
    box.hidden = false;
    box.style.visibility = 'hidden';
    box.style.minHeight = subsReserved + 'px';
    return;
  }
  box.innerHTML = '';
  box.hidden = true;
}

function renderToolbar() {
  const sel = $('#sort');
  const opts = { ...(st.q ? { '': 'По релевантности' } : { '': SORTS.default }), ...Object.fromEntries(Object.entries(SORTS).filter(([k]) => k !== 'default')) };
  sel.innerHTML = Object.entries(opts).map(([k, v]) => `<option value="${k}" ${k === st.sort ? 'selected' : ''}>${v}</option>`).join('');
  $$('.view-toggle button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === st.view)));
}

function card(p) {
  const inC = cart.qty(p.id);
  return `<article class="pcard" data-id="${p.id}">
    <a class="pimg" href="${productUrl(p)}" tabindex="-1" aria-hidden="true">${productThumb(data, p)}</a>
    <div class="pbody">
      <div class="pinfo">
        <div class="pbrand">${esc(p.brand)}${p.series ? ' · ' + esc(p.series) : ''}</div>
        <a class="pname" href="${productUrl(p)}">${esc(p.name)}</a>
        <div class="part">${artCopyHtml(articleOf(p))} ${availBadge(p)}</div>
      </div>
      <div class="pbuy${inC ? ' in-cart' : ''}">
        <div class="pprice">${fmtProductPrice(p)}${(Number(p.price) || 0) ? ` <small>/ ${esc(p.unit)}</small>` : ''}</div>
        <button class="btn btn-accent btn-sm" type="button" data-add>${icon('cart')} ${inC ? `В корзине (${inC})` : 'В корзину'}</button>
        ${cardStepper(p.id, inC)}
      </div></div></article>`;
}

function renderList(pages) {
  const { items } = C;
  const box = $('#list');
  if (!items.length) {
    box.innerHTML = `<div class="empty">${icon('search')}<h2>Ничего не найдено</h2><p>Попробуйте изменить условия фильтров или запрос.</p><button class="btn btn-accent" data-reset type="button">Сбросить фильтры</button>${st.q ? ` <a class="btn" href="${P.catalog}">Весь каталог</a>` : ''}</div>`;
    $('#pager').innerHTML = ''; return;
  }
  const from = (st.page - 1) * CONFIG.pageSize;
  box.innerHTML = `<div class="products ${st.view === 'list' ? 'list' : 'grid'}">${items.slice(from, from + CONFIG.pageSize).map(card).join('')}</div>`;
  // пагинация
  const link = (n, label, cls = '') => `<a href="${pageHref(n)}" data-page="${n}" class="${cls}" ${cls === 'cur' ? 'aria-current="page"' : ''}>${label}</a>`;
  let h = '';
  if (pages > 1) {
    h += st.page > 1 ? link(st.page - 1, '‹') : '<span class="dis">‹</span>';
    const set = new Set([1, pages, st.page - 1, st.page, st.page + 1].filter((n) => n >= 1 && n <= pages));
    let prev = 0;
    [...set].sort((a, b) => a - b).forEach((n) => { if (n - prev > 1) h += '<span class="dots">…</span>'; h += link(n, n, n === st.page ? 'cur' : ''); prev = n; });
    h += st.page < pages ? link(st.page + 1, '›') : '<span class="dis">›</span>';
    h += `<span class="dots" style="width:100%;height:auto;text-align:center;margin-top:4px">Показано ${from + 1}–${Math.min(from + CONFIG.pageSize, items.length)} из ${fmtNum(items.length)}</span>`;
  }
  $('#pager').innerHTML = h;
}
const pageHref = (n) => { const u = toParams({ ...st, page: n }); return location.pathname + (u.toString() ? '?' + u : ''); };

/* ---------- события ---------- */
const sb = $('#sidebar'), overlay = $('#overlay');
let drawerScrollY = 0;
const setDrawer = (open) => {
  const was = sb.classList.contains('is-open');
  if (open && !was) drawerScrollY = window.scrollY;
  sb.classList.toggle('is-open', open);
  overlay.hidden = !open;
  if (open) {
    document.body.style.position = 'fixed';
    document.body.style.top = `-${drawerScrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
  } else {
    document.body.style.position = '';
    document.body.style.top = '';
    document.body.style.left = '';
    document.body.style.right = '';
    document.body.style.width = '';
    document.body.style.overflow = '';
    if (was) {
      window.scrollTo(0, drawerScrollY);
      const list = $('#list');
      if (list && drawerScrollY > 0) {
        const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 68;
        const lr = list.getBoundingClientRect();
        const maxY = document.documentElement.scrollHeight - window.innerHeight;
        if (lr.bottom <= headerH + 8 || (drawerScrollY > maxY + 1 && lr.top < headerH)) {
          const sec = list.closest('section') || list;
          const top = Math.max(0, Math.round(sec.getBoundingClientRect().top + window.scrollY - headerH - 12));
          window.scrollTo(0, Math.min(top, Math.max(0, maxY)));
        }
      }
    }
  }
};
$('#openSb').addEventListener('click', () => setDrawer(true));
$('#closeSb').addEventListener('click', () => setDrawer(false));
$('#sbApply').addEventListener('click', () => setDrawer(false));
overlay.addEventListener('click', () => setDrawer(false));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setDrawer(false); });

const resetFilters = () => { st.f = {}; st.pmin = st.pmax = null; st.page = 1; commit(); };
$('#sbReset').addEventListener('click', resetFilters);

main.addEventListener('click', (e) => {
  const t = e.target;
  if (t.closest('[data-reset]')) { resetFilters(); return; }
  if (t.closest('[data-rm-q]')) { st.q = ''; st.page = 1; commit(); return; }
  if (t.closest('[data-rm-price]')) { st.pmin = st.pmax = null; st.page = 1; commit(); return; }
  const rm = t.closest('[data-rm-k]');
  if (rm) { st.f[rm.dataset.rmK]?.delete(rm.dataset.rmV); st.page = 1; commit(); return; }
  const more = t.closest('[data-more]'); if (more) { const sv = captureScroll(); expandedFacets.add(more.dataset.more); renderFilters(); restoreScroll(sv); return; }
  const less = t.closest('[data-less]'); if (less) { const sv = captureScroll(); expandedFacets.delete(less.dataset.less); renderFilters(); restoreScroll(sv); return; }
  const secLink = t.closest('#tree a, #subs a, #crumbs a');
  if (secLink && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
    const href = secLink.getAttribute('href') || '';
    let u = null;
    try { u = new URL(href, location.href); } catch (err) { u = null; }
    const sameCatalog = u && u.origin === location.origin && u.pathname === location.pathname && !u.searchParams.get('q');
    if (sameCatalog) {
      e.preventDefault();
      const next = u.searchParams.get('s') || '';
      if (next !== (st.s || '')) {
        st.s = data.nodes.has(next) ? next : '';
        st.q = '';
        st.f = {};
        st.pmin = st.pmax = null;
        st.page = 1;
        commit();
      }
      if (window.matchMedia('(max-width: 860px)').matches && sb.classList.contains('is-open')) setDrawer(false);
      return;
    }
  }
  const tg = t.closest('.tree .tgl:not(.tgl-none)');
  if (tg) { const li = tg.closest('li'); const id = li.dataset.id; li.classList.toggle('open'); tg.setAttribute('aria-expanded', li.classList.contains('open')); if (li.classList.contains('open')) treeOpen.add(id); else treeOpen.delete(id); return; }
  const pg = t.closest('[data-page]');
  if (pg) { e.preventDefault(); st.page = +pg.dataset.page; commit(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const v = t.closest('.view-toggle button');
  if (v) { st.view = v.dataset.view; localStorage.setItem('catalog_view', st.view); commit({ replace: true }); return; }
  // карточка: количество и добавление
  const card_ = t.closest('.pcard');
  if (card_) {
    const id = card_.dataset.id, inp = $('.qty input', card_);
    const q = () => 1;
    const qb = t.closest('.qty button');
    if (qb) { inp.value = Math.max(1, q() + Number(qb.dataset.d)); return; }
    const add = t.closest('[data-add]');
    if (add) {
      const p = data.byId.get(id);
      cart.add(id, q(), p.price);
      add.classList.add('is-added'); add.innerHTML = icon('check') + ' Добавлено';
      toast(`Добавлено: ${q()} ${esc(p.unit)}. <a href="${P.cart}">Корзина</a>`);
      setTimeout(() => { add.classList.remove('is-added'); add.innerHTML = `${icon('cart')} В корзине (${cart.qty(id)})`; }, 1200);
    }
  }
});
main.addEventListener('change', (e) => {
  const t = e.target;
  if (t.matches('input[data-k]')) {
    const k = t.dataset.k; (st.f[k] ||= new Set());
    t.checked ? st.f[k].add(t.value) : st.f[k].delete(t.value);
    st.page = 1; commit();
  } else if (t.id === 'sort') { st.sort = t.value; st.page = 1; commit(); }
});
main.addEventListener('toggle', (e) => {
  const d = e.target; if (!d.matches?.('details.facet')) return;
  d.open ? closedFacets.delete(d.dataset.key) : closedFacets.add(d.dataset.key);
}, true);
window.addEventListener('popstate', () => { st = readState(); render(true); });
window.addEventListener('storage', () => { if (C) renderList(Math.max(1, Math.ceil(C.items.length / CONFIG.pageSize))); });  // корзина изменена в другой вкладке

render();
initSkuCopy(document);

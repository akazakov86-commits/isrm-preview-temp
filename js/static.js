// Прогрессивное улучшение статических страниц (site-static/): корзина, поиск с подсказками,
// меню каталога и подключение приложения фильтров. Без JS страницы остаются читаемыми и ссылки работают.
import { $, $$, esc, fmtPrice, fmtNum, plural, cart, toast, loadData, searchProducts, productUrl, searchUrl, articleOf, icon, P, initLightbox, syncCardSteppers } from './lib.js';

const pageEl = document.getElementById('page-data');
const PAGE = pageEl ? JSON.parse(pageEl.textContent) : {};
window.__PAGE = PAGE;
const FILTER_KEYS = ['s', 'q', 'sort', 'view', 'page', 'pmin', 'pmax', 'brand', 'series', 'kind', 'dn', 'pn', 'size', 'conn', 'material', 'handle', 'outputs', 'power', 'volume', 'voltage', 'qmax', 'hmax', 'dpipe', 'pipe_d', 'insul', 'color', 'width'];

$$('[data-js]').forEach((el) => { el.hidden = false; });

/* ---- меню каталога ---- */
const menu = $('#catalogMenu'), mbtn = $('#catalogBtn');
if (menu && mbtn) {
  const toggle = (open) => { menu.hidden = !open; mbtn.setAttribute('aria-expanded', String(open)); };
  mbtn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); toggle(menu.hidden); });
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) toggle(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggle(false); });
}

/* ---- корзина в шапке ---- */
function updCart() {
  const t = cart.lite();
  const badge = $('#cartBadge'); if (!badge) return;
  badge.textContent = t.lines; badge.dataset.n = t.lines;
  const sum = $('#cartSum'); if (sum) sum.textContent = t.lines && t.sum != null ? fmtPrice(t.sum) : 'Корзина';
  const mc = $('#mobileCart');
  const show = t.lines > 0 && !['cart', 'order'].includes(PAGE.type);
  if (mc) {
    mc.hidden = !show; document.body.classList.toggle('has-mobile-cart', show);
    $('#mcCount').textContent = `Корзина · ${t.lines} ${plural(t.lines, 'позиция', 'позиции', 'позиций')}`;
    $('#mcSum').textContent = t.sum != null ? fmtPrice(t.sum) : '';
  }
}
function syncCardBtns() {
  $$('.pcard [data-add]').forEach((btn) => {
    if (btn.classList.contains('is-added')) return;
    const n = cart.qty(btn.dataset.id);
    btn.innerHTML = `${icon('cart')} ${n ? `В корзине (${n})` : 'В корзину'}`;
  });
}
updCart(); syncCardBtns(); syncCardSteppers();
window.addEventListener('cart:change', () => { updCart(); syncCardBtns(); });

/* ---- поиск: каталог подгружается только при первом взаимодействии ---- */
const input = $('#searchInput'), box = $('#suggest');
if (input) {
  const q0 = new URLSearchParams(location.search).get('q'); if (q0) input.value = q0;
  let idx = -1, timer, data;
  const close = () => { box.hidden = true; idx = -1; };
  const render = async () => {
    const q = input.value.trim();
    if (q.length < 2) return close();
    data = data || await loadData();
    const res = searchProducts(data, q);
    if (!res.length) { box.innerHTML = '<div class="s-empty">Ничего не найдено</div>'; box.hidden = false; return; }
    box.innerHTML = res.slice(0, 6).map((p) => `<a class="s-item" href="${productUrl(p)}"><span class="s-name">${esc(p.name)}</span><span class="s-art">Арт. ${esc(articleOf(p))}</span><span class="s-price">${fmtPrice(p.price)}</span></a>`).join('')
      + `<a class="s-all" href="${searchUrl(q)}">Все результаты: ${fmtNum(res.length)}</a>`;
    box.hidden = false; idx = -1;
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(render, 150); });
  input.addEventListener('focus', () => { if (input.value.trim().length >= 2) render(); });
  input.addEventListener('keydown', (e) => {
    const items = $$('.s-item', box);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (box.hidden || !items.length) return; e.preventDefault();
      idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((a, i) => a.classList.toggle('is-active', i === idx));
    } else if (e.key === 'Enter' && idx >= 0 && items[idx]) { e.preventDefault(); location.href = items[idx].href; }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.search')) close(); });
  $('#searchForm').addEventListener('submit', (e) => { if (!input.value.trim()) e.preventDefault(); });
}

/* ---- добавление в корзину (карточки в списках и страница товара) ---- */
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-static]')) return;   // внутри смонтированного приложения клики обрабатывает оно
  const qb = e.target.closest('.qty button');
  if (qb) {
    const inp = $('input', qb.parentElement);
    inp.value = Math.max(1, (parseInt(inp.value, 10) || 1) + Number(qb.dataset.d)); inp.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const add = e.target.closest('[data-add]');
  if (!add) return;
  e.preventDefault();
  e.stopPropagation();
  const scope = add.closest('[data-qty-scope]') || add.parentElement;
  const inp = $('.qty input', scope);
  const q = Math.max(1, Math.min(9999, parseInt(inp?.value, 10) || 1));
  cart.add(add.dataset.id, q, Number(add.dataset.price));
  const isCard = !!add.closest('.pcard');
  const label = add.innerHTML;
  add.classList.add('is-added');
  add.innerHTML = isCard ? `${icon('check')} В корзине (${cart.qty(add.dataset.id)})` : 'Добавлено';
  toast(`Добавлено в корзину: ${q} ${esc(add.dataset.unit || 'шт')}. <a href="${P.cart}">Перейти</a>`);
  setTimeout(() => {
    add.classList.remove('is-added');
    if (isCard) {
      const n = cart.qty(add.dataset.id);
      add.innerHTML = `${icon('cart')} ${n ? `В корзине (${n})` : 'В корзину'}`;
    } else {
      add.innerHTML = label;
    }
  }, 1500);
});
const priceTotal = $('#qtyIn');
if (priceTotal) {
  const out = $('#total'), unit = Number(priceTotal.dataset.price);
  const buy = $('#buyNow');
  const upd = () => {
    const q = Math.max(1, Math.min(9999, parseInt(priceTotal.value, 10) || 1));
    if (out) out.textContent = q > 1 ? `Итого: ${fmtPrice(Math.round(unit * q * 100) / 100)}` : '';
    if (buy) {
      try {
        const u = new URL(buy.getAttribute('href'), location.origin);
        u.searchParams.set('qty', String(q));
        buy.setAttribute('href', u.pathname + u.search);
      } catch {}
    }
  };
  priceTotal.addEventListener('input', upd);
  priceTotal.addEventListener('change', () => { priceTotal.value = Math.max(1, parseInt(priceTotal.value, 10) || 1); upd(); });
  upd();
}

/* ---- приложение каталога (фильтры/сортировка/поиск): подключается по требованию ---- */
let mounted = false;
async function mountApp(module) {
  if (mounted) return; mounted = true;
  $('#main').setAttribute('aria-busy', 'true');
  try { await import(module); } finally { $('#main').removeAttribute('aria-busy'); }
}
const hasFilterQuery = [...new URLSearchParams(location.search).keys()].some((k) => FILTER_KEYS.includes(k));
if (PAGE.type === 'section') {
  $$('[data-mount]').forEach((b) => b.addEventListener('click', () => mountApp('./pages/catalog.js')));
  if (hasFilterQuery) mountApp('./pages/catalog.js');
} else if (PAGE.type === 'search') mountApp('./pages/catalog.js');
else if (PAGE.type === 'cart') mountApp('./pages/cart.js');
else if (PAGE.type === 'order') mountApp('./pages/order.js');


/* ---- lightbox главного фото ---- */
$$('[data-gallery]').forEach(initLightbox);

/* ---- галерея товара: стрелки, клавиатура, свайп; без JS работают radio+label ---- */
$$('[data-gallery]').forEach((gal) => {
  const radios = $$('.gallery-radio', gal);
  if (radios.length < 2) return;
  const thumbs = $$('.gallery-thumb', gal);
  const current = () => radios.findIndex((r) => r.checked);
  const sync = () => {
    const i = current();
    thumbs.forEach((t, k) => t.classList.toggle('is-active', k === i));
  };
  const goto = (i) => {
    const n = radios.length;
    i = ((i % n) + n) % n;
    radios[i].checked = true;
    sync();
  };
  radios.forEach((r) => r.addEventListener('change', sync));
  const prev = gal.querySelector('[data-gallery-prev]');
  const next = gal.querySelector('[data-gallery-next]');
  if (prev) prev.addEventListener('click', () => goto(current() - 1));
  if (next) next.addEventListener('click', () => goto(current() + 1));
  const frame = gal.querySelector('.gallery-frame');
  if (frame) {
    frame.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goto(current() - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goto(current() + 1); }
      else if (e.key === 'Home') { e.preventDefault(); goto(0); }
      else if (e.key === 'End') { e.preventDefault(); goto(radios.length - 1); }
    });
    let x0 = null, y0 = null;
    frame.addEventListener('touchstart', (e) => {
      const t = e.changedTouches[0]; x0 = t.clientX; y0 = t.clientY;
    }, { passive: true });
    frame.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) goto(current() + (dx < 0 ? 1 : -1));
      x0 = y0 = null;
    });
  }
  sync();
});

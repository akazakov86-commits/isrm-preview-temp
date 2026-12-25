import { CONFIG } from './config.js';
import { $, $$, esc, icon, loadData, cart, fmtPrice, fmtNum, searchProducts, productUrl, sectionUrl, plural, articleOf, fmtProductPrice, artCopyHtml } from './lib.js';

export async function initLayout({ active = '' } = {}) {
  const hdr = document.getElementById('app-header');
  const ftr = document.getElementById('app-footer');
  hdr.outerHTML = `
  <header class="site-header" id="siteHeader">
    <div class="container header-main">
      <a class="logo" href="index.html" aria-label="${esc(CONFIG.siteName)} — на главную">
        <img class="logo-img" src="${esc(CONFIG.logoSrc || 'img/rv-strict-1.svg')}" alt="${esc(CONFIG.logoAlt || 'RV')}" height="44" />
        <span class="logo-text">${esc(CONFIG.siteName)}<small>${esc(CONFIG.siteTagline)}</small></span>
      </a>
      <button class="btn btn-accent catalog-btn" id="catalogBtn" aria-expanded="false" aria-controls="catalogMenu">${icon('menu')}<span class="lbl">Каталог</span></button>
      <div class="search" role="search">
        <form class="search-box" action="catalog.html" method="get" autocomplete="off" id="searchForm">
          <input class="input" type="search" name="q" id="searchInput" placeholder="Поиск по названию или артикулу" aria-label="Поиск по названию или артикулу" />
          <button class="btn btn-accent" type="submit" aria-label="Найти">${icon('search')}</button>
        </form>
        <div class="suggest" id="suggest" hidden></div>
      </div>
      <a class="header-delivery" href="dostavka.html">Доставка</a>
      <a class="header-phone" href="${esc(CONFIG.phoneHref || 'tel:+79090117410')}" aria-label="Позвонить ${esc(CONFIG.phone || '+7 909 011 74 10')}">${esc(CONFIG.phone || '+7 909 011 74 10')}</a>
      <a class="cart-link" href="cart.html" id="cartLink" aria-label="Корзина">
        ${icon('cart')}<span class="cart-badge" id="cartBadge" data-n="0">0</span><span class="cart-sum" id="cartSum">Корзина</span>
      </a>
    </div>
    <div class="catalog-menu" id="catalogMenu" hidden><div class="container"><div class="catalog-menu-grid" id="catalogMenuGrid"></div></div></div>
  </header>`;
  ftr.outerHTML = `
  <footer class="site-footer">
    <div class="container">
      <div class="footer-row">
        <div class="footer-brand-wrap"><a class="footer-brand" href="index.html" aria-label="${esc(CONFIG.siteName)} — на главную"><img class="footer-logo-img" src="${esc(CONFIG.footerLogoSrc || CONFIG.logoSrc)}" alt="${esc(CONFIG.logoAlt || 'RV')}" height="36" /></a><div><strong>${esc(CONFIG.siteName)}</strong><br/>Информационный каталог. Оплата на сайте не производится — оформляется заявка.</div></div>
        <nav aria-label="Нижнее меню"><a href="index.html">Каталог</a><a href="dostavka.html">Доставка</a><a href="cart.html">Корзина</a><a class="footer-phone" href="${esc(CONFIG.phoneHref || 'tel:+79090117410')}">${esc(CONFIG.phone || '+7 909 011 74 10')}</a></nav>
      </div>
      <div class="footer-legal">
        <div class="footer-owner"><div class="footer-owner-title">Владелец сайта</div><ul><li><span class="legal-placeholder">[наименование]</span></li><li><span class="legal-placeholder">[адрес]</span></li><li><span class="legal-placeholder">[e-mail]</span></li><li><a href="${esc(CONFIG.phoneHref || 'tel:+79090117410')}">${esc(CONFIG.phone || '+7 909 011 74 10')}</a></li></ul></div>
        <nav class="footer-legal-nav" aria-label="Правовая информация"><a href="${CONFIG.legalPages.privacy}">Политика обработки персональных данных</a><a href="${CONFIG.legalPages.soglasie}">Согласие на обработку персональных данных</a><a href="#cookie-settings" data-cookie-settings>Настройки cookie</a></nav>
        <div class="theme-switch" role="group" aria-label="Тема оформления"><span class="theme-switch-label">Тема:</span><button type="button" class="theme-opt" data-theme-set="light" aria-pressed="true"><span aria-hidden="true">☀️</span> Светлая</button><button type="button" class="theme-opt" data-theme-set="dark" aria-pressed="false"><span aria-hidden="true">🌙</span> Тёмная</button></div>
      </div>
      <p class="footer-note" id="footerNote"></p>
    </div>
  </footer>
  <a class="mobile-cart" id="mobileCart" href="cart.html" hidden>
    <span>${icon('cart')} <span id="mcCount"></span></span><span id="mcSum"></span>
  </a>`;
  $$('[data-stub]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));

  let data;
  try { data = await loadData(); } catch (e) {
    $('#main').innerHTML = `<div class="container"><div class="alert alert-danger" style="margin-top:24px"><strong>Не удалось загрузить каталог</strong>${esc(e.message)}. Откройте сайт через веб-сервер (например, <code>python3 -m http.server</code>), а не как файл.</div></div>`;
    throw e;
  }
  const d = data.meta.priceDate ? data.meta.priceDate.split('-').reverse().join('.') : '';
  $('#footerNote').textContent = `Цены — базовая РРЦ по прайс-листу от ${d}, носят информационный характер; наличие и итоговая стоимость подтверждаются менеджером.`;

  /* меню каталога */
  $('#catalogMenuGrid').innerHTML = data.sections.map((s) => `
    <div class="cm-col"><h3><a href="${sectionUrl(s)}">${esc(s.name)}</a></h3>
    <ul>${s.children.map((c) => `<li><a href="${sectionUrl(c)}"><span>${esc(c.name)}</span><span>${c.count}</span></a>${c.children?.length ? `<ul class="cm-sub">${c.children.map((g) => `<li><a href="${sectionUrl(g)}"><span>${esc(g.name)}</span><span>${g.count}</span></a></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul></div>`).join('');
  const menu = $('#catalogMenu'), btn = $('#catalogBtn');
  const toggleMenu = (open) => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); toggleMenu(menu.hidden); });
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) toggleMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { toggleMenu(false); closeSuggest(); } });

  /* бейдж корзины + мобильная плавающая кнопка */
  const noMobileBar = /(cart|order)\.html$/.test(location.pathname);
  const upd = () => {
    const t = cart.totals(data);
    $('#cartBadge').textContent = t.lines; $('#cartBadge').dataset.n = t.lines;
    $('#cartSum').textContent = t.lines ? fmtPrice(t.sum) : 'Корзина';
    const mc = $('#mobileCart');
    const show = t.lines > 0 && !noMobileBar;
    mc.hidden = !show; document.body.classList.toggle('has-mobile-cart', show);
    $('#mcCount').textContent = `Корзина · ${t.lines} ${plural(t.lines, 'позиция', 'позиции', 'позиций')}`;
    $('#mcSum').textContent = fmtPrice(t.sum);
  };
  upd(); window.addEventListener('cart:change', upd);

  /* поиск с подсказками */
  const input = $('#searchInput'), box = $('#suggest');
  const q0 = new URLSearchParams(location.search).get('q'); if (q0) input.value = q0;
  let idx = -1, timer;
  function closeSuggest() { box.hidden = true; idx = -1; }
  function renderSuggest() {
    const q = input.value.trim();
    if (q.length < 2) return closeSuggest();
    const res = searchProducts(data, q);
    if (!res.length) { box.innerHTML = '<div class="s-empty">Ничего не найдено</div>'; box.hidden = false; return; }
    box.innerHTML = res.slice(0, 6).map((p) => `<a class="s-item" href="${productUrl(p)}"><span class="s-name">${esc(p.name)}</span><span class="s-art">${artCopyHtml(articleOf(p))}</span><span class="s-price">${fmtProductPrice(p)}</span></a>`).join('')
      + `<a class="s-all" href="catalog.html?q=${encodeURIComponent(q)}">Все результаты: ${fmtNum(res.length)}</a>`;
    box.hidden = false; idx = -1;
  }
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(renderSuggest, 120); });
  input.addEventListener('focus', () => { if (input.value.trim().length >= 2) renderSuggest(); });
  input.addEventListener('keydown', (e) => {
    const items = $$('.s-item', box);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (box.hidden || !items.length) return; e.preventDefault();
      idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((a, i) => a.classList.toggle('is-active', i === idx));
    } else if (e.key === 'Enter' && idx >= 0 && items[idx]) { e.preventDefault(); location.href = items[idx].href; }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.search')) closeSuggest(); });
  $('#searchForm').addEventListener('submit', (e) => { if (!input.value.trim()) e.preventDefault(); });
  return data;
}

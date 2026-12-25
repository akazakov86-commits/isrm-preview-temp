import { initLayout } from '../layout.js';
import { $, esc, fmtPrice, getQuery, cart, toast, articleOf, breadcrumbs, sectionUrl, productUrl, icon, availBadge, placeholderImg , productImages, productThumb, initLightbox, cardStepper, productImagesFull, initGalleryRail, fmtProductPrice, isRubPriced, skuCopyHtml, artCopyHtml, initSkuCopy, initProductTabs } from '../lib.js';

const data = await initLayout();
const id = getQuery().get('id');
const p = data.byId.get(id);
const main = $('#main');

if (!p) {
  document.title = 'Товар не найден';
  main.innerHTML = `<div class="container"><div class="empty" style="margin-top:32px">${icon('empty')}<h2>Товар не найден</h2><p>Возможно, он удалён из прайс-листа или ссылка устарела.</p><a class="btn btn-accent" href="catalog.html">Перейти в каталог</a></div></div>`;
} else {
  document.title = p.name + ' — ' + 'Каталог';
  const node = data.nodes.get(p.section);
  const crumbs = [{ label: 'Главная', href: 'index.html' }, ...node.path.map((n) => ({ label: n.name, href: sectionUrl(n) })), { label: p.name }];
  const unitLbl = p.unit === 'м' ? 'за метр' : 'за штуку';

  // характеристики: данные прайса + извлечённые параметры + заглушки
  const rows = [];
  rows.push(['Бренд', esc(p.brand)]);
  if (p.series) rows.push(['Серия', esc(p.series)]);
  rows.push(['Артикул', esc(articleOf(p)) + (p.article ? '' : ' <span class="muted">(код НС)</span>')]);
  rows.push(['Раздел', esc(node.path.map((n) => n.name).join(' → '))]);
  for (const [k, def] of Object.entries(data.paramDefs)) {
    if (k === 'kind') continue;
    const v = p.params[k]; if (v == null) continue;
    rows.push([def.label, esc(v) + (def.unit ? ' ' + esc(def.unit) : '')]);
  }
  // характеристики, записанные в params под своим названием (MY HEAT)
  for (const [k, v] of Object.entries(p.params || {})) {
    if (k in data.paramDefs || k === 'Бренд' || k === 'Артикул' || v == null || v === '') continue;
    if (rows.some((r) => String(r[0]).toLowerCase() === String(k).toLowerCase())) continue;
    rows.push([k, esc(v)]);
  }
  rows.push(['Единица измерения', esc(p.unit)]);
  rows.push(['Наличие', p.avail === 'stock' ? 'В наличии на складе' : 'Под заказ']);
  const ph = [['Страна производства'], ['Масса, кг'], ['Гарантия'], ['Габаритные размеры']];

  const similar = data.products.filter((x) => x.section === p.section && x.id !== p.id);
  similar.sort((a, b) => Math.abs(a.price - p.price) - Math.abs(b.price - p.price));

  const pImgs = productImages(data, p);
  const pFull = productImagesFull(data, p);
  const galleryHtml = (() => {
    if (!pImgs.length) return '<div class="gallery" aria-label="Фото товара (заглушка)">' + icon('pipe') + '<span>Фото будет добавлено</span></div>';
    const gid = 'g-' + esc(p.id);
    const slides = pImgs.map((src, i) => '<input class="gallery-radio sr-only" type="radio" name="' + gid + '" id="' + gid + '-' + i + '"' + (i === 0 ? ' checked' : '') + '><div class="gallery-slide" data-slide="' + i + '"><img src="' + esc(src) + '" data-full="' + esc(pFull[i] || src) + '" alt="' + esc(p.name) + (pImgs.length > 1 ? ' — фото ' + (i + 1) : '') + '" decoding="async" /></div>').join('');
    const multi = pImgs.length > 1;
    const rail = multi ? '<div class="gallery-rail"><button type="button" class="gallery-arrow gallery-arrow-up is-muted" data-gallery-up aria-label="Предыдущее фото" disabled><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '';
    const thumbs = multi ? '<div class="gallery-thumbs" role="list">' + pImgs.map((src, i) => '<div role="listitem"><label class="gallery-thumb' + (i === 0 ? ' is-active' : '') + '" for="' + gid + '-' + i + '" data-thumb="' + i + '"><img src="' + esc(src) + '" alt="" loading="lazy" decoding="async" /></label></div>').join('') + '</div><button type="button" class="gallery-arrow gallery-arrow-down" data-gallery-down aria-label="Следующее фото"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>' : '';
    return '<div class="gallery-wrap has-img' + (multi ? ' is-multi' : ' is-single') + '" data-gallery data-count="' + pImgs.length + '">' + rail + thumbs + '<div class="gallery-frame" tabindex="0" role="region" aria-roledescription="галерея" aria-label="Фотографии товара">' + slides + '</div></div>';
  })();

  main.innerHTML = `<div class="container">
    ${breadcrumbs(crumbs)}
    <div class="product-layout">
      ${galleryHtml}
      <div class="pinfo-card">
        <h1>${esc(p.name)}</h1>
        <div class="meta-line"><span class="sku-wrap">Артикул: ${skuCopyHtml(articleOf(p))}</span><span>Бренд: <a href="catalog.html?brand=${encodeURIComponent(p.brand)}">${esc(p.brand)}</a></span>${availBadge(p)}</div>
        <div class="buy-box">
          <div class="buy-top">
            <div class="buy-price">${fmtProductPrice(p)}${(Number(p.price) || 0) ? ` <small>${unitLbl}</small>` : ''}</div>
            <div class="buy-stepper">
              <div class="qty" id="qty"><button type="button" data-d="-1" aria-label="Уменьшить">−</button><input id="qtyIn" type="number" min="0" max="9999" value="0" inputmode="numeric" aria-label="Количество в корзине"/><button type="button" data-d="1" aria-label="Увеличить">+</button></div>
              <span class="muted">${esc(p.unit)}.</span>
            </div>
          </div>
          <div class="buy-row">
            <button class="btn btn-accent btn-lg" id="addBtn" type="button">${icon('cart')} В корзину</button>
          </div>
          <div class="buy-total" id="total"></div>
          <div class="buy-note" id="inCart"></div>
          <div class="buy-note">Онлайн-оплаты нет: добавьте товары в корзину и отправьте заявку — менеджер свяжется с вами и подтвердит наличие.</div>
        </div>
      </div>
    </div>
    <div class="product-tabs" data-tabs style="margin-top:0">
      <div class="product-tablist" role="tablist" aria-label="Информация о товаре">
        <button type="button" class="product-tab" role="tab" id="tab-desc" aria-controls="panel-desc" aria-selected="true" data-tab="desc">Описание</button>
        <button type="button" class="product-tab" role="tab" id="tab-specs" aria-controls="panel-specs" aria-selected="false" tabindex="-1" data-tab="specs">Характеристики</button>
        <button type="button" class="product-tab" role="tab" id="tab-docs" aria-controls="panel-docs" aria-selected="false" tabindex="-1" data-tab="docs">Документы</button>
      </div>
      <div class="product-tabpanels">
      <section class="block description product-desc product-tabpanel" role="tabpanel" id="panel-desc" aria-labelledby="tab-desc" data-panel="desc" tabindex="0">${p.description ? `<p>${esc(p.description)}</p>` : '<p class="desc-empty">Описание товара будет добавлено.</p>'}</section>
      <section class="block product-tabpanel" role="tabpanel" id="panel-specs" aria-labelledby="tab-specs" data-panel="specs" tabindex="0" hidden>
        <table class="spec-table"><tbody>
          ${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')}
          ${ph.map(([k]) => `<tr class="ph"><th>${k}</th><td>— <small>уточняйте у менеджера</small></td></tr>`).join('')}
        </tbody></table>
      </section>
      <section class="block product-tabpanel" role="tabpanel" id="panel-docs" aria-labelledby="tab-docs" data-panel="docs" tabindex="0" hidden>
        ${Array.isArray(p.docs) && p.docs.length ? `<div class="docs">${p.docs.map((d) => d.url ? `<a class="doc" href="${esc(d.url)}" target="_blank" rel="noopener">${icon('pdf')}<div><b>${esc(d.name)}</b><small>Открыть документ</small></div></a>` : `<div class="doc">${icon('pdf')}<div><b>${esc(d.name)}</b><small>без ссылки в фиде BAXI</small></div></div>`).join('')}</div>` : `<div class="docs">
          <div class="doc">${icon('pdf')}<div><b>Паспорт изделия (PDF)</b><small>Документ будет добавлен</small></div></div>
          <div class="doc">${icon('pdf')}<div><b>Инструкция по монтажу (PDF)</b><small>Документ будет добавлен</small></div></div>
          <div class="doc">${icon('pdf')}<div><b>Сертификат соответствия (PDF)</b><small>Документ будет добавлен</small></div></div>
        </div>`}
      </section>
      </div>
    </div>
    ${similar.length ? `<section class="block"><h2>Другие товары раздела «${esc(node.name)}»</h2><div class="related">
      ${similar.slice(0, 6).map((x) => { const inC = cart.qty(x.id); return `<article class="pcard" data-id="${esc(x.id)}"><a class="pimg" href="${productUrl(x)}" tabindex="-1" aria-hidden="true">${productThumb(data, x)}</a><div class="pbody"><div class="pbrand">${esc(x.brand)}</div><div class="part part-related">${artCopyHtml(articleOf(x))}</div><a class="pname" href="${productUrl(x)}">${esc(x.name)}</a><div class="pbuy${inC ? ' in-cart' : ''}"><div class="pprice">${fmtProductPrice(x)}${(Number(x.price) || 0) ? ` <small>/ ${esc(x.unit)}</small>` : ''}</div><button class="btn btn-accent btn-sm" type="button" data-add data-id="${esc(x.id)}">${icon('cart')} ${inC ? `В корзине (${inC})` : 'В корзину'}</button>${cardStepper(x.id, inC)}</div></div></article>`; }).join('')}
    </div></section>` : ''}
  </div>`;

  initSkuCopy(main);
  initProductTabs(main);
  const gal = document.querySelector('[data-gallery]');
  if (gal) {
    initGalleryRail(gal);
    initLightbox(gal);
  }
  const inp = $('#qtyIn');
  const MAXQ = 9999;
  const parseQ = () => Math.max(0, Math.min(MAXQ, parseInt(inp.value, 10) || 0));
  // счётчик = текущее количество этого товара в корзине; любое изменение сразу пишется в корзину
  const setCartQty = (n) => {
    n = Math.max(0, Math.min(MAXQ, Math.round(Number(n)) || 0));
    if (n <= 0) cart.remove(p.id);
    else cart.set(p.id, n);
  };
  const refresh = () => {
    const inC = cart.qty(p.id);
    if (document.activeElement !== inp || inp.value !== '') inp.value = String(inC);
    $('#total').textContent = inC > 1 && (Number(p.price) || 0) ? `Итого: ${p.currency && p.currency !== 'RUB' ? fmtProductPrice({ ...p, price: Math.round(p.price * inC * 100) / 100 }) : fmtPrice(Math.round(p.price * inC * 100) / 100)}` : '';
    $('#inCart').innerHTML = inC ? `В корзине: ${inC} ${esc(p.unit)}. · <a href="cart.html">перейти в корзину</a>` : '';
    main.querySelectorAll('.related [data-add]').forEach((btn) => {
      if (btn.classList.contains('is-added')) return;
      const n = cart.qty(btn.dataset.id);
      btn.innerHTML = `${icon('cart')} ${n ? `В корзине (${n})` : 'В корзину'}`;
    });
  };
  const relEl = $('.related');
  if (relEl) {
    relEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-add]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const x = data.byId.get(btn.dataset.id);
      if (!x) return;
      cart.add(x.id, 1);
      toast(`Добавлено в корзину: 1 ${esc(x.unit)}. <a href="cart.html">Перейти</a>`);
      btn.classList.add('is-added');
      btn.innerHTML = `${icon('check')} В корзине (${cart.qty(x.id)})`;
      setTimeout(() => {
        btn.classList.remove('is-added');
        const n = cart.qty(x.id);
        btn.innerHTML = `${icon('cart')} ${n ? `В корзине (${n})` : 'В корзину'}`;
      }, 1200);
    });
  }
  $('#qty').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    setCartQty(cart.qty(p.id) + Number(b.dataset.d));
  });
  inp.addEventListener('input', () => {
    if (inp.value.trim() === '') return;
    setCartQty(parseQ());
  });
  inp.addEventListener('change', () => { setCartQty(parseQ()); inp.value = String(cart.qty(p.id)); });
  inp.addEventListener('blur', () => { inp.value = String(cart.qty(p.id)); });
  $('#addBtn').addEventListener('click', () => {
    cart.add(p.id, 1);
    toast(`Добавлено в корзину: 1 ${esc(p.unit)}. <a href="cart.html">Перейти</a>`);
    const b = $('#addBtn'); b.classList.add('is-added'); b.innerHTML = icon('check') + ' В корзине';
    setTimeout(() => { b.classList.remove('is-added'); b.innerHTML = icon('cart') + ' В корзину'; }, 1600);
  });
  window.addEventListener('cart:change', refresh);
  refresh();
}

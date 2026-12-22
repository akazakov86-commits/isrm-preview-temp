import { initLayout } from '../layout.js';
import { $, esc, fmtPrice, getQuery, cart, toast, articleOf, breadcrumbs, sectionUrl, productUrl, icon, availBadge, placeholderImg , productImages, productThumb, initLightbox, cardStepper, productImagesFull } from '../lib.js';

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
    const nav = pImgs.length > 1 ? '<button type="button" class="gallery-nav prev" data-gallery-prev aria-label="Предыдущее фото">' + icon('chev-l') + '</button><button type="button" class="gallery-nav next" data-gallery-next aria-label="Следующее фото">' + icon('chev-r') + '</button>' : '';
    const thumbs = pImgs.length > 1 ? '<div class="gallery-thumbs" role="list">' + pImgs.map((src, i) => '<div role="listitem"><label class="gallery-thumb' + (i === 0 ? ' is-active' : '') + '" for="' + gid + '-' + i + '" data-thumb="' + i + '"><img src="' + esc(src) + '" alt="" loading="lazy" decoding="async" /></label></div>').join('') + '</div>' : '';
    return '<div class="gallery-wrap has-img" data-gallery data-count="' + pImgs.length + '"><div class="gallery-frame" tabindex="0" role="region" aria-roledescription="галерея" aria-label="Фотографии товара">' + slides + nav + '</div>' + thumbs + '</div>';
  })();

  main.innerHTML = `<div class="container">
    ${breadcrumbs(crumbs)}
    <div class="product-layout">
      ${galleryHtml}
      <div class="pinfo-card">
        <h1>${esc(p.name)}</h1>
        <div class="meta-line"><span>Артикул: <b>${esc(articleOf(p))}</b></span><span>Бренд: <a href="catalog.html?brand=${encodeURIComponent(p.brand)}">${esc(p.brand)}</a></span>${availBadge(p)}</div>
        <div class="buy-box">
          <div class="buy-price">${fmtPrice(p.price)} <small>${unitLbl}</small></div>
          <div class="buy-row">
            <div class="qty" id="qty"><button type="button" data-d="-1" aria-label="Уменьшить">−</button><input id="qtyIn" type="number" min="1" max="9999" value="1" inputmode="numeric" aria-label="Количество"/><button type="button" data-d="1" aria-label="Увеличить">+</button></div>
            <span class="muted">${esc(p.unit)}.</span>
            <button class="btn btn-accent btn-lg" id="addBtn" type="button">${icon('cart')} В корзину</button>
            <a class="btn btn-lg" id="buyNow" href="order.html?scenario=single&id=${encodeURIComponent(p.id)}&qty=1">Заказать</a>
          </div>
          <div class="buy-total" id="total"></div>
          <div class="buy-note" id="inCart"></div>
          <div class="buy-note">Онлайн-оплаты нет: добавьте товары в корзину и отправьте заявку — менеджер свяжется с вами и подтвердит наличие.</div>
        </div>
      </div>
    </div>
    <div class="product-layout lower" style="margin-top:0">
      <section class="block"><h2>Характеристики</h2>
        <table class="spec-table"><tbody>
          ${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${v}</td></tr>`).join('')}
          ${ph.map(([k]) => `<tr class="ph"><th>${k}</th><td>— <small>уточняйте у менеджера</small></td></tr>`).join('')}
        </tbody></table>
      </section>
      <section class="block"><h2>Документы</h2>
        <div class="docs">
          <div class="doc">${icon('pdf')}<div><b>Паспорт изделия (PDF)</b><small>Документ будет добавлен</small></div></div>
          <div class="doc">${icon('pdf')}<div><b>Инструкция по монтажу (PDF)</b><small>Документ будет добавлен</small></div></div>
          <div class="doc">${icon('pdf')}<div><b>Сертификат соответствия (PDF)</b><small>Документ будет добавлен</small></div></div>
        </div>
      </section>
    </div>
    ${similar.length ? `<section class="block"><h2>Другие товары раздела «${esc(node.name)}»</h2><div class="related">
      ${similar.slice(0, 6).map((x) => { const inC = cart.qty(x.id); return `<article class="pcard" data-id="${esc(x.id)}"><a class="pimg" href="${productUrl(x)}" tabindex="-1" aria-hidden="true">${productThumb(data, x)}</a><div class="pbody"><div class="pbrand">${esc(x.brand)}</div><a class="pname" href="${productUrl(x)}">${esc(x.name)}</a><div class="pbuy${inC ? ' in-cart' : ''}"><div class="pprice">${fmtPrice(x.price)} <small>/ ${esc(x.unit)}</small></div><button class="btn btn-accent btn-sm" type="button" data-add data-id="${esc(x.id)}">${icon('cart')} ${inC ? `В корзине (${inC})` : 'В корзину'}</button>${cardStepper(x.id, inC)}</div></div></article>`; }).join('')}
    </div></section>` : ''}
  </div>`;

  const gal = document.querySelector('[data-gallery]');
  if (gal) {
    const radios = [...gal.querySelectorAll('.gallery-radio')];
    const thumbs = [...gal.querySelectorAll('.gallery-thumb')];
    const syncGal = () => {
      const idx = Math.max(0, radios.findIndex((r) => r.checked));
      thumbs.forEach((t, i) => t.classList.toggle('is-active', i === idx));
    };
    const step = (d) => {
      if (radios.length < 2) return;
      const idx = Math.max(0, radios.findIndex((r) => r.checked));
      const next = (idx + d + radios.length) % radios.length;
      radios[next].checked = true;
      syncGal();
    };
    radios.forEach((r) => r.addEventListener('change', syncGal));
    gal.querySelector('[data-gallery-prev]')?.addEventListener('click', () => step(-1));
    gal.querySelector('[data-gallery-next]')?.addEventListener('click', () => step(1));
    initLightbox(gal);
  }
  const inp = $('#qtyIn');
  const getQ = () => Math.max(1, Math.min(9999, parseInt(inp.value, 10) || 1));
  const refresh = () => {
    const q = getQ();
    $('#total').textContent = q > 1 ? `Итого: ${fmtPrice(Math.round(p.price * q * 100) / 100)}` : '';
    const buy = $('#buyNow');
    if (buy) buy.href = `order.html?scenario=single&id=${encodeURIComponent(p.id)}&qty=${q}`;
    const inC = cart.qty(p.id);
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
  $('#qty').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; inp.value = Math.max(1, getQ() + Number(b.dataset.d)); refresh(); });
  inp.addEventListener('input', refresh);
  inp.addEventListener('change', () => { inp.value = getQ(); refresh(); });
  $('#addBtn').addEventListener('click', () => {
    cart.add(p.id, getQ());
    toast(`Добавлено в корзину: ${getQ()} ${esc(p.unit)}. <a href="cart.html">Перейти</a>`);
    const b = $('#addBtn'); b.classList.add('is-added'); b.innerHTML = icon('check') + ' В корзине';
    setTimeout(() => { b.classList.remove('is-added'); b.innerHTML = icon('cart') + ' В корзину'; }, 1600);
  });
  window.addEventListener('cart:change', refresh);
  refresh();
}

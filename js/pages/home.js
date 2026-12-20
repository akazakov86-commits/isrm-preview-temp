import { initLayout } from '../layout.js';
import { $, esc, fmtNum, plural, sectionUrl } from '../lib.js';

const data = await initLayout();
const total = data.products.length;
const nodesCount = [...data.nodes.values()].length;
const d = data.meta.priceDate ? data.meta.priceDate.split('-').reverse().join('.') : '';
document.title = 'Каталог инженерных систем — оглавление';

$('#main').innerHTML = `
  <section class="hero">
    <div class="container">
      <h1>Каталог инженерных систем</h1>
      <p>Отопление, водоснабжение и водоотведение: трубы и фитинги, коллекторы, арматура, насосное оборудование. Выберите товары, добавьте в корзину и отправьте заявку — менеджер подтвердит наличие и стоимость.</p>
      <div class="hero-stats">
        <div><b>${fmtNum(total)}</b><span>${plural(total, 'товар', 'товара', 'товаров')}</span></div>
        <div><b>${data.sections.length}</b><span>${plural(data.sections.length, 'раздел', 'раздела', 'разделов')}</span></div>
        <div><b>${data.brands.length}</b><span>${plural(data.brands.length, 'бренд', 'бренда', 'брендов')}</span></div>
        <div><b>${esc(d)}</b><span>дата прайс-листа</span></div>
      </div>
    </div>
  </section>
  <div class="container">
    <h2 style="margin-top:32px">Оглавление каталога</h2>
    <div class="section-grid">
      ${data.sections.map((s, i) => `
        <article class="sec-card">
          <header>
            <span class="sec-num">${String(i + 1).padStart(2, '0')}</span>
            <div><h2><a href="${sectionUrl(s)}">${esc(s.name)}</a></h2>
            <div class="sec-total">${fmtNum(s.count)} ${plural(s.count, 'товар', 'товара', 'товаров')}</div></div>
          </header>
          <ul>${s.children.map((c) => `<li><a href="${sectionUrl(c)}"><b style="font-weight:500">${esc(c.name)}</b><span>${fmtNum(c.count)}</span></a></li>`).join('')}</ul>
        </article>`).join('')}
    </div>
    <h2>Бренды</h2>
    <div class="brand-strip">
      ${data.brands.map((b) => `<a class="chip" href="catalog.html?brand=${encodeURIComponent(b)}">${esc(b)} <small>${fmtNum(data.brandCounts[b])}</small></a>`).join('')}
      <a class="chip" href="catalog.html"><b>Все товары</b> <small>${fmtNum(total)}</small></a>
    </div>
  </div>`;

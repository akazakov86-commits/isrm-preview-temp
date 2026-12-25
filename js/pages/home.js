import { initLayout } from '../layout.js';
import { $, esc, fmtNum, plural, sectionUrl, icon, loadBanners, bannerSliderHtml, initBannerSlider } from '../lib.js';

const data = await initLayout();
const banners = await loadBanners();
const total = data.products.length;
const d = data.meta.priceDate ? data.meta.priceDate.split('-').reverse().join('.') : '';
document.title = 'Каталог инженерных систем — оглавление';

// Характерные товары-представители для круглой миниатюры каждого раздела
const SECTION_IMG_PREF = {
  'truby-i-fitingi': '1262304',
  'teploizolyaciya-trubchataya': '1588961',
  'kollektory-i-kollektornye-gruppy': '1665623',
  'zaporno-reguliruyuschaya-armatura': '1392902',
  'dekorativnaya-santehnika': '1650429',
  'nasosnoe-oborudovanie': '1773496',
};

function firstPhotoOf(pid) {
  const entry = data.media?.[pid];
  if (!Array.isArray(entry) || !entry.length) return null;
  const first = entry[0];
  if (typeof first === 'string') return first;
  const v320 = first?.variants?.find((v) => v.path && v.path.endsWith('-320.webp')) || first?.variants?.[0];
  return v320?.path ? 'media/' + v320.path : null;
}

function sectionPhoto(sec) {
  const prefId = SECTION_IMG_PREF[sec.id];
  if (prefId) {
    const src = firstPhotoOf(prefId);
    if (src) return src;
  }
  const prod = data.products.find((p) => p.secIds?.includes(sec.id) && firstPhotoOf(p.id));
  return prod ? firstPhotoOf(prod.id) : null;
}

$('#main').innerHTML = `
  <div class="container home-banner-slot">${bannerSliderHtml(banners)}</div>
  <div class="container">
    <h2 class="toc-heading">Оглавление каталога</h2>
    <div class="section-grid">
      ${data.sections.map((s) => {
        const img = sectionPhoto(s);
        return `
        <article class="sec-card">
          <a class="sec-media" href="${sectionUrl(s)}" tabindex="-1" aria-hidden="true">
            ${img ? `<img src="${esc(img)}" alt="${esc(s.name)}" loading="lazy" decoding="async" />` : icon('pipe')}
          </a>
          <div class="sec-body">
            <h2><a href="${sectionUrl(s)}">${esc(s.name)}</a></h2>
            <ul class="sec-list">${s.children.map((c) => `<li><a href="${sectionUrl(c)}">${esc(c.name)}</a>${c.children?.length ? `<ul class="sec-sub">${c.children.map((g) => `<li><a href="${sectionUrl(g)}">${esc(g.name)}</a></li>`).join('')}</ul>` : ''}</li>`).join('')}</ul>
          </div>
        </article>`;
      }).join('')}
    </div>
    <h2>Бренды</h2>
    <div class="brand-strip">
      ${data.brands.map((b) => `<a class="chip" href="catalog.html?brand=${encodeURIComponent(b)}">${esc(b)} <small>${fmtNum(data.brandCounts[b])}</small></a>`).join('')}
      <a class="chip" href="catalog.html"><b>Все товары</b> <small>${fmtNum(total)}</small></a>
    </div>
  </div>`;
initBannerSlider(document);

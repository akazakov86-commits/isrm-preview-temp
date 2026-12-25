import { $, $$, esc, icon, fmtPrice, fmtNum, plural, cart, articleOf, breadcrumbs, productUrl, boot, P, fmtProductPrice, productThumb } from '../lib.js';

const data = await boot();
document.title = 'Корзина — Каталог';
const main = $('#main');


/* ---------- доставка: способ получения и адрес (сохраняются в localStorage, передаются в order.html) ---------- */
const DELIVERY_KEY = 'catalog_delivery_v1';
function readDelivery() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(DELIVERY_KEY) || '{}') || {}; } catch { d = {}; }
  return { method: d.method === 'delivery' ? 'delivery' : 'pickup', city: d.city || '', street: d.street || '', house: d.house || '' };
}
function saveDelivery(d) { try { localStorage.setItem(DELIVERY_KEY, JSON.stringify(d)); } catch {} }
const ICON_BOX = '<svg class="dlv-icon" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="8" r="5" fill="#f2b98a"/><path d="M17 15h14a3 3 0 0 1 3 3v9h-4v-5h-12v5h-4v-9a3 3 0 0 1 3-3z" fill="#1f6fd1"/><path d="M18 27h12v15h-5v-8h-2v8h-5z" fill="#2b3a55"/><rect x="13" y="21" width="22" height="15" rx="1.5" fill="#d9a066"/><path d="M13 21h22v4H13z" fill="#c48a4e"/><path d="M22.5 21h3v15h-3z" fill="#f0d2a8" opacity=".8"/><rect x="12" y="24" width="5" height="6" rx="2" fill="#f2b98a"/><rect x="31" y="24" width="5" height="6" rx="2" fill="#f2b98a"/></svg>';
const ICON_TRUCK = '<svg class="dlv-icon" viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="11" width="25" height="21" rx="2" fill="#f28c28"/><path d="M3 13a2 2 0 0 1 2-2h21v6H3z" fill="#f7a94f"/><path d="M28 17h8.5l6.5 8v7H28z" fill="#1f6fd1"/><path d="M30.5 19.5h5l4 5h-9z" fill="#bfe0fb"/><rect x="3" y="31" width="40" height="3" rx="1" fill="#2b3a55"/><circle cx="12" cy="35" r="4.5" fill="#2b3a55"/><circle cx="12" cy="35" r="2" fill="#cfd6e0"/><circle cx="35" cy="35" r="4.5" fill="#2b3a55"/><circle cx="35" cy="35" r="2" fill="#cfd6e0"/></svg>';
const CHECK = '<span class="dlv-check" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
function deliveryHtml() {
  const d = readDelivery();
  const full = !!(d.city.trim() && d.street.trim() && d.house.trim());
  const lit = (val) => val === 'pickup' ? d.method === 'pickup' : (d.method === 'delivery' && full);
  const card = (val, icon, title, sub) => `<label class="dlv-card${d.method === val ? ' is-selected' : ''}${lit(val) ? ' is-active' : ''}" data-method="${val}"><input type="radio" name="deliveryMethod" value="${val}" ${d.method === val ? 'checked' : ''}/>${icon}<span class="dlv-text"><b>${title}</b><small>${sub}</small></span>${CHECK}</label>`;
  return `<section class="delivery-block" id="deliveryBlock" aria-labelledby="deliveryTitle">
    <h2 id="deliveryTitle">Доставка</h2>
    <div class="dlv-cards" role="radiogroup" aria-label="Способ получения">
      ${card('pickup', ICON_BOX, 'Самовывоз', 'Со склада в Екатеринбурге')}
      ${card('delivery', ICON_TRUCK, 'Доставка', 'До адреса или транспортной компании')}
    </div>
    <div class="dlv-panel" id="deliveryPanel">
      <div class="dlv-pane dlv-pane-pickup" id="deliveryPanePickup" ${d.method === 'pickup' ? '' : 'hidden'}>
        <p class="dlv-pickup-text">Самовывоз со склада в Екатеринбурге. После оформления заявки менеджер подтвердит наличие и согласует удобное время получения.</p>
      </div>
      <div class="dlv-pane dlv-pane-delivery" id="deliveryForm" ${d.method === 'delivery' ? '' : 'hidden'}>
        <div class="dlv-grid">
          <div class="field"><label for="deliveryCity">Город</label><input class="input" id="deliveryCity" name="deliveryCity" autocomplete="address-level2" placeholder="Например, Екатеринбург" maxlength="100" value="${esc(d.city)}"/></div>
          <div class="field"><label for="deliveryStreet">Адрес (улица)</label><input class="input" id="deliveryStreet" name="deliveryStreet" autocomplete="address-line1" placeholder="Улица, проспект" maxlength="150" value="${esc(d.street)}"/></div>
          <div class="field"><label for="deliveryHouse">Номер дома</label><input class="input" id="deliveryHouse" name="deliveryHouse" placeholder="Дом, корпус" maxlength="30" value="${esc(d.house)}"/></div>
        </div>
        <p class="dlv-note">Доставка осуществляется до подъезда, выгрузка самостоятельная.</p>
      </div>
    </div>
  </section>`;
}
function updateDeliveryCards() {
  const d = readDelivery();
  const full = !!(d.city.trim() && d.street.trim() && d.house.trim());
  main.querySelectorAll('.dlv-card').forEach((c) => {
    const val = c.dataset.method;
    c.classList.toggle('is-selected', d.method === val);
    c.classList.toggle('is-active', val === 'pickup' ? d.method === 'pickup' : (d.method === 'delivery' && full));
  });
}
function updateDeliverySummary() {
  const el = $('#sDelivery');
  if (el) el.textContent = readDelivery().method === 'delivery' ? 'Доставка' : 'Самовывоз';
}

function render() {
  const lines = cart.lines(data);
  // убрать из корзины позиции, которых больше нет в каталоге
  const stale = Object.keys(cart.all()).filter((id) => !data.byId.has(id));
  if (stale.length) { stale.forEach((id) => cart.remove(id)); }
  const crumbs = breadcrumbs([{ label: 'Главная', href: P.home }, { label: 'Корзина' }]);
  if (!lines.length) {
    main.innerHTML = `<div class="container">${crumbs}<h1>Корзина</h1>
      <div class="empty" id="emptyCart">${icon('empty')}<h2>Корзина пуста</h2><p>Добавьте товары из каталога, чтобы отправить заявку менеджеру.</p>
      <a class="btn btn-accent btn-lg" href="${P.catalog}">Перейти в каталог</a></div></div>`;
    return;
  }
  const t = cart.totals(data);
  main.innerHTML = `<div class="container">${crumbs}
    <div class="page-head"><h1>Корзина</h1><span class="count">${t.lines} ${plural(t.lines, 'позиция', 'позиции', 'позиций')}</span></div>
    <div class="cart-layout">
      <div>
        <table class="cart-table"><thead><tr><th>№</th><th>Наименование</th><th class="c-num">Цена</th><th>Количество</th><th class="c-num">Сумма</th><th></th></tr></thead><tbody>
          ${lines.map((l, i) => `<tr data-id="${l.p.id}">
            <td class="c-n">${i + 1}</td>
            <td class="c-name"><div class="cart-name-wrap"><a class="cart-thumb" href="${productUrl(l.p)}" tabindex="-1" aria-hidden="true">${productThumb(data, l.p)}</a><div class="cart-name-text"><a href="${productUrl(l.p)}">${esc(l.p.name)}</a><div class="part muted" style="font-size:12px">${esc(l.p.brand)} · арт. ${esc(articleOf(l.p))}</div></div></div></td>
            <td class="c-num c-price">${fmtProductPrice(l.p)}${(Number(l.p.price) || 0) ? ` / ${esc(l.p.unit)}` : ''}</td>
            <td class="c-qty"><div class="qty qty-sm"><button type="button" data-d="-1" aria-label="Меньше">−</button><input type="number" min="1" max="9999" value="${l.qty}" aria-label="Количество" inputmode="numeric"/><button type="button" data-d="1" aria-label="Больше">+</button></div></td>
            <td class="c-num c-sum"><span class="row-sum">${(Number(l.p.price) || 0) ? (l.p.currency && l.p.currency !== 'RUB' ? fmtProductPrice({ ...l.p, price: l.sum }) : fmtPrice(l.sum)) : '—'}</span></td>
            <td class="c-rm"><button class="remove-btn" type="button" data-rm aria-label="Удалить из корзины" title="Удалить">${icon('trash')}</button></td>
          </tr>`).join('')}
        </tbody></table>
        ${deliveryHtml()}
        <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px"><a class="btn" href="${P.catalog}">← Продолжить выбор</a><button class="btn btn-ghost" type="button" id="clearCart">Очистить корзину</button></div>
      </div>
      <aside class="summary" aria-label="Итого">
        <h2>Ваш заказ</h2>
        <div class="row"><span>Позиций</span><span id="sLines">${t.lines}</span></div>
        <div class="row"><span>Единиц товара</span><span id="sQty">${fmtNum(t.qty)}</span></div>
        <div class="row" id="sDeliveryRow"><span>Получение</span><span id="sDelivery">${readDelivery().method === 'delivery' ? 'Доставка' : 'Самовывоз'}</span></div>
        <div class="row total"><span>Итого</span><span id="sSum">${fmtPrice(t.sum)}</span></div>
        <a class="btn btn-accent btn-lg" href="${P.order}" id="orderBtn">Заказать</a>
        <p class="note">Онлайн-оплаты нет. После отправки заявки менеджер свяжется с вами и подтвердит наличие и итоговую стоимость.</p>
      </aside>
    </div></div>`;
}

main.addEventListener('click', (e) => {
  const tr = e.target.closest('tr[data-id]');
  if (e.target.closest('#clearCart')) { if (confirm('Очистить корзину?')) { cart.clear(); render(); } return; }
  if (!tr) return;
  const id = tr.dataset.id;
  if (e.target.closest('[data-rm]')) { cart.remove(id); render(); return; }
  const b = e.target.closest('.qty button');
  if (b) { const inp = $('.qty input', tr); const q = (parseInt(inp.value, 10) || 1) + Number(b.dataset.d); cart.set(id, Math.max(1, q)); update(tr, id); }
});
main.addEventListener('change', (e) => {
  const tr = e.target.closest('tr[data-id]');
  if (tr && e.target.matches('.qty input')) { cart.set(tr.dataset.id, parseInt(e.target.value, 10) || 1); update(tr, tr.dataset.id); }
});
function update(tr, id) {
  const p = data.byId.get(id), q = cart.qty(id);
  $('.qty input', tr).value = q;
  $('.row-sum', tr).textContent = !(Number(p.price) || 0) ? '—' : (p.currency && p.currency !== 'RUB' ? fmtProductPrice({ ...p, price: Math.round(p.price * q * 100) / 100 }) : fmtPrice(Math.round(p.price * q * 100) / 100));
  const t = cart.totals(data);
  $('#sSum').textContent = fmtPrice(t.sum); $('#sQty').textContent = fmtNum(t.qty);
}

main.addEventListener('change', (e) => {
  if (e.target.matches('input[name="deliveryMethod"]')) {
    const d = readDelivery();
    d.method = e.target.value === 'delivery' ? 'delivery' : 'pickup';
    saveDelivery(d);
    updateDeliveryCards();
    const f = $('#deliveryForm');
    if (f) f.hidden = d.method !== 'delivery';
    const pk = $('#deliveryPanePickup');
    if (pk) pk.hidden = d.method === 'delivery';
    updateDeliverySummary();
  }
});
main.addEventListener('input', (e) => {
  const map = { deliveryCity: 'city', deliveryStreet: 'street', deliveryHouse: 'house' };
  const k = map[e.target.id];
  if (!k) return;
  const d = readDelivery();
  d[k] = e.target.value;
  saveDelivery(d);
  updateDeliveryCards();
});
window.addEventListener('storage', render);
render();

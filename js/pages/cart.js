import { $, $$, esc, icon, fmtPrice, fmtNum, plural, cart, articleOf, breadcrumbs, productUrl, boot, P, fmtProductPrice } from '../lib.js';

const data = await boot();
document.title = 'Корзина — Каталог';
const main = $('#main');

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
            <td class="c-name"><a href="${productUrl(l.p)}">${esc(l.p.name)}</a><div class="part muted" style="font-size:12px">${esc(l.p.brand)} · арт. ${esc(articleOf(l.p))}</div></td>
            <td class="c-num c-price">${fmtProductPrice(l.p)}${(Number(l.p.price) || 0) ? ` / ${esc(l.p.unit)}` : ''}</td>
            <td class="c-qty"><div class="qty qty-sm"><button type="button" data-d="-1" aria-label="Меньше">−</button><input type="number" min="1" max="9999" value="${l.qty}" aria-label="Количество" inputmode="numeric"/><button type="button" data-d="1" aria-label="Больше">+</button></div></td>
            <td class="c-num c-sum"><span class="row-sum">${(Number(l.p.price) || 0) ? (l.p.currency && l.p.currency !== 'RUB' ? fmtProductPrice({ ...l.p, price: l.sum }) : fmtPrice(l.sum)) : '—'}</span></td>
            <td class="c-rm"><button class="remove-btn" type="button" data-rm aria-label="Удалить из корзины" title="Удалить">${icon('trash')}</button></td>
          </tr>`).join('')}
        </tbody></table>
        <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px"><a class="btn" href="${P.catalog}">← Продолжить выбор</a><button class="btn btn-ghost" type="button" id="clearCart">Очистить корзину</button></div>
      </div>
      <aside class="summary" aria-label="Итого">
        <h2>Ваш заказ</h2>
        <div class="row"><span>Позиций</span><span id="sLines">${t.lines}</span></div>
        <div class="row"><span>Единиц товара</span><span id="sQty">${fmtNum(t.qty)}</span></div>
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
window.addEventListener('storage', render);
render();

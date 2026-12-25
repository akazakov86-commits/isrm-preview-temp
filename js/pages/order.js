import { CONFIG } from '../config.js';
import { $, $$, esc, icon, fmtPrice, fmtNum, plural, cart, articleOf, breadcrumbs, boot, P } from '../lib.js';

const data = await boot();
document.title = 'Оформление заявки — Каталог';
const main = $('#main');
const qs = new URLSearchParams(location.search);
// Сервер (site-backend OrderService): scenario ENUM 'cart'|'single', если поле не передано — 'cart'.
// «Заказать» на карточке товара: /zakaz/?scenario=single&id=…&qty=…  Из корзины: без scenario или scenario=cart.
const SCENARIO = qs.get('scenario') === 'single' ? 'single' : 'cart';
const DRAFT_KEY = 'catalog_order_draft_v1';
const LP = CONFIG.legalPages || { privacy: 'privacy.html', soglasie: 'soglasie.html' };

function crumbsHtml() {
  return SCENARIO === 'single'
    ? breadcrumbs([{ label: 'Главная', href: P.home }, { label: 'Оформление заявки' }])
    : breadcrumbs([{ label: 'Главная', href: P.home }, { label: 'Корзина', href: P.cart }, { label: 'Оформление заявки' }]);
}

function orderLines() {
  if (SCENARIO === 'single') {
    const id = qs.get('id');
    const p = data.products.find((x) => String(x.id) === String(id));
    if (!p) return [];
    const qty = Math.max(1, Math.min(9999, parseInt(qs.get('qty') || '1', 10) || 1));
    return [{ p, qty, sum: Math.round(p.price * qty * 100) / 100 }];
  }
  return cart.lines(data);
}

function emptyView() {
  const crumbs = crumbsHtml();
  if (SCENARIO === 'single') {
    main.innerHTML = `<div class="container">${crumbs}<h1>Оформление заявки</h1>
      <div class="empty">${icon('empty')}<h2>Товар не найден</h2><p>Не удалось открыть заявку на этот товар. Вернитесь в каталог и нажмите «Заказать» на карточке ещё раз.</p><a class="btn btn-accent btn-lg" href="${P.catalog}">Перейти в каталог</a></div></div>`;
    return;
  }
  main.innerHTML = `<div class="container">${crumbs}<h1>Оформление заявки</h1>
    <div class="empty">${icon('empty')}<h2>Корзина пуста</h2><p>Чтобы отправить заявку, сначала добавьте товары в корзину.</p><a class="btn btn-accent btn-lg" href="${P.catalog}">Перейти в каталог</a></div></div>`;
}

// --- Защита формы по контракту site-backend/docs/compliance-rf.md (раздел 2) ---
// CSRF-токен запрашивается при ОТКРЫТИИ формы, а не перед отправкой: сервер отклоняет отправку быстрее 3 с после выдачи токена (422 too_fast).
let csrfToken = null;
let csrfPromise = null;
let csrfEnabled = true;
let csrfIssuedAt = 0;     // время получения токена (для метки времени сервера)
let minFormSeconds = 3;   // min_form_seconds из ответа GET /api/csrf
function fetchCsrf() {
  if (CONFIG.previewMode) {
    csrfToken = 'preview-csrf';
    csrfEnabled = false;
    csrfIssuedAt = Date.now();
    minFormSeconds = 0;
    csrfPromise = Promise.resolve(csrfToken);
    return csrfPromise;
  }
  csrfPromise = (async () => {
    try {
      const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), CONFIG.orderTimeoutMs);
      const res = await fetch(CONFIG.csrfEndpoint || '/api/csrf', { method: 'GET', credentials: 'same-origin', headers: { Accept: 'application/json' }, cache: 'no-store', signal: ctrl.signal });
      clearTimeout(to);
      let body = null; try { body = await res.json(); } catch {}
      if (res.ok && body && typeof body.csrf_token === 'string' && body.csrf_token) {
        csrfToken = body.csrf_token;
        csrfEnabled = body.csrf_enabled !== false;
        csrfIssuedAt = Date.now();
        if (Number.isFinite(body.min_form_seconds)) minFormSeconds = Math.max(0, body.min_form_seconds);
        return csrfToken;
      }
      csrfToken = null;
      return null;
    } catch { csrfToken = null; return null; }
  })();
  return csrfPromise;
}
let sending = false;

/* ---------- доставка, выбранная в корзине (localStorage catalog_delivery_v1) ---------- */
function readDelivery() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem('catalog_delivery_v1') || '{}') || {}; } catch { d = {}; }
  return { method: d.method === 'delivery' ? 'delivery' : 'pickup', city: (d.city || '').trim(), street: (d.street || '').trim(), house: (d.house || '').trim() };
}
function deliveryAddress(d) {
  const parts = [];
  if (d.city) parts.push('г. ' + d.city);
  if (d.street) parts.push(d.street);
  if (d.house) parts.push('д. ' + d.house);
  return parts.join(', ');
}
function deliveryHtml() {
  if (SCENARIO === 'single') return '';
  const d = readDelivery();
  if (d.method !== 'delivery') return '<div class="order-delivery" id="orderDelivery"><b>Получение:</b> Самовывоз (со склада в Екатеринбурге)</div>';
  const addr = deliveryAddress(d);
  return `<div class="order-delivery" id="orderDelivery"><b>Получение:</b> Доставка${addr ? ' — ' + esc(addr) : ''}<div class="dlv-note">Доставка осуществляется до подъезда, выгрузка самостоятельная.</div></div>`;
}
function formView() {
  const lines = orderLines();
  if (!lines.length) return emptyView();
  const t = SCENARIO === 'single' ? { lines: 1, sum: lines[0].sum } : cart.totals(data);
  const crumbs = crumbsHtml();
  const back = SCENARIO === 'single'
    ? `<a class="btn btn-lg" href="${P.catalog}" style="margin-left:8px">В каталог</a>`
    : `<a class="btn btn-lg" href="${P.cart}" style="margin-left:8px">Назад в корзину</a>`;
  let draft = {}; try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}'); } catch {}
  main.innerHTML = `<div class="container">${crumbs}
    <div class="page-head"><h1>Оформление заявки</h1></div>
    <div class="cart-layout">
      <form class="form-card" id="orderForm" novalidate>
        <div id="formAlert"></div>
        <div class="hp-field" aria-hidden="true"><label for="f_website">Не заполняйте это поле</label><input type="text" id="f_website" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" value=""/></div>
        ${deliveryHtml()}
        <div class="form-grid">
          <div class="field"><label for="f_name">Имя <span class="req">*</span></label><input class="input" id="f_name" name="name" autocomplete="name" required maxlength="100" value="${esc(draft.name || '')}"/><div class="field-error" data-err="name"></div></div>
          <div class="field"><label for="f_phone">Телефон <span class="req">*</span></label><input class="input" id="f_phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+7 (___) ___-__-__" required maxlength="30" value="${esc(draft.phone || '')}"/><div class="field-error" data-err="phone"></div></div>
          <div class="field full"><label for="f_email">Email <span class="req">*</span></label><input class="input" id="f_email" name="email" type="email" autocomplete="email" placeholder="name@example.ru" required maxlength="120" value="${esc(draft.email || '')}"/><div class="field-error" data-err="email"></div></div>
          <div class="field full"><label for="f_comment">Комментарий</label><textarea class="input" id="f_comment" name="comment" maxlength="2000" placeholder="Адрес доставки, удобное время звонка, уточнения по товарам">${esc(draft.comment || '')}</textarea></div>
          <div class="field full consent-field"><label class="check"><input type="checkbox" id="f_consent" name="consent" value="1" required aria-describedby="consentErr"/><span>Я даю <a href="${LP.soglasie}" target="_blank" rel="noopener">согласие на обработку персональных данных</a> в соответствии с <a href="${LP.privacy}" target="_blank" rel="noopener">Политикой обработки персональных данных</a>. <span class="req">*</span></span></label><div class="field-error" id="consentErr" data-err="consent"></div></div>
          <p class="consent-links"><a href="${LP.privacy}" target="_blank" rel="noopener">Политика обработки персональных данных</a></p>
        </div>
        <button class="btn btn-accent btn-lg" type="submit" id="submitBtn" disabled aria-describedby="consentErr">Отправить заявку</button>
        ${back}
      </form>
      <aside class="summary" aria-label="Состав заявки">
        <h2>Состав заявки</h2>
        <ul class="mini-list">${lines.map((l) => `<li><span>${esc(l.p.name)}</span><span class="nowrap">${l.qty} × ${fmtPrice(l.p.price)}</span></li>`).join('')}</ul>
        <div class="row"><span>Позиций</span><span>${t.lines}</span></div>
        <div class="row total"><span>Итого</span><span>${fmtPrice(t.sum)}</span></div>
        <p class="note">Онлайн-оплаты нет. Менеджер свяжется с вами для подтверждения наличия и стоимости.</p>
      </aside>
    </div></div>`;
  $$('[data-stub]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault()));

  const form = $('#orderForm');
  fetchCsrf();   // токен запрашивается сразу при открытии формы
  const val = {
    name: (v) => (v.trim().length < 2 ? 'Укажите имя' : ''),
    phone: (v) => { const d = v.replace(/\D/g, ''); return !v.trim() ? 'Укажите телефон' : (d.length < 10 || d.length > 15 || /[^\d\s()+\-.]/.test(v)) ? 'Введите корректный номер телефона, например +7 900 123-45-67' : ''; },
    email: (v) => (!v.trim() ? 'Укажите email' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? 'Введите корректный email, например name@example.ru' : ''),
    consent: (_, el) => (el.checked ? '' : 'Необходимо согласие на обработку персональных данных'),
  };
  const field = (k) => form.elements[k];
  const check = (k) => {
    const el = field(k), msg = val[k](el.value, el);
    $(`[data-err="${k}"]`).textContent = msg;
    el.classList.toggle('is-invalid', !!msg); el.setAttribute('aria-invalid', String(!!msg));
    return !msg;
  };
  Object.keys(val).forEach((k) => { field(k).addEventListener('blur', () => check(k)); field(k).addEventListener('input', () => { if (field(k).classList.contains('is-invalid')) check(k); }); });
  // Кнопка «Отправить заявку» неактивна, пока не отмечен чекбокс согласия (чек-лист юриста).
  const syncSubmit = () => { if (!sending) $('#submitBtn').disabled = !field('consent').checked; };
  field('consent').checked = false;   // чекбокс согласия никогда не предзаполняется
  field('consent').addEventListener('change', () => { syncSubmit(); if (field('consent').checked) check('consent'); });
  syncSubmit();
  form.addEventListener('input', () => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify({ name: field('name').value, phone: field('phone').value, email: field('email').value, comment: field('comment').value })); } catch {}
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!field('consent').checked) { check('consent'); field('consent').focus(); return; }
    const ok = Object.keys(val).map(check).every(Boolean);
    if (!ok) { const bad = $('.is-invalid', form); bad?.focus(); return; }
    const btn = $('#submitBtn'); sending = true; btn.disabled = true; btn.textContent = 'Отправляем…';
    $('#formAlert').innerHTML = '';
    // ждём токен, запрошенный при открытии формы (если запрос ещё идёт)
    if (csrfPromise) { try { await csrfPromise; } catch {} }
    if (!csrfToken) await fetchCsrf();
    await waitMinFormTime();
    let payload = buildPayload(form);
    if (CONFIG.previewMode) {
      await new Promise((r) => setTimeout(r, 300));
      let seq = 1;
      try {
        seq = (parseInt(localStorage.getItem('isrm_preview_order_seq') || '0', 10) || 0) + 1;
        localStorage.setItem('isrm_preview_order_seq', String(seq));
      } catch {}
      const previewId = 'ИС-ПРЕВЬЮ-' + String(seq).padStart(4, '0');
      sending = false;
      success(payload, previewId, true);
      return;
    }
    try {
      let r = await postOrder(payload);
      // 403 csrf: сессия формы устарела — запросить новый токен и повторить один раз (compliance-rf.md, раздел 2, п. 2)
      if (r.res.status === 403 && !(r.body && r.body.ok === true)) {
        csrfToken = null;
        await fetchCsrf();
        if (csrfToken) {
          await waitMinFormTime();   // новый токен только что выдан — ждём метку времени, иначе 422 too_fast
          payload = buildPayload(form);
          r = await postOrder(payload);
        }
      }
      const { res, body } = r;
      if (res.ok && !(body && body.ok === false)) { success(payload, body?.orderId || body?.id); return; }
      sending = false; btn.textContent = 'Отправить заявку'; syncSubmit();
      if (!body || typeof body !== 'object') {
        // ответ не от API (например, 404 статического сервера — приём заявок не подключён)
        showStub(Object.assign(new Error('HTTP ' + res.status), { status: body ? res.status : undefined }), payload);
        return;
      }
      showServerError(res, body, payload);
    } catch (err) {
      sending = false; btn.textContent = 'Отправить заявку'; syncSubmit();
      showStub(err, payload);
    }
  });
}

// Сервер отклоняет отправку быстрее min_form_seconds после выдачи токена (422 too_fast) — при необходимости ждём остаток времени.
async function waitMinFormTime() {
  if (!csrfToken || !csrfIssuedAt) return;
  const left = minFormSeconds * 1000 + 300 - (Date.now() - csrfIssuedAt);
  if (left > 0) await new Promise((r) => setTimeout(r, left));
}

async function postOrder(payload) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (payload.csrf_token) headers['X-CSRF-Token'] = payload.csrf_token;
  const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), CONFIG.orderTimeoutMs);
  try {
    const res = await fetch(CONFIG.orderEndpoint, { method: 'POST', credentials: 'same-origin', headers, body: JSON.stringify(payload), signal: ctrl.signal });
    let body = null; try { body = await res.json(); } catch {}
    return { res, body };
  } finally { clearTimeout(to); }
}

function retryAfterSeconds(res, body) {
  const v = (body && body.retry_after) ?? res.headers.get('Retry-After');
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}
function waitText(sec) {
  if (!sec) return '';
  if (sec < 60) return ` Повторить можно примерно через ${sec} с.`;
  const m = Math.ceil(sec / 60);
  return ` Повторить можно примерно через ${m} ${plural(m, 'минуту', 'минуты', 'минут')}.`;
}

// Ответ сервера с ошибкой: показываем текст сервера (поле error — «текст для показа», compliance-rf.md, раздел 2, п. 3)
function showServerError(res, body, payload) {
  const code = body.code || '';
  const serverText = typeof body.error === 'string' ? body.error : '';
  const errors = body.errors && typeof body.errors === 'object' ? body.errors : {};
  let title = 'Заявка не отправлена';
  let text = serverText;
  const form = $('#orderForm');
  if (res.status === 422 && code !== 'too_fast') {
    Object.entries(errors).forEach(([k, msg]) => {
      const box = form ? form.querySelector(`[data-err="${CSS.escape(k)}"]`) : null;
      if (box) {
        box.textContent = String(msg);
        const el = form.elements[k];
        if (el && el.classList) { el.classList.add('is-invalid'); el.setAttribute('aria-invalid', 'true'); }
      }
    });
    title = 'Проверьте данные заявки';
    const list = [...new Set(Object.values(errors).map(String))];
    // /api/orders отдаёт в error код «validation»; order.php — готовый текст. Код пользователю не показываем.
    if (!text || text === 'validation' || text === code) text = list.length ? list.join('; ') : 'Сервер отклонил заявку из-за ошибок в форме.';
  } else if (res.status === 422 && code === 'too_fast') {
    title = 'Форма отправлена слишком быстро';
    if (!text) text = 'Форма отправлена слишком быстро. Попробуйте ещё раз.';
    text += waitText(retryAfterSeconds(res, body));
  } else if (res.status === 403) {
    title = 'Не удалось подтвердить отправку формы';
    if (!text) text = 'Сессия формы устарела. Обновите страницу и отправьте заявку ещё раз.';
  } else if (res.status === 429) {
    title = 'Слишком много заявок';
    if (!text) text = 'Слишком много заявок с вашего адреса. Попробуйте позже или позвоните нам.';
    text += waitText(retryAfterSeconds(res, body));
  } else if (!text) {
    text = 'Не удалось отправить, попробуйте позже.';
  }
  $('#formAlert').innerHTML = `<div class="alert alert-danger" role="alert" data-error-status="${res.status}" data-error-code="${esc(code)}"><strong>${esc(title)}</strong> ${esc(text)}<br/><span class="muted">Введённые данные и корзина сохранены.</span></div>`;
  $('#formAlert').scrollIntoView({ block: 'center', behavior: 'smooth' });
}

// Формат запроса описан в docs/order-api.md. Поля items[] соответствуют колонкам Excel: №, Раздел, Бренд, Наименование, Артикул, Количество, Цена, Сумма
function buildPayload(form) {
  const lines = orderLines();
  const total = lines.reduce((s, l) => s + l.sum, 0);
  return {
    scenario: SCENARIO,
    customer: { name: form.elements.name.value.trim(), phone: form.elements.phone.value.trim(), email: form.elements.email.value.trim(), comment: form.elements.comment.value.trim(), consent: form.elements.consent.checked === true },
    items: lines.map((l, i) => ({
      num: i + 1,
      section: l.p.sectionPath[0],
      sectionPath: l.p.sectionPath.join(' / '),
      brand: l.p.brand,
      name: l.p.name,
      article: l.p.article || '',
      nsCode: l.p.ns || '',
      unit: l.p.unit,
      qty: l.qty,
      price: l.p.price,
      sum: l.sum,
    })),
    total,
    delivery: (() => { if (SCENARIO === 'single') return { method: 'pickup' }; const d = readDelivery(); return d.method === 'delivery' ? { method: 'delivery', city: d.city, street: d.street, house: d.house, address: deliveryAddress(d), note: 'Доставка осуществляется до подъезда, выгрузка самостоятельная.' } : { method: 'pickup' }; })(),
    currency: 'RUB',
    priceListDate: data.meta.priceDate,
    createdAt: new Date().toISOString(),
    pageUrl: location.origin + location.pathname.replace(/order\.html$/, ''),
    website: form.elements.website ? form.elements.website.value : '',   // honeypot: должно быть пустым
    csrf_token: csrfToken || '',
  };
}

function showStub(err, payload) {
  const net = err.name === 'AbortError' || err.name === 'TypeError' || !err.status;
  const reason = err.name === 'AbortError' ? 'сервер не ответил за ' + CONFIG.orderTimeoutMs / 1000 + ' с' : net ? 'нет соединения с сервером' : `сервер ответил: ${esc(err.message)}`;
  $('#formAlert').innerHTML = `<div class="alert alert-warning" role="alert"><strong>Заявка не отправлена — приём заявок ещё не подключён</strong>
    Серверная часть (<code>${esc(CONFIG.orderEndpoint)}</code>) в этом прототипе отсутствует или недоступна (${reason}). Данные заявки и корзина сохранены в браузере — ничего не потеряно.
    <div class="stub-details"><details><summary>Что было бы отправлено (JSON)</summary><pre style="max-height:220px;overflow:auto;white-space:pre-wrap;font-size:11px">${esc(JSON.stringify(payload, null, 2))}</pre></details></div>
    ${CONFIG.demoSuccessButton ? '<div style="margin-top:10px"><button class="btn btn-sm" type="button" id="demoOk">Показать экран успеха (демо)</button></div>' : ''}</div>`;
  $('#demoOk')?.addEventListener('click', () => success(payload, null, true));
  $('#formAlert').scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function success(payload, orderId, demo = false) {
  const num = orderId || ('Д-' + Date.now().toString().slice(-6));
  if (payload.scenario !== 'single') cart.clear(); try { localStorage.removeItem(DRAFT_KEY); } catch {}
  main.innerHTML = `<div class="container"><div class="success" id="successScreen">
    <div class="ok">${icon('check')}</div>
    <h1>Заявка №&nbsp;${esc(num)} ${demo ? 'сформирована (демо)' : 'отправлена'}</h1>
    <p>${demo ? 'Это демонстрационный экран: сервер заявок пока не подключён, письмо менеджеру не отправлялось.' : 'Спасибо! Менеджер свяжется с вами в ближайшее время для подтверждения наличия и стоимости.'}</p>
    <p class="muted">${payload.items.length} ${plural(payload.items.length, 'позиция', 'позиции', 'позиций')} на сумму ${fmtPrice(payload.total)}.<br/>Контакт для связи: ${esc(payload.customer.name)}, ${esc(payload.customer.phone)}, ${esc(payload.customer.email)}</p>
    <div class="btns"><a class="btn btn-accent btn-lg" href="${P.catalog}">Вернуться в каталог</a><a class="btn btn-lg" href="${P.home}">На главную</a></div>
  </div></div>`;
  window.scrollTo({ top: 0 });
}

formView();

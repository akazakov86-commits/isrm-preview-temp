import { CONFIG } from './config.js';
// Требования законодательства РФ (чек-лист юриста от 17.12.2026): cookie-баннер и отложенная загрузка Яндекс.Метрики.
// Подключается на всех страницах как <script type="module">. Настройки берутся из js/config.js
// (адреса юридических страниц legalPages, номер счётчика yandexMetrikaId).
// Выбор хранится в cookie cookie_consent = accepted | necessary сроком 1 год (как указано в шаблоне юриста).
(function () {
  'use strict';
  var COOKIE = 'cookie_consent';
  var YEAR = 365 * 24 * 60 * 60;
  var cfg = window.SITE_COMPLIANCE || {};
  var PRIVACY = (CONFIG.legalPages && CONFIG.legalPages.privacy) || cfg.privacyUrl || '/privacy/';
  var METRIKA_ID = String(CONFIG.yandexMetrikaId != null ? CONFIG.yandexMetrikaId : (cfg.metrikaId || '')).trim();
  var metrikaLoaded = false;

  function getChoice() {
    var m = document.cookie.match(/(?:^|;\s*)cookie_consent=([^;]*)/);
    var v = m ? decodeURIComponent(m[1]) : '';
    if (v !== 'accepted' && v !== 'necessary') {
      try { v = localStorage.getItem(COOKIE) || ''; } catch (e) { v = ''; }   // запасной вариант, если cookie запрещены
    }
    return v === 'accepted' || v === 'necessary' ? v : '';
  }
  function setChoice(v) {
    var secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = COOKIE + '=' + v + '; Max-Age=' + YEAR + '; Path=/; SameSite=Lax' + secure;
    try { localStorage.setItem(COOKIE, v); } catch (e) {}
  }

  // Яндекс.Метрика: загружается только при выборе «Принять» и только если задан числовой номер счётчика.
  function loadMetrika() {
    if (metrikaLoaded) return;
    if (!/^\d+$/.test(METRIKA_ID)) return;          // номер не задан или заглушка — ничего не грузим, без ошибок
    metrikaLoaded = true;
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      for (var j = 0; j < e.scripts.length; j++) { if (e.scripts[j].src === r) return; }
      k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
    window.ym(Number(METRIKA_ID), 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
  }

  var banner = null, lastFocus = null;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  // На юридических страницах окно не блокирует чтение: без затемнения и без блокировки прокрутки.
  function isLegalPage() { return /(privacy|soglasie)(\.html|\/)?$|\/legal\//.test(location.pathname); }

  function buildBanner() {
    var b = document.createElement('div');
    b.className = 'cookie-modal';
    b.id = 'cookieBanner';
    var p = esc(PRIVACY);
    b.innerHTML =
      '<div class="cookie-modal-card" role="dialog" aria-modal="true" aria-labelledby="cookieModalTitle" aria-describedby="cookieModalText">' +
        '<h2 class="cookie-modal-title" id="cookieModalTitle">Использование файлов cookie</h2>' +
        '<p class="cookie-modal-text" id="cookieModalText">Мы используем необходимые cookie — для работы сайта, корзины и защиты форм. Аналитические cookie (Яндекс.Метрика) помогают нам улучшать сайт и включаются только с вашего согласия. Подробнее — в <a href="' + p + '#cookie">Политике обработки персональных данных</a>.</p>' +
        '<div class="cookie-modal-actions">' +
          '<button type="button" class="btn btn-accent" data-cookie-choice="accepted">Принять</button>' +
          '<button type="button" class="btn" data-cookie-choice="necessary">Только необходимые</button>' +
        '</div>' +
        '<a class="cookie-modal-more" href="' + p + '#cookie">Подробнее о cookie</a>' +
      '</div>';
    b.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cookie-choice]');
      if (!btn) return;
      choose(btn.getAttribute('data-cookie-choice'));
    });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab' || b.classList.contains('is-passive')) return;
      var f = [].slice.call(b.querySelectorAll('a[href], button'));
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    return b;
  }

  function setBannerSpace() {}

  function showBanner(focus) {
    if (!banner) { banner = buildBanner(); document.body.appendChild(banner); }
    var passive = isLegalPage();
    banner.classList.toggle('is-passive', passive);
    banner.hidden = false;
    if (!passive) document.documentElement.classList.add('cookie-locked');
    lastFocus = document.activeElement;
    if (focus || !passive) { var f = banner.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  }
  function hideBanner() {
    if (banner) banner.hidden = true;
    document.documentElement.classList.remove('cookie-locked');
    if (lastFocus && lastFocus.focus && lastFocus !== document.body) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    lastFocus = null;
  }

  function choose(v) {
    var prev = getChoice();
    setChoice(v);
    hideBanner();
    if (v === 'accepted') loadMetrika();
    else if (prev === 'accepted' && metrikaLoaded) location.reload();   // отзыв согласия: перезагрузка без Метрики
  }

  function init() {
    var choice = getChoice();
    if (choice === 'accepted') loadMetrika();
    if (!choice) showBanner(false);
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-cookie-settings]');
      if (!t) return;
      e.preventDefault();
      showBanner(true);
    });
    window.addEventListener('resize', setBannerSpace);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  // Переключатель темы «Светлая / Тёмная» в подвале (Алексей, 26.12.2026). Выбор хранится в localStorage gazlite_theme.
  var THEME_KEY = 'gazlite_theme';
  function currentTheme() { return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'; }
  function syncThemeButtons() {
    var t = currentTheme();
    document.querySelectorAll('[data-theme-set]').forEach(function (b) {
      var on = b.getAttribute('data-theme-set') === t;
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-active', on);
    });
  }
  function setTheme(t) {
    if (t === 'dark') document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
    try { localStorage.setItem(THEME_KEY, t === 'dark' ? 'dark' : 'light'); } catch (e) {}
    syncThemeButtons();
  }
  function initTheme() {
    syncThemeButtons();
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-theme-set]');
      if (!b) return;
      e.preventDefault();
      setTheme(b.getAttribute('data-theme-set'));
    });
    window.addEventListener('storage', function (e) {
      if (e.key !== THEME_KEY) return;
      if (e.newValue === 'dark') document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
      syncThemeButtons();
    });
    // подвал создаётся скриптом layout.js позже — обновляем состояние кнопок после отрисовки
    new MutationObserver(function () { if (document.querySelector('.theme-switch .theme-opt:not([data-synced])')) { document.querySelectorAll('.theme-switch .theme-opt').forEach(function (b) { b.setAttribute('data-synced', '1'); }); syncThemeButtons(); } }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('load', syncThemeButtons);
    setTimeout(syncThemeButtons, 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initTheme); else initTheme();

  // Плавающая кнопка «↑ Наверх» в правом нижнем углу (Алексей, 26.12.2026)
  function initToTop() {
    if (document.querySelector('.to-top')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'to-top';
    btn.setAttribute('aria-label', 'Наверх');
    btn.title = 'Наверх';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5.5 11.5 12 5l6.5 6.5"/></svg><span class="to-top-label">Наверх</span>';
    document.body.appendChild(btn);
    var ticking = false;
    function update() {
      ticking = false;
      var show = window.scrollY > 300;
      btn.classList.toggle('is-visible', show);
      btn.setAttribute('aria-hidden', String(!show));
      btn.tabIndex = show ? 0 : -1;
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    btn.addEventListener('click', function () {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
    update();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initToTop); else initToTop();
})();

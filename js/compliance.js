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

  function buildBanner() {
    var b = document.createElement('div');
    b.className = 'cookie-banner';
    b.id = 'cookieBanner';
    b.setAttribute('role', 'dialog');
    b.setAttribute('aria-modal', 'false');
    b.setAttribute('aria-labelledby', 'cookieBannerText');
    var p = esc(PRIVACY);
    b.innerHTML =
      '<div class="container cookie-banner-inner">' +
        '<p class="cookie-banner-text" id="cookieBannerText">' +
          '<span class="cookie-text-desktop">Мы используем файлы cookie: необходимые — для работы сайта и защиты форм, аналитические (Яндекс.Метрика) — чтобы понимать, как улучшить сайт. Аналитические cookie включаются только с вашего согласия. Подробнее — в <a href="' + p + '#cookie">Политике обработки персональных данных</a>.</span>' +
          '<span class="cookie-text-mobile">Сайт использует cookie. Аналитика (Яндекс.Метрика) — только с вашего согласия. <a href="' + p + '#cookie">Политика</a></span>' +
        '</p>' +
        '<div class="cookie-banner-actions">' +
          '<button type="button" class="btn" data-cookie-choice="accepted">Принять</button>' +
          '<button type="button" class="btn" data-cookie-choice="necessary">Только необходимые</button>' +
          '<a class="btn btn-ghost cookie-more-desktop" href="' + p + '#cookie">Подробнее</a>' +
        '</div>' +
      '</div>';
    b.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-cookie-choice]');
      if (!btn) return;
      choose(btn.getAttribute('data-cookie-choice'));
    });
    return b;
  }

  function setBannerSpace() {
    if (!banner) return;
    document.documentElement.style.setProperty('--cookie-banner-h', banner.offsetHeight + 'px');
  }

  function showBanner(focus) {
    if (!banner) { banner = buildBanner(); document.body.appendChild(banner); }
    banner.hidden = false;
    document.body.classList.add('has-cookie-banner');
    setBannerSpace();
    if (focus) { lastFocus = document.activeElement; var f = banner.querySelector('button'); if (f) f.focus(); }
  }
  function hideBanner() {
    if (banner) banner.hidden = true;
    document.body.classList.remove('has-cookie-banner');
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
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
})();

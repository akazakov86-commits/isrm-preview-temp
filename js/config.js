// Настройки сайта. Меняются без пересборки.
export const LOGO_PRESETS = {
  'gaz-light-v3': {
    logoSrc: 'img/gaz-light-v3.png?v=1',
    logoDarkSrc: 'img/gaz-light-v3.png?v=1',
    footerLogoSrc: 'img/gaz-light-v3.png?v=1',
    faviconSrc: 'img/gaz-light-v3-favicon.png?v=1',
    logoAlt: 'Gaz лайт',
  },
  'gaz-light-v2': {
    logoSrc: 'img/gaz-light-v2.png?v=1',
    logoDarkSrc: 'img/gaz-light-v2.png?v=1',
    footerLogoSrc: 'img/gaz-light-v2.png?v=1',
    faviconSrc: 'img/gaz-light-v2-favicon.png?v=1',
    logoAlt: 'gaz лайт',
  },
  'gaz-light': {
    logoSrc: 'img/gaz-light-flame-ru.svg?v=1',
    logoDarkSrc: 'img/gaz-light-flame-ru-dark.svg?v=1',
    footerLogoSrc: 'img/gaz-light-flame-ru-dark.svg?v=1',
    logoMonoSrc: 'img/gaz-light-flame-ru-mono.svg?v=1',
    faviconSrc: 'img/gaz-light-flame-favicon.svg?v=1',
    logoAlt: 'gaz лайт',
  },
  cutlery: {
    logoSrc: 'img/logo-cutlery.svg?v=3',
    logoDarkSrc: 'img/logo-cutlery.svg?v=3',
    faviconSrc: 'img/favicon-cutlery.svg?v=3',
    logoAlt: 'Логотип',
  },
  ra: {
    logoSrc: 'img/rv-strict-1.svg?v=2',
    logoDarkSrc: 'img/rv-strict-1-dark.svg?v=2',
    faviconSrc: 'img/rv-strict-favicon-1.svg?v=2',
    logoAlt: 'RA',
  },
  rv: {
    logoSrc: 'img/rv-strict-v1.svg?v=4',
    logoDarkSrc: 'img/rv-strict-v1-dark.svg?v=4',
    faviconSrc: 'img/rv-strict-favicon-v1.svg?v=4',
    logoAlt: 'RV',
  },
};
const ACTIVE_LOGO = 'gaz-light-v3';
const _logo = LOGO_PRESETS[ACTIVE_LOGO] || LOGO_PRESETS.cutlery;

export const CONFIG = {
  activeLogo: ACTIVE_LOGO,
  logoPresets: LOGO_PRESETS,
  siteName: 'Каталог инженерных систем',
  siteTagline: 'отопление · водоснабжение · водоотведение',
  logoLetter: 'RV',
  logoSrc: _logo.logoSrc,
  logoDarkSrc: _logo.logoDarkSrc,
  footerLogoSrc: _logo.footerLogoSrc || _logo.logoSrc,
  logoAlt: _logo.logoAlt,
  phone: '+7 909 011 74 10',
  phoneHref: 'tel:+79090117410',                       // буква в логотипе-заглушке (до получения логотипа)
  dataUrl: 'data/products.json',
  mediaManifestUrl: 'media/manifest.json',
  previewMode: true,
  // Куда отправляется заявка (POST, Content-Type: application/json). Формат — docs/order-api.md
  orderEndpoint: '/api/order.php',
  orderTimeoutMs: 15000,
  // Выдача CSRF-токена (GET, credentials same-origin) — site-backend/docs/compliance-rf.md, раздел 2. Запрашивается при открытии формы.
  csrfEndpoint: '/api/csrf',
  // Пока бэкенд не подключён: после ошибки отправки показывается заглушка;
  // эта опция добавляет кнопку «показать экран успеха (демо)» для просмотра макета.
  demoSuccessButton: true,
  // Адреса служебных страниц. Статическая сборка (scripts/build_static.py) подставляет ЧПУ-адреса.
  pages: { home: 'index.html', catalog: 'catalog.html', cart: 'cart.html', order: 'order.html', search: 'catalog.html' },
  staticSite: false,
  // Юридические страницы (требования РФ). Статическая сборка подставляет '/privacy/' и '/soglasie/'.
  legalPages: { privacy: 'privacy.html', soglasie: 'soglasie.html' },
  // Номер счётчика Яндекс.Метрики. Пусто = счётчик не подключён (ничего не загружается).
  // TODO перед запуском: вписать номер счётчика заказчика (только цифры). Метрика грузится ТОЛЬКО после нажатия «Принять» в cookie-баннере.
  yandexMetrikaId: '',
  pageSize: 24,
  currency: '₽',
  maxQty: 9999,
};

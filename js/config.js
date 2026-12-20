// Настройки сайта. Меняются без пересборки.
export const CONFIG = {
  siteName: 'Каталог инженерных систем',
  siteTagline: 'отопление · водоснабжение · водоотведение',
  logoLetter: 'RV',
  logoSrc: 'img/rv-strict-1.svg?v=2',
  logoDarkSrc: 'img/rv-strict-1-dark.svg?v=2',
  logoAlt: 'RV',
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

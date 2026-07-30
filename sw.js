importScripts('indicators.js', 'db.js');

const CACHE_NAME = 'ursi-shell-v1';
const SHELL_FILES = ['./', './index.html', './manifest.webmanifest', './indicators.js', './db.js', './icons/icon-192.png', './icons/icon-512.png'];

const URSI_LENGTH = 14;
const SIGNAL_LENGTH = 14;
const OVERBOUGHT = 70;
const OVERSOLD = 30;
const MAX_SAMPLES = 500;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // كاش-أولاً لملفات التطبيق نفسه فقط (مو لطلبات الأسعار، تلك دايمًا لايف)
  if (event.request.url.includes('gold-api.com')) return;
  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});

async function checkPriceAndNotify() {
  let price;
  try {
    const res = await fetch('https://api.gold-api.com/price/XAU');
    const data = await res.json();
    price = data.price;
  } catch (e) {
    return;
  }

  const closes = ((await ursiDbGet('closes')) || []).concat(price).slice(-MAX_SAMPLES);
  await ursiDbSet('closes', closes);

  if (closes.length < URSI_LENGTH + 2) return;

  const { ursi, signal } = ultimateRSI(closes, URSI_LENGTH, SIGNAL_LENGTH);
  const last = ursi.length - 1;
  const curU = ursi[last];
  const prevU = ursi[last - 1];
  const curS = signal[last];
  const prevS = signal[last - 1];

  await ursiDbSet('lastValues', { ursi: curU, signal: curS, price, t: Date.now() });

  const alerts = [];
  if (prevU <= OVERBOUGHT && curU > OVERBOUGHT) alerts.push(['URSI ذهب - تشبع شرائي', `URSI صعد فوق ${OVERBOUGHT} (${curU.toFixed(1)})`]);
  if (prevU >= OVERSOLD && curU < OVERSOLD) alerts.push(['URSI ذهب - تشبع بيعي', `URSI هبط تحت ${OVERSOLD} (${curU.toFixed(1)})`]);
  if (prevS <= prevU && curS > curU && curU > OVERBOUGHT) alerts.push(['تقاطع EMA فوق 70', `الإشارة قطعت URSI صعودًا (${curU.toFixed(1)})`]);
  if (prevS >= prevU && curS < curU && curU < OVERSOLD) alerts.push(['تقاطع EMA تحت 30', `الإشارة قطعت URSI هبوطًا (${curU.toFixed(1)})`]);

  for (const [title, body] of alerts) {
    await self.registration.showNotification(title, {
      body,
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      vibrate: [200, 100, 200, 100, 200],
      tag: 'ursi-alert-' + Date.now(),
      renotify: true
    });
    const clientsList = await self.clients.matchAll();
    clientsList.forEach((c) => c.postMessage({ type: 'ursi-alert', title, body }));
  }
}

// مزامنة خلفية دورية (مدعومة فقط في كروم أندرويد، والتطبيق لازم يكون مثبّت على الشاشة الرئيسية)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'ursi-check') {
    event.waitUntil(checkPriceAndNotify());
  }
});

// مزامنة عادية عند عودة الاتصال (احتياطي لو periodicsync مو مدعوم)
self.addEventListener('sync', (event) => {
  if (event.tag === 'ursi-check-once') {
    event.waitUntil(checkPriceAndNotify());
  }
});

// رسالة من الصفحة الرئيسية تطلب فحص فوري
self.addEventListener('message', (event) => {
  if (event.data?.type === 'check-now') {
    event.waitUntil ? event.waitUntil(checkPriceAndNotify()) : checkPriceAndNotify();
  }
});

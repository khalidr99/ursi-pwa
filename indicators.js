// URSI + EMA — نفس المنطق يُستخدم في الصفحة الرئيسية وداخل Service Worker

function emaCalc(values, period) {
  const k = 2 / (period + 1);
  const out = [];
  let prev;
  values.forEach((v, i) => {
    prev = i === 0 ? v : v * k + prev * (1 - k);
    out.push(prev);
  });
  return out;
}

function rmaCalc(values, period) {
  const out = [];
  let prev;
  values.forEach((v, i) => {
    if (i === 0) prev = v;
    else if (i < period) prev = (prev * i + v) / (i + 1);
    else prev = (prev * (period - 1) + v) / period;
    out.push(prev);
  });
  return out;
}

// Ultimate RSI مبني على وصف LuxAlgo العلني: يستبدل فرق السعر بمدى
// أعلى/أدنى سعر خلال الفترة عند كل صعود/هبوط جديد لإعطاء وزن أكبر للاتجاه.
function ultimateRSI(closes, length, signalLength) {
  const n = closes.length;
  const diff = new Array(n).fill(0);
  for (let i = 1; i < n; i++) {
    const start = Math.max(0, i - length + 1);
    const window = closes.slice(start, i + 1);
    const upper = Math.max(...window);
    const lower = Math.min(...window);
    const r = upper - lower;
    const d = closes[i] - closes[i - 1];
    diff[i] = d > 0 ? r : d < 0 ? -r : 0;
  }
  const absDiff = diff.map(Math.abs);
  const num = rmaCalc(diff, length);
  const den = rmaCalc(absDiff, length);
  const ursi = num.map((v, i) => (den[i] ? 50 * (v / den[i] + 1) : 50));
  const signal = emaCalc(ursi, signalLength);
  return { ursi, signal };
}

// إتاحته في سياق الصفحة (window) وسياق service worker (self) على حد سواء
this.ultimateRSI = ultimateRSI;

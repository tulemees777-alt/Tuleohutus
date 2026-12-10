/* Evakor uus avaleht (testversioon /uus/) – võrguta töö.
   Oma vahemälu nimed algavad 'evakor-uus', põhiäpi omasid ei puutu. */
const VERSIOON = 'evakor-uus-2026-12-10a';
const SUURED = 'evakor-suured';
const FAILID = [
  './', './index.html', './ulevaatus.html',
  '../manifest.json', '../icons/icon-192.png', '../icons/apple-touch-icon.png',
  '../lib/xlsx.full.min.js', '../lib/pdf.min.js', '../lib/pdf.worker.min.js',
  '../lib/qrcode.min.js', '../lib/jsQR.js', '../lib/exceljs.min.js',
  '../lib/jspdf.umd.min.js', '../lib/jspdf.plugin.autotable.min.js', '../lib/skeemid.js'
];
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIOON).then(async c => {
    await c.addAll(FAILID.map(u => new Request(u, { cache: 'reload' })));
    await Promise.all(CDN.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && c.put(u, r)).catch(() => {})));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('evakor-uus') && n !== VERSIOON).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  /* ülevaatuste andmefailid (tood/): alati võrgust, et uuendused kohe kohale jõuaks */
  if (url.origin === self.location.origin && url.pathname.includes('/uus/tood/')) return;

  /* ülevaatuse teegid CDN-ist: vahemälust, puudumisel võrgust */
  if (url.origin !== self.location.origin) {
    if (url.host !== 'cdnjs.cloudflare.com') return;
    e.respondWith(caches.match(req.url).then(v => v || fetch(req).then(r => {
      if (r.ok) { const k = r.clone(); caches.open(VERSIOON).then(c => c.put(req.url, k)); }
      return r;
    })));
    return;
  }

  /* lehed: võrgust (uuendused kohe), nõrga levi või võrguta vahemälust; iga leht oma kirjega */
  if (req.mode === 'navigate' || url.pathname.endsWith('.html')) {
    let tee = url.pathname; if (tee.endsWith('/')) tee += 'index.html';
    const vorgust = fetch(url.origin + url.pathname, { cache: 'no-cache', credentials: 'same-origin' }).then(r => {
      if (r.ok) { const k = r.clone(); caches.open(VERSIOON).then(c => c.put(tee, k)); }
      return r;
    });
    const malust = () => caches.match(tee, { ignoreSearch: true });
    e.respondWith(new Promise(resolve => {
      let valmis = false;
      const anna = r => { if (!valmis && r) { valmis = true; resolve(r); } };
      const t = setTimeout(() => malust().then(anna), 4000);
      vorgust.then(r => { clearTimeout(t); anna(r); })
        .catch(() => { clearTimeout(t); malust().then(r => anna(r || new Response('Võrguühendus puudub', { status: 503 }))); });
    }));
    return;
  }

  /* suured skeemifailid: ühine vahemälu põhiäpiga */
  if (url.pathname.endsWith('/lib/skeemid_vj.js') || url.pathname.includes('/lib/vj/') || url.pathname.endsWith('/lib/skeemid_rara.js') || url.pathname.includes('/lib/rara/') || url.pathname.includes('/lib/fotod/')) {
    e.respondWith(caches.open(SUURED).then(c => c.match(req).then(v => v || fetch(req).then(r => {
      if (r.ok) { const k = r.clone(); c.put(req, k); }
      return r;
    }))));
    return;
  }

  e.respondWith(caches.match(req, { ignoreSearch: true }).then(v => v || fetch(req).then(r => {
    if (r.ok) { const k = r.clone(); caches.open(VERSIOON).then(c => c.put(req, k)); }
    return r;
  })));
});

/* =====================================================================
   مكوّن الإعلانات الموحّد — مواقع elsayed1334
   ---------------------------------------------------------------------
   فكرة العمل: الصفحات بتحمّل الملف ده بس، ومفيش أي حاجة بتتغير فيها لو
   الإعلانات مقفولة. السويتش كله في ملف واحد:
       https://elsayed1334.github.io/ads/ads-config.json
   لو enabled = false  →  الملف بيخرج فورًا، الصفحة زي ما هي بالحرف.
   لو enabled = true   →  بيحط إعلان واحد في مكان مناسب، ولو الإعلان ما
                          اتحمّلش بيرجع يخفيه تاني (مفيش مساحة فاضية).
   مفيش إعلانات في صفحات الدفع/الحساب/الشات/الامتحانات — القايمة في
   الإعدادات، وكمان أي صفحة تحط data-ads="off" على <html> أو <body>.
   ===================================================================== */
(function () {
  'use strict';

  var CONFIG_URL = 'https://elsayed1334.github.io/ads/ads-config.json';
  var AD_LOADER = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
  var w = window, d = document;

  if (w.__adsx) return;          /* مرة واحدة بس في الصفحة */
  w.__adsx = true;
  if (w.top !== w.self) return;  /* مفيش إعلانات جوه iframe */

  function isOff() {
    var h = d.documentElement, b = d.body;
    return !!((h && h.getAttribute('data-ads') === 'off') ||
              (b && b.getAttribute('data-ads') === 'off'));
  }
  if (isOff()) return;

  var CSS =
    '.adsx{display:none;margin:18px auto;max-width:728px;padding:0 12px;box-sizing:border-box;overflow:hidden}' +
    '.adsx.on{display:block}' +
    '.adsx ins{display:block}' +
    '.adsx-box{min-height:100px;border:2px dashed #9bb0c4;border-radius:12px;display:flex;align-items:center;' +
    'justify-content:center;font:600 13px/1.7 system-ui,"Segoe UI",Tahoma,sans-serif;color:#5b7288;' +
    'background:#f4f8fb;text-align:center;padding:12px;box-sizing:border-box}' +
    '[data-theme="dark"] .adsx-box,body.dark .adsx-box,.dark .adsx-box{background:#12222e;border-color:#2f4a5e;color:#9fb4c6}';

  function addCss() {
    if (d.getElementById('adsx-css')) return;
    var s = d.createElement('style');
    s.id = 'adsx-css';
    s.textContent = CSS;
    (d.head || d.documentElement).appendChild(s);
  }

  /* ---------- حماية الصفحات الحساسة ---------- */
  /* بنقارن أجزاء المسار بالكامل (مش أي جزء من الكلمة) عشان صفحة زي
     accounting مثلاً ما تتقفلش بسبب كلمة account */
  function segments() {
    var out = [];
    var path = location.pathname.toLowerCase().split('/');
    var hash = location.hash.toLowerCase().replace(/^#/, '').split('/');
    var all = path.concat(hash);
    for (var i = 0; i < all.length; i++) {
      var seg = all[i].split('?')[0].replace(/\.html?$/, '');
      if (seg) out.push(seg);
    }
    return out;
  }

  function blocked(cfg) {
    var list = cfg.blockedPaths || [];
    if (!list.length) return false;
    var segs = segments();
    for (var i = 0; i < list.length; i++) {
      var p = String(list[i] || '').toLowerCase();
      if (p && segs.indexOf(p) !== -1) return true;
    }
    return false;
  }

  function slotFor(cfg) {
    var key = location.hostname + location.pathname;
    var map = cfg.slotsByHost || {};
    for (var k in map) {
      if (map.hasOwnProperty(k) && k && key.indexOf(k) === 0) return map[k];
    }
    return cfg.slot || '';
  }

  /* ---------- مكان الإعلان ---------- */
  function autoBox() {
    var el = d.createElement('div');
    el.className = 'adsx';
    el.setAttribute('data-ad', 'auto');
    var main = d.querySelector('main');
    var foot = d.querySelector('footer');
    if (main && main.parentNode) main.parentNode.insertBefore(el, main.nextSibling);
    else if (foot && foot.parentNode) foot.parentNode.insertBefore(el, foot);
    else (d.body || d.documentElement).appendChild(el);
    return el;
  }

  function hide(el) {
    el.classList.remove('on');
    var ins = el.querySelector('ins');
    if (ins) ins.style.display = 'none';
  }

  function watchFill(ins, el) {
    var done = false;
    function check() {
      if (done) return;
      var st = ins.getAttribute('data-ad-status');
      if (st === 'unfilled') { done = true; hide(el); return; }
      if (st === 'filled') { done = true; return; }
    }
    try {
      var mo = new MutationObserver(check);
      mo.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
    } catch (e) { /* متصفح قديم: نكمل بالتايمر */ }
    setTimeout(function () {
      if (done) return;
      if (!ins.getAttribute('data-ad-status') && ins.offsetHeight < 10) { done = true; hide(el); }
    }, 4000);
  }

  function testBox(cfg, el) {
    var box = d.createElement('div');
    box.className = 'adsx-box';
    box.textContent = cfg.testLabel || 'مكان إعلان — معاينة';
    el.appendChild(box);
    el.classList.add('on');
  }

  function loadLoader(cfg, cb) {
    if (w.adsbygoogle) return cb();
    var s = d.createElement('script');
    s.async = true;
    s.src = AD_LOADER + '?client=' + encodeURIComponent(cfg.publisher);
    s.crossOrigin = 'anonymous';
    s.onload = cb;
    s.onerror = function () { };
    (d.head || d.documentElement).appendChild(s);
  }

  function liveAd(cfg, el, slot) {
    el.classList.add('on');
    var ins = d.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ins.setAttribute('data-ad-client', cfg.publisher);
    ins.setAttribute('data-ad-slot', el.getAttribute('data-ad-slot') || slot);
    ins.setAttribute('data-ad-format', 'auto');
    ins.setAttribute('data-full-width-responsive', 'true');
    el.appendChild(ins);
    try {
      (w.adsbygoogle = w.adsbygoogle || []).push({});
    } catch (e) { hide(el); return; }
    watchFill(ins, el);
  }

  function hideAll() {
    var all = d.querySelectorAll('.adsx');
    for (var i = 0; i < all.length; i++) hide(all[i]);
  }
  w.AdsSlots = { off: hideAll, hide: hideAll };

  function watchOffSwitch() {
    function chk() { if (isOff()) hideAll(); }
    try {
      var mo = new MutationObserver(chk);
      mo.observe(d.documentElement, { attributes: true, attributeFilter: ['data-ads'] });
      if (d.body) mo.observe(d.body, { attributes: true, attributeFilter: ['data-ads'] });
    } catch (e) { }
  }

  /* ---------- التشغيل ---------- */
  function boot() {
    var ctrl = ('AbortController' in w) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 4000);
    fetch(CONFIG_URL, { cache: 'no-store', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (cfg) { clearTimeout(timer); start(cfg); })
      .catch(function () { clearTimeout(timer); start(null); });
  }

  function start(cfg) {
    if (!cfg || cfg.enabled !== true) return;      /* مقفول: مفيش أي تغيير */
    if (blocked(cfg)) return;

    addCss();
    watchOffSwitch();

    var list = [].slice.call(d.querySelectorAll('[data-ad]'));
    if (!list.length) {
      if (cfg.auto === false) return;
      list = [autoBox()];
    }

    if (cfg.mode === 'test') {
      for (var i = 0; i < list.length; i++) testBox(cfg, list[i]);
      return;
    }

    if (!/^ca-pub-\d{16}$/.test(String(cfg.publisher || ''))) return;
    var slot = slotFor(cfg);
    if (!slot) return;

    loadLoader(cfg, function () {
      for (var j = 0; j < list.length; j++) liveAd(cfg, list[j], slot);
    });
  }

  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

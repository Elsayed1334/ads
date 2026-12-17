/* =====================================================================
   مكوّن الإعلانات الموحّد — مواقع elsayed1334  (v2: متعدد الشبكات)
   ---------------------------------------------------------------------
   نفس فكرة النسخة الأولى: كل الصفحات بتحمّل الملف ده، والسويتش في ملف
   إعدادات واحد. لو enabled=false الملف بيخرج فورًا والصفحة زي ما هي.

   الجديد في v2:
   • يدعم أكتر من شبكة (AdSense / Adsterra / Monetag / HilltopAds) بالكود
     الحرفي اللي بتاخده من لوحة الشبكة — مفيش كود متخمّن هنا.
   • تحميل مؤجل: الإعلان مبيتحمّلش غير لما يقرب من الشاشة.
   • مساحة محجوزة قبل التحميل → الصفحة مش بتنتط (بدون CLS).
   • وضع معاينة test بيرسم مكان الإعلان من غير أي تحميل من الشبكة.
   • منع الإعلانات في صفحات حساسة + استثناءات لكل موقع.
   ===================================================================== */
(function () {
  'use strict';

  var CONFIG_URL = 'https://elsayed1334.github.io/ads/ads-config.json';
  var ADSENSE_LOADER = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
  var w = window, d = document;

  if (w.__adsx) return;
  w.__adsx = true;
  if (w.top !== w.self) return;

  function isOff() {
    var h = d.documentElement, b = d.body;
    return !!((h && h.getAttribute('data-ads') === 'off') ||
              (b && b.getAttribute('data-ads') === 'off'));
  }
  if (isOff()) return;

  var CSS =
    '.adsx{display:none;margin:12px auto;max-width:760px;padding:0 12px;box-sizing:border-box;overflow:hidden}' +
    '.adsx.on{display:block}' +
    '.adsx-top{margin:8px auto 12px}' +
    '.adsx-label{font:600 11px/1.6 system-ui,"Segoe UI",Tahoma,sans-serif;color:#8d8071;text-align:center;' +
    'letter-spacing:.4px;margin-bottom:6px}' +
    '.adsx-slot{min-height:100px;display:flex;align-items:center;justify-content:center;overflow:hidden}' +
    '.adsx-slot ins{display:block;width:100%}' +
    '.adsx-test .adsx-slot{border:2px dashed #8d8071;border-radius:12px;background:rgba(217,180,108,.08);color:#c6b7a3;' +
    'font:600 13px/1.7 system-ui,"Segoe UI",Tahoma,sans-serif;text-align:center;padding:12px}' +
    '[data-theme="dark"] .adsx-test .adsx-slot,body.dark .adsx-test .adsx-slot,.dark .adsx-test .adsx-slot' +
    '{background:#12222e;border-color:#2f4a5e;color:#9fb4c6}';

  function addCss() {
    if (d.getElementById('adsx-css')) return;
    var s = d.createElement('style');
    s.id = 'adsx-css';
    s.textContent = CSS;
    (d.head || d.documentElement).appendChild(s);
  }

  function segments() {
    var out = [], all = location.pathname.toLowerCase().split('/')
      .concat(location.hash.toLowerCase().replace(/^#/, '').split('/'));
    for (var i = 0; i < all.length; i++) {
      var seg = all[i].split('?')[0].replace(/\.html?$/, '');
      if (seg) out.push(seg);
    }
    return out;
  }

  /* المسارات الممنوعة بترجّع المقاطع المطابقة (فاضية = مش ممنوع).
     الوحدة ممكن تستثني مسار معيّن بـ allowBlockedPaths (زي صفحات كتب رواق)،
     وده استثناء للموقع صاحب الوحدة بس — blockedPaths المشترك بيفضل زي ما هو. */
  function blockedHits(cfg) {
    var hits = [], list = cfg.blockedPaths || [];
    if (!list.length) return hits;
    var segs = segments();
    for (var i = 0; i < list.length; i++) {
      var p = String(list[i] || '').toLowerCase();
      if (p && segs.indexOf(p) !== -1) hits.push(p);
    }
    return hits;
  }

  function blocked(cfg, unit) {
    var hits = blockedHits(cfg);
    if (!hits.length) return false;
    var allow = (unit && unit.allowBlockedPaths) || [];
    for (var j = 0; j < allow.length; j++) {
      var a = String(allow[j] || '').toLowerCase();
      var k = a ? hits.indexOf(a) : -1;
      if (k !== -1) hits.splice(k, 1);
    }
    return hits.length > 0;
  }

  /* أطول مفتاح مطابق هو اللي بيفوز: host + بداية المسار */
  function unitFor(cfg) {
    var units = cfg.units || {}, key = location.hostname + location.pathname, best = null, bestLen = -1;
    for (var k in units) {
      if (units.hasOwnProperty(k) && k && key.indexOf(k) === 0 && k.length > bestLen) {
        best = units[k]; bestLen = k.length;
      }
    }
    return best;
  }

  /* اختيار المقاس حسب عرض الحاوية (مش عرض الشاشة): أكبر مقاس بيدخل فيها،
     ولو مفيش مقاس بيدخل نستخدم الأصغر بدل ما البانر يتقص. */
  function pickByWidth(variants, avail) {
    var list = variants || [];
    if (!list.length) return null;
    var best = null, bestW = -1, smallest = null, smallW = Infinity, noW = null;
    for (var i = 0; i < list.length; i++) {
      var v = list[i], vw = v.width || 0;
      if (!vw) { if (!noW) noW = v; continue; }
      if (vw <= avail && vw > bestW) { best = v; bestW = vw; }
      if (vw < smallW) { smallW = vw; smallest = v; }
    }
    return best || noW || smallest;
  }

  function hostOff(cfg) {
    var off = cfg.offHosts || [];
    for (var i = 0; i < off.length; i++) {
      if (location.hostname.indexOf(off[i]) === 0) return true;
    }
    return false;
  }

  /* حقن كود الشبكة: innerHTML مبيشغّلش <script>، فبنعيد بناء عناصر السكربت */
  function inject(container, html) {
    var doc = new DOMParser().parseFromString('<div>' + html + '</div>', 'text/html');
    var nodes = doc.body.firstChild ? doc.body.firstChild.childNodes : [];
    var frag = d.createDocumentFragment();
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.nodeType === 1 && n.tagName === 'SCRIPT') {
        var s = d.createElement('script');
        for (var a = 0; a < n.attributes.length; a++) {
          s.setAttribute(n.attributes[a].name, n.attributes[a].value);
        }
        s.text = n.text || '';
        frag.appendChild(s);
      } else if (n.nodeType === 1 || n.nodeType === 3) {
        frag.appendChild(d.importNode(n, true));
      }
    }
    container.appendChild(frag);
  }

  function adsense(container, unit) {
    var ins = d.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ins.setAttribute('data-ad-client', unit.client || '');
    ins.setAttribute('data-ad-slot', unit.slot || '');
    ins.setAttribute('data-ad-format', unit.format || 'auto');
    ins.setAttribute('data-full-width-responsive', 'true');
    container.appendChild(ins);
    if (!w.adsbygoogle) {
      var sc = d.createElement('script');
      sc.async = true;
      sc.src = ADSENSE_LOADER + '?client=' + encodeURIComponent(unit.client || '');
      d.head.appendChild(sc);
    }
    (w.adsbygoogle = w.adsbygoogle || []).push({});
  }


  /* وحدة واحدة ممكن يكون فيها أكتر من slot (مكان). لو مفيش slots، نعتبره slot واحد. */
  function slotsFor(unit) {
    if (unit && unit.slots && unit.slots.length) return unit.slots;
    return [{ position: 'after-main', minHeight: unit.minHeight, variants: unit.variants }];
  }


  /* كل بانر جوه iframe مستقل: عشان متغيرات الشبكة (atOptions) متتصادمش
     لما يكون فيه أكتر من وحدة على نفس الصفحة */
  function frame(box, unit) {
    var ifr = d.createElement('iframe');
    if (unit.width) ifr.width = unit.width;
    if (unit.height) ifr.height = unit.height;
    ifr.setAttribute('scrolling', 'no');
    ifr.setAttribute('frameborder', '0');
    ifr.setAttribute('title', 'ad');
    ifr.style.border = '0';
    ifr.style.display = 'block';
    /* تثبيت مقاس الفريم بالكامل: بعض المواقع عندها CSS عام بيمدّ أي iframe
       لارتفاع 150px، فالبانر بيطلع 50px والباقي فراغ أبيض */
    if (unit.width) ifr.style.width = unit.width + 'px';
    if (unit.height) { ifr.style.height = unit.height + 'px'; ifr.style.minHeight = '0'; }
    ifr.style.maxWidth = '100%';
    ifr.srcdoc = '<!doctype html><html><head><meta charset="utf-8">' +
      '<style>html,body{margin:0;padding:0;overflow:hidden;background:transparent}</style>' +
      '</head><body>' + unit.snippet + '</body></html>';
    box.appendChild(ifr);
  }

  function mount(cfg, unit, slot) {
    addCss();
    var wrap = d.createElement('div');
    wrap.className = 'adsx';
    wrap.setAttribute('data-adsx-slot', slot.position || 'after-main');
    if (cfg.mode === 'test') wrap.className += ' adsx-test';

    var box = d.createElement('div');
    box.className = 'adsx-slot';
    if (slot.minHeight || unit.minHeight) box.style.minHeight = (slot.minHeight || unit.minHeight) + 'px';
    wrap.appendChild(box);

    if (cfg.mode === 'test') {
      box.textContent = (cfg.testLabel || 'مكان إعلان — معاينة') +
        (unit.width && unit.height ? ' · ' + unit.width + '×' + unit.height : '');
    }

    /* المكان: مخصّص للصفحة، أو نهاية المحتوى، أو قبل الفوتر */
    var pos = slot.position || 'after-main';
    var custom = pos.indexOf('custom:') === 0 ? d.querySelector(pos.slice(7)) : null;
    var host = d.querySelector('main') || d.querySelector('#app');
    var footer = d.querySelector('footer');
    if (custom) {
      custom.appendChild(wrap);
    } else if (pos === 'end-of-main' && host) {
      host.appendChild(wrap);
    } else if (footer && footer.parentNode && pos === 'before-footer') {
      footer.parentNode.insertBefore(wrap, footer);
    } else if (pos === 'before-main' && host && host.parentNode) {
      /* فوق المحتوى: تحت الهيدر على طول، وبعيد عن الإعلان اللي بعد المحتوى */
      wrap.classList.add('adsx-top');
      host.parentNode.insertBefore(wrap, host);
    } else if (host && host.parentNode) {
      host.parentNode.insertBefore(wrap, host.nextSibling);
    } else {
      d.body.appendChild(wrap);
    }
    wrap.classList.add('on');

    if (cfg.mode === 'test') return;

    /* المقاس بيتحدد من عرض الحاوية بعد الإدخال في الصفحة،
       وبيتعاد قياسه مرة واحدة عند تغيير حجم النافذة (مفيش لوب) */
    var loaded = false, current = null, narrowed = false;

    function choose() {
      if (unit.network === 'adsense') return unit;
      var avail = Math.floor(box.clientWidth || wrap.clientWidth || 0);
      return pickByWidth(slot.variants, avail) || unit;
    }

    function render(v) {
      try {
        if (unit.network === 'adsense') { adsense(box, v); return; }
        if (v && v.snippet) { frame(box, v); return; }
        box.style.minHeight = '0';
      } catch (e) {
        box.style.minHeight = '0';
      }
    }

    function applyVariant() {
      var v = choose();
      if (!v) return;
      /* ممنوع نرجع لمقاس أعرض بعد ما نزلنا لمقاس أصغر (بيمنع التذبذب
         لما يكون عرض الحاوية نفسه متأثر بالإعلان) */
      if (narrowed && current && v.width > current.width) return;
      if (current && v.width < current.width) narrowed = true;
      var changed = !current || current.width !== v.width || current.snippet !== v.snippet;
      current = v;
      /* قبل التحميل: نحجز مساحة (منع التنطط). بعد التحميل: المساحة = ارتفاع البانر بس */
      box.style.minHeight = (loaded ? (v.height || 0) : (slot.minHeight || v.minHeight || unit.minHeight || 0)) + 'px';
      if (loaded && changed) { box.innerHTML = ''; render(v); fitCheck(); watchFill(); }
    }

    /* تأمين أخير: لو البانر المرسوم أعرض من الحاوية (حصل إن الحاوية ضاقت
       بعد الرسم)، نستبدله بأصغر مقاس بيدخل — مرة واحدة لكل مقاس */
    function fitCheck() {
      if (!loaded || !current || !current.width) return;
      var avail = Math.floor(box.clientWidth || 0);
      if (avail && current.width > avail) {
        var v = pickByWidth(slot.variants, avail);
        if (v && v.width !== current.width) {
          narrowed = true;
          current = v;
          box.style.minHeight = (slot.minHeight || v.minHeight || 0) + 'px';
          box.innerHTML = '';
          render(v);
        }
      }
    }

    function load() {
      if (loaded) return;
      loaded = true;
      applyVariant();
      render(current);
      /* بعد الرسم: المساحة المحجوزة = ارتفاع البانر الفعلي بالظبط،
         مش الرقم الكبير اللي في الكونفيج (كان بيسيب فراغ) */
      if (current && current.height) box.style.minHeight = current.height + 'px';
      setTimeout(fitCheck, 500);
      setTimeout(fitCheck, 1800);
      watchFill();
    }

    /* لو السلوتر مافيهوش عنصر إعلان بعد التحميل نشيله من الصفحة خالص
       (مفيش مساحة محجوزة فاضية). أي فحص شاف إعلان = إلغاء الشيل نهائيًا. */
    var filled = false, watchTimers = [];

    function hasAd() {
      var f = box.querySelector('iframe');
      if (!f) return false;
      var cd = null;
      try { cd = f.contentDocument; } catch (e) { return true; }
      if (!cd) return true;
      var n = cd.querySelectorAll('iframe,img');
      for (var i = 0; i < n.length; i++) {
        if (n[i].clientWidth > 0 && n[i].clientHeight > 0) return true;
      }
      return false;
    }

    function dropSlot() {
      if (filled) return;
      if (hasAd()) { filled = true; return; }
      var i = (w.__adsxApply || []).indexOf(applyVariant);
      if (i !== -1) w.__adsxApply.splice(i, 1);
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    }

    function watchFill() {
      for (var i = 0; i < watchTimers.length; i++) clearTimeout(watchTimers[i]);
      watchTimers = []; filled = false;
      var steps = [1200, 2400, 4000];
      for (var j = 0; j < steps.length; j++) {
        (function (ms) {
          watchTimers.push(setTimeout(function () {
            if (filled) return;
            if (hasAd()) { filled = true; return; }
            if (ms === 4000) dropSlot();
          }, ms));
        })(steps[j]);
      }
    }

    applyVariant();

    w.__adsxApply = w.__adsxApply || [];
    w.__adsxApply.push(applyVariant);
    if (!w.__adsxResizeBound) {
      w.__adsxResizeBound = true;
      var rt = null;
      w.addEventListener('resize', function () {
        clearTimeout(rt);
        rt = setTimeout(function () {
          for (var i = 0; i < w.__adsxApply.length; i++) {
            try { w.__adsxApply[i](); } catch (e) {}
          }
        }, 250);
      });
    }

    /* إعادة قياس واحدة بعد اكتمال التحميل: بعض الصفحات بتضيّق الحاوية
       بعد ما الصور والخطوط تخلص، فالمقاس لازم يتظبط تاني */
    if (d.readyState === 'complete') {
      setTimeout(applyVariant, 800);
    } else {
      w.addEventListener('load', function () { setTimeout(applyVariant, 800); });
    }

    /* ومتابعة تغيّر عرض الحاوية نفسه (مش النافذة) — applyVariant مابتعملش
       حاجة لو المقاس ما اتغيّرش، فمفيش لوب */
    if ('ResizeObserver' in w) {
      try {
        var ro = new ResizeObserver(function () { applyVariant(); fitCheck(); });
        ro.observe(wrap);
        ro.observe(box);
      } catch (e) {}
    }

    /* فحوصات قصيرة بعد التحميل (٣ مرات بس، مش لوب) لتغطية أي ضيّق متأخر */
    setTimeout(applyVariant, 600);
    setTimeout(function () { applyVariant(); fitCheck(); }, 1600);
    setTimeout(function () { applyVariant(); fitCheck(); }, 3200);

    if ('IntersectionObserver' in w) {
      var io = new IntersectionObserver(function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) { io.disconnect(); load(); }
        }
      }, { rootMargin: (cfg.lazyMargin || 300) + 'px' });
      io.observe(wrap);
    } else {
      setTimeout(load, 1200);
    }
  }

  var done = false;

  function run(cfg) {
    if (done) return;
    if (!cfg || !cfg.enabled) return;
    if (hostOff(cfg)) return;
    var unit = unitFor(cfg);
    if (!unit) return;
    if (unit.enabled === false) return;   /* وحدة موقوفة من الكونفيج */
    /* hideBelow: منع الوحدة على الشاشات الأضيق من الرقم (مثال: هيلتوب مالهاش
       مقاس بيترندر كامل على الموبايل، فنخفيها ونفضل صفحة نضيفة) */
    if (unit.hideBelow && (w.innerWidth || d.documentElement.clientWidth || 0) < unit.hideBelow) return;
    if (blocked(cfg, unit)) return;
    var slots = slotsFor(unit).map(function (slot) {
      return { position: slot.position, minHeight: slot.minHeight, variants: slot.variants || unit.variants };
    });
    if (!slots.length) return;
    done = true;

    /* الإدخال مرّة واحدة بس، ومحاولة إضافية بعد اكتمال التحميل
       (بعض الصفحات بترسم المحتوى بعد DOMContentLoaded وبتمسح الوحدة) */
    function go() {
      for (var i = 0; i < slots.length; i++) {
        var sl = slots[i];
        if (d.querySelector('[data-adsx-slot="' + (sl.position || 'after-main') + '"]')) continue;
        try { mount(cfg, unit, sl); } catch (e) { w.__adsxErr = String(e); }
      }
    }

    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', go);
    else go();

    if (d.readyState !== 'complete') {
      w.addEventListener('load', function () { setTimeout(go, 60); });
    } else {
      setTimeout(go, 400);
    }
  }

  if (w.__ADSX_CONFIG) { run(w.__ADSX_CONFIG); return; }   /* للتجربة المحلية */

  var x = new XMLHttpRequest();
  x.open('GET', CONFIG_URL + '?v=' + Date.now(), true);
  x.timeout = 6000;
  x.onload = function () {
    if (x.status !== 200) return;
    try { run(JSON.parse(x.responseText)); } catch (e) { w.__adsxErr = String(e); }
  };
  x.onerror = x.ontimeout = function () {};
  x.send();
})();

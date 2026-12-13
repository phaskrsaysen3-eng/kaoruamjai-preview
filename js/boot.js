// ก้าวรวมใจ — รันก่อนวาดหน้า (สคริปต์ธรรมดา ไม่ใช่ module · แยกไฟล์เพื่อให้ CSP ไม่ต้องอนุญาต inline script)
// 1) ตั้งค่าที่กันหน้ากระพริบ: มี JS · ธีม · ขนาดอักษร · ภาษา · ลดการเคลื่อนไหว (ซิงก์ร่วมกันทั้ง 4 หน้า)
// 2) P12: ถ้าเบราว์เซอร์เก่าเกินจนแอปเริ่มไม่ได้ ให้ขึ้นข้อความแทนจอขาว
(function () {
  var V2_KEY = 'kaoruamjai.v2';
  var r = document.documentElement;

  function normTheme(t) {
    return t === 'light' ? 'light' : 'dark';
  }
  function normSize(sz) {
    if (sz === '1' || sz === 1 || sz === 'l' || sz === 'L') return 'l';
    if (sz === '2' || sz === 2 || sz === 'xl' || sz === 'XL') return 'xl';
    return 'm';
  }
  function sizeToIdx(sz) {
    if (sz === 'l') return '1';
    if (sz === 'xl') return '2';
    return '0';
  }
  function normMotion(m) {
    if (m === false || m === 'false' || m === 'reduced' || m === 'off' || m === 0) return false;
    return true;
  }
  function normLang(l) {
    return l === 'en' ? 'en' : 'th';
  }

  function readStorage(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function writeStorage(k, v) {
    try { localStorage.setItem(k, v); } catch (e) { /* โหมดส่วนตัวหรือถูกบล็อก */ }
  }
  function readV2() {
    try {
      var raw = localStorage.getItem(V2_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function loadPrefs() {
    var qpTheme = null;
    var qpLang = null;
    try {
      if (typeof URLSearchParams === 'function') {
        var qp = new URLSearchParams(window.location.search);
        var t = qp.get('theme');
        if (t === 'light' || t === 'dark') qpTheme = t;
        var l = qp.get('lang');
        if (l === 'th' || l === 'en') qpLang = l;
      }
    } catch (e) { /* ignore */ }

    var v2 = readV2();
    var v2s = v2 && v2.settings && typeof v2.settings === 'object' ? v2.settings : null;

    var legTheme = readStorage('kj_theme');
    var legSize = readStorage('kj_size');
    var legMotion = readStorage('kj_motion');
    var legLang = readStorage('kj_lang');

    var theme = qpTheme ||
      (legTheme === 'light' || legTheme === 'dark' ? legTheme : null) ||
      (v2s && (v2s.theme === 'light' || v2s.theme === 'dark') ? v2s.theme : null) ||
      'dark';

    var lang = qpLang ||
      (legLang === 'th' || legLang === 'en' ? legLang : null) ||
      (v2s && (v2s.lang === 'th' || v2s.lang === 'en') ? v2s.lang : null) ||
      'th';

    var size = legSize !== null ? normSize(legSize) : (v2s && v2s.size ? normSize(v2s.size) : 'm');

    var sysReduced = false;
    try {
      sysReduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { /* ignore */ }

    var motion;
    if (legMotion === 'reduced' || legMotion === 'off') motion = false;
    else if (legMotion === 'normal' || legMotion === 'on') motion = true;
    else if (v2s && typeof v2s.motion === 'boolean') motion = v2s.motion && !sysReduced;
    else motion = !sysReduced;

    return { theme: theme, size: size, motion: motion, lang: lang };
  }

  var prefs = loadPrefs();

  function applyToEl(el, p) {
    if (!el || !el.setAttribute) return;
    el.setAttribute('data-theme', p.theme);
    if (p.size === 'l' || p.size === 'xl') el.setAttribute('data-size', p.size);
    else el.removeAttribute('data-size');
    if (!p.motion) el.setAttribute('data-motion', 'reduced');
    else el.removeAttribute('data-motion');
    el.lang = p.lang;
  }

  function syncThemeColor(theme) {
    try {
      var meta = document.querySelector && document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', theme === 'light' ? '#F4F8F2' : '#0B140E');
    } catch (e) { /* ignore */ }
  }

  function applyDom(p) {
    applyToEl(r, p);
    if (document.body) applyToEl(document.body, p);
    syncThemeColor(p.theme);
  }

  function syncStorage(p) {
    writeStorage('kj_theme', p.theme);
    writeStorage('kj_size', sizeToIdx(p.size));
    writeStorage('kj_motion', p.motion ? 'normal' : 'reduced');
    writeStorage('kj_lang', p.lang);

    var v2 = readV2();
    if (v2) {
      if (!v2.settings || typeof v2.settings !== 'object') v2.settings = {};
      v2.settings.theme = p.theme;
      v2.settings.size = p.size;
      v2.settings.motion = p.motion;
      v2.settings.lang = p.lang;
      try {
        localStorage.setItem(V2_KEY, JSON.stringify(v2));
      } catch (e) { /* ignore */ }
    }
  }

  function stripQueryParam(key) {
    try {
      if (!window.history || typeof window.history.replaceState !== 'function') return;
      if (typeof URL !== 'function') return;
      var url = new URL(window.location.href);
      if (!url.searchParams.has(key)) return;
      url.searchParams.delete(key);
      var qs = url.searchParams.toString();
      var next = url.pathname + (qs ? '?' + qs : '') + url.hash;
      window.history.replaceState(null, '', next);
    } catch (e) { /* ignore */ }
  }

  function copyPrefs(p) {
    return { theme: p.theme, size: p.size, motion: p.motion, lang: p.lang };
  }

  function emitPrefs(p) {
    var detail = copyPrefs(p);
    try {
      if (typeof CustomEvent === 'function') {
        document.dispatchEvent(new CustomEvent('kj:prefs', { bubbles: true, detail: detail }));
      }
    } catch (e) { /* ignore */ }
  }

  if (r.classList) r.classList.add('js');
  else if (!/\bjs\b/.test(r.className)) r.className += ' js';

  applyDom(prefs);
  syncStorage(prefs);

  if (!document.body && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', function () {
      applyDom(prefs);
    });
  }

  window.__kjPrefs = {
    get: function () {
      return copyPrefs(prefs);
    },
    setTheme: function (t) {
      prefs.theme = normTheme(t);
      stripQueryParam('theme');
      syncStorage(prefs);
      applyDom(prefs);
      emitPrefs(prefs);
      return copyPrefs(prefs);
    },
    setSize: function (sz) {
      prefs.size = normSize(sz);
      syncStorage(prefs);
      applyDom(prefs);
      emitPrefs(prefs);
      return copyPrefs(prefs);
    },
    setMotion: function (onBool) {
      prefs.motion = normMotion(onBool);
      syncStorage(prefs);
      applyDom(prefs);
      emitPrefs(prefs);
      return copyPrefs(prefs);
    },
    setLang: function (l) {
      prefs.lang = normLang(l);
      stripQueryParam('lang');
      syncStorage(prefs);
      applyDom(prefs);
      emitPrefs(prefs);
      return copyPrefs(prefs);
    }
  };

  if (window.addEventListener) {
    window.addEventListener('storage', function (ev) {
      if (!ev || !ev.key) return;
      if (ev.key === V2_KEY || ev.key === 'kj_theme' || ev.key === 'kj_size' || ev.key === 'kj_motion' || ev.key === 'kj_lang') {
        prefs = loadPrefs();
        applyDom(prefs);
        emitPrefs(prefs);
      }
    });

    window.addEventListener('load', function () {
      if (!document.getElementById('app')) return;
      setTimeout(function () {
        if (window.__krjOk) return;
        var el = document.getElementById('app');
        if (el) {
          el.innerHTML = '<div style="padding:28px;font-size:20px;line-height:1.6;font-family:Tahoma,sans-serif">' +
            '<b>เบราว์เซอร์นี้เก่าเกินไป</b><br>กรุณาอัปเดตเบราว์เซอร์ หรือเปิดด้วย Chrome / Safari รุ่นใหม่ ' +
            '(iOS Safari 15 ขึ้นไป · Chrome/Edge 100 ขึ้นไป · Samsung Internet 18 ขึ้นไป · Firefox 100 ขึ้นไป)</div>';
        }
      }, 4000);
    });
  }
})();

// โหลดฟอนต์ Google แบบไม่บังหน้า: เริ่มด้วยฟอนต์สำรองของเครื่อง แล้วสลับเมื่อฟอนต์มาถึง (ไม่ใช้ onload inline เพราะ CSP)
(function () {
  function activateFonts() {
    var links = document.querySelectorAll('link[data-font]');
    for (var i = 0; i < links.length; i++) {
      var l = links[i];
      if (l.dataset && l.dataset.fontBound) continue;
      if (l.dataset) l.dataset.fontBound = '1';
      if (l.sheet) l.media = 'all';
      else l.addEventListener('load', function (el) { el.media = 'all'; }.bind(null, l));
    }
  }
  activateFonts();
  if (document.addEventListener) {
    document.addEventListener('DOMContentLoaded', activateFonts);
  }
})();

(function () {
  if (window.__tvb) return;
  window.__tvb = true;

  var HOME = 'https://lite.duckduckgo.com/lite/';
  var HOSTS = ('doubleclick.net googlesyndication.com googleadservices.com google-analytics.com ' +
    'googletagmanager.com googletagservices.com adservice.google.com amazon-adsystem.com adnxs.com ' +
    'criteo.com criteo.net taboola.com outbrain.com popads.net popcash.net propellerads.com propu.sh ' +
    'adsterra.com exoclick.com juicyads.com mgid.com revcontent.com rubiconproject.com pubmatic.com ' +
    'openx.net casalemedia.com smartadserver.com moatads.com scorecardresearch.com hotjar.com ' +
    'ads-twitter.com adsafeprotected.com quantserve.com teads.tv 3lift.com sharethrough.com media.net ' +
    'yieldmo.com zedo.com highperformanceformat.com profitablecpmrate.com onclickads.net adcash.com').split(' ');
  var HIDE = 'ins.adsbygoogle,[id^="google_ads"],[id^="div-gpt-ad"],[id^="taboola"],.OUTBRAIN,.ad-banner,.ad-container,.adsbox';
  var TEXT = 'textarea,input:not([type=button]):not([type=submit]):not([type=reset]):not([type=checkbox]):not([type=radio])';
  var on = true;
  try { on = localStorage.getItem('tvb_off') !== '1'; } catch (e) {}

  function bad(u) {
    if (!on || !u) return false;
    try {
      var h = new URL(String(u), location.href).hostname;
      return HOSTS.some(function (d) { return h === d || h.endsWith('.' + d); });
    } catch (e) { return false; }
  }

  // Block ad requests
  var realFetch = window.fetch;
  if (realFetch) window.fetch = function (input) {
    if (bad((input && input.url) || input)) return Promise.reject(new TypeError('Blocked'));
    return realFetch.apply(this, arguments);
  };
  var realXhr = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    var args = Array.prototype.slice.call(arguments);
    if (bad(url)) args[1] = 'data:,';
    return realXhr.apply(this, args);
  };
  [HTMLScriptElement, HTMLIFrameElement, HTMLImageElement].forEach(function (C) {
    var d = Object.getOwnPropertyDescriptor(C.prototype, 'src');
    Object.defineProperty(C.prototype, 'src', {
      configurable: true, enumerable: true, get: d.get,
      set: function (v) { if (!bad(v)) d.set.call(this, v); }
    });
  });

  // Block popups
  var realOpen = window.open;
  window.open = function (url) {
    if (!on) return realOpen.apply(window, arguments);
    try {
      if (url && new URL(url, location.href).origin === location.origin) location.href = url;
    } catch (e) {}
    return { closed: false, close: function () {}, focus: function () {} };
  };

  // Hide ad boxes
  var pending = false;
  function clean() {
    pending = false;
    if (!on) return;
    document.querySelectorAll(HIDE).forEach(function (el) { el.style.setProperty('display', 'none', 'important'); });
    document.querySelectorAll('script[src],iframe[src]').forEach(function (el) { if (bad(el.src)) el.remove(); });
  }
  new MutationObserver(function () {
    if (!pending) { pending = true; setTimeout(clean, 300); }
  }).observe(document, { childList: true, subtree: true });

  if (window.top !== window) return;   // remote controls live in the top page only

  var x = innerWidth / 2, y = innerHeight / 2, step = 20;
  var cursor, bar, input, toast, timer, field = null;

  function make(tag, css) {
    var el = document.createElement(tag);
    el.style.cssText = 'position:fixed;z-index:2147483647;box-sizing:border-box;' + css;
    return el;
  }
  function move() { cursor.style.left = x + 'px'; cursor.style.top = y + 'px'; }
  function say(text) {
    toast.textContent = text;
    toast.style.display = 'block';
    clearTimeout(timer);
    timer = setTimeout(function () { toast.style.display = 'none'; }, 4000);
  }
  function setup() {
    if (!document.body) return setTimeout(setup, 50);
    cursor = make('div', 'width:28px;height:28px;margin:-14px 0 0 -14px;border:4px solid #fc0;border-radius:50%;box-shadow:0 0 0 2px #000;pointer-events:none;');
    bar = make('div', 'top:0;left:0;right:0;padding:24px;background:#14324a;display:none;');
    input = document.createElement('input');
    input.style.cssText = 'width:100%;font-size:32px;padding:16px;background:#fff;color:#000;border:0;';
    input.placeholder = 'Search or type a web address';
    bar.appendChild(input);
    toast = make('div', 'left:24px;bottom:24px;padding:16px 24px;background:#14324a;color:#fff;font:26px sans-serif;display:none;');
    document.documentElement.append(cursor, bar, toast);
    move();
    say('Red: address bar. Green: ad blocker. Blue: home.');
  }
  function go() {
    var v = input.value.trim();
    if (!v) return;
    if (/^https?:\/\//i.test(v)) location.href = v;
    else if (/^[^\s\/]+\.[a-z]{2,}(\/\S*)?$/i.test(v)) location.href = 'https://' + v;
    else location.href = HOME + '?q=' + encodeURIComponent(v);
  }
  function scroll(dx, dy) {
    var el = document.elementFromPoint(x, y);
    while (el && el !== document.body && el !== document.documentElement) {
      if (dy && el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) {
        return el.scrollBy(dx, dy);
      }
      el = el.parentElement;
    }
    window.scrollBy(dx, dy);
  }
  function click() {
    var el = document.elementFromPoint(x, y);
    if (!el) return;
    // Embedded players: open the frame as its own page so it can be controlled
    if (el.tagName === 'IFRAME' && /^https?:/.test(el.src)) { location.href = el.src; return; }
    var link = el.closest('a[target]');
    if (link) link.target = '_self';
    if (el.matches(TEXT)) { field = el; el.focus(); }
    ['mouseover', 'mousedown', 'mouseup'].forEach(function (t) {
      el.dispatchEvent(new MouseEvent(t, { bubbles: true, clientX: x, clientY: y }));
    });
    if (el.click) el.click();
    else el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }

  addEventListener('keydown', function (e) {
    if (!cursor) return;
    if (!cursor.isConnected) document.documentElement.append(cursor, bar, toast);
    var k = e.keyCode;
    if (field && document.activeElement === field) {            // TV keyboard is open
      if (k === 65376 || (k === 13 && field === input)) { field.blur(); if (field === input) go(); }
      else if (k === 65385 || k === 10009) { field.blur(); bar.style.display = 'none'; }
      else return;
      field = null;
    } else if (k >= 37 && k <= 40) {
      step = e.repeat ? Math.min(step + 6, 70) : 20;
      var dx = k === 37 ? -step : k === 39 ? step : 0;
      var dy = k === 38 ? -step : k === 40 ? step : 0;
      if ((dy > 0 && y + dy > innerHeight - 40) || (dy < 0 && y + dy < 40)) scroll(0, dy * 5);
      else if ((dx > 0 && x + dx > innerWidth - 10) || (dx < 0 && x + dx < 10)) scroll(dx * 5, 0);
      else { x += dx; y += dy; move(); }
    } else if (k === 13) click();
    else if (k === 403) { bar.style.display = 'block'; input.value = ''; field = input; input.focus(); }
    else if (k === 404) {
      on = !on;
      try { localStorage.setItem('tvb_off', on ? '0' : '1'); } catch (err) {}
      say('Ad blocker ' + (on ? 'on' : 'off') + ' for this site');
      setTimeout(function () { location.reload(); }, 1000);
    } else if (k === 406) location.href = HOME;
    else if (k === 10009) {
      if (bar.style.display === 'block') bar.style.display = 'none';
      else history.back();
    } else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  setup();
})();

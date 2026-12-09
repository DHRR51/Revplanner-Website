/* ProvenLoop cookie preferences (2026-12-08).
   Uses HubSpot's consent banner (opt-in by category) as the single source of truth.
   - Essential: always on. HubSpot loader (shows the banner), signup.js form submission,
     /api/beta-confirm. Beta registration works whatever the visitor chooses.
   - Analytics (HubSpot "analytics"): Vercel Web Analytics, and keeping campaign tags (pl_utm) in
     session storage across pages. HubSpot's own analytics cookies are governed by HubSpot itself.
   - Marketing (HubSpot "advertisement"): Apollo website visitor tracker and its local storage.
   Withdrawal removes our storage and reloads the page once so already-running scripts stop.
   LinkedIn advertising is not loaded at all (HubSpot ads pixel removed 2026-12-08). */
(function () {
  var APOLLO_APP = '6aa06a12714044000c4d360c';
  var C = window.plConsent = { ready: false, analytics: false, marketing: false };
  var loaded = { va: false, apollo: false };

  function addScript(src, defer) {
    var s = document.createElement('script');
    s.src = src; if (defer) s.defer = true; else s.async = true;
    document.head.appendChild(s);
    return s;
  }
  function loadVercel() {
    if (loaded.va) return; loaded.va = true;
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    addScript('/_vercel/insights/script.js', true);
  }
  function loadApollo() {
    if (loaded.apollo) return; loaded.apollo = true;
    var o = addScript('https://assets.apollo.io/micro/website-tracker/tracker.iife.js?nocache=' + Math.random().toString(36).substring(7));
    o.onload = function () { if (C.marketing && window.trackingFunctions) window.trackingFunctions.onLoad({ appId: APOLLO_APP }); };
  }
  function clearAnalyticsStorage() {
    try { sessionStorage.removeItem('pl_utm'); } catch (e) {}
  }
  function clearApolloStorage() {
    try {
      var drop = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && (k.indexOf('apollo') === 0 || k.indexOf(APOLLO_APP) === 0)) drop.push(k);
      }
      drop.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
  }

  function apply(analytics, marketing) {
    var reload = (C.analytics && !analytics && loaded.va) || (C.marketing && !marketing && loaded.apollo);
    C.analytics = analytics; C.marketing = marketing; C.ready = true;
    if (analytics) { loadVercel(); if (window.plPersistUtms) window.plPersistUtms(); } else clearAnalyticsStorage();
    if (marketing) loadApollo(); else clearApolloStorage();
    try { document.dispatchEvent(new CustomEvent('pl:consent', { detail: { analytics: analytics, marketing: marketing } })); } catch (e) {}
    if (reload) window.location.reload();
  }

  var _hsp = window._hsp = window._hsp || [];
  // Fail closed. HubSpot fires this listener with every category true when no banner is
  // configured for the domain (verified 2026-12-09 on an unconfigured deployment URL), so a
  // positive callback alone is not a visitor's choice. Optional tracking turns on only when
  // HubSpot has also recorded a choice in its consent cookie (__hs_cookie_cat_pref).
  var decisionVersion = 0;
  // Returns the categories HubSpot recorded for the visitor, or null when there is no single,
  // well-formed record. Observed format (preview banner, 2026-12-08/09):
  // __hs_cookie_cat_pref=1:<analytics>_2:<advertisement>_3:<functionality>, each true|false.
  // Anything else (missing, empty, duplicated, unexpected) counts as no recorded choice.
  function choiceRecorded() {
    try {
      var choices = document.cookie.split(';').map(function (item) { return item.trim(); })
        .filter(function (item) { return item.indexOf('__hs_cookie_cat_pref=') === 0; });
      if (choices.length !== 1) return null;
      var m = /^1:(true|false)_2:(true|false)_3:(true|false)$/.exec(choices[0].slice(choices[0].indexOf('=') + 1).trim());
      return m ? { analytics: m[1] === 'true', advertisement: m[2] === 'true' } : null;
    } catch (e) { return null; }
  }
  function decide(cat, retry, version) {
    // A timer can run after another choice. Only the latest callback may apply.
    if (version !== decisionVersion) return;
    if (typeof navigator !== 'undefined' && navigator.globalPrivacyControl === true) {
      apply(false, false);
      return;
    }
    var a = cat.analytics === true, m = cat.advertisement === true;
    if (a || m) {
      // Fail closed: each category needs both HubSpot's callback and the recorded choice.
      // A bannerless host reports every category as true even when an old decline is stored.
      var rec = choiceRecorded();
      var okA = a && !!rec && rec.analytics === true, okM = m && !!rec && rec.advertisement === true;
      if ((okA !== a || okM !== m) && retry) { setTimeout(function () { decide(cat, false, version); }, 600); }
      a = okA; m = okM;
    }
    apply(a, m);
  }
  _hsp.push(['addPrivacyConsentListener', function (consent) {
    var cat = (consent && consent.categories) || {};
    decide({ analytics: cat.analytics, advertisement: cat.advertisement }, true, ++decisionVersion);
  }]);

  // Footer "Cookie Preferences" control (a native <button>) re-opens HubSpot's banner.
  // If HubSpot is blocked or fails to load, say so; optional tracking simply stays off.
  function bannerVisible() {
    var b = document.getElementById('hs-eu-cookie-confirmation');
    if (!b) return false;
    var s = window.getComputedStyle(b);
    return s.display !== 'none' && s.visibility !== 'hidden';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-cookie-prefs]');
    if (!a) return;
    e.preventDefault();
    var msg = a.nextElementSibling && a.nextElementSibling.classList.contains('pl-cookie-msg') ? a.nextElementSibling : null;
    if (msg) msg.textContent = '';
    (window._hsp = window._hsp || []).push(['showBanner']);
    setTimeout(function () {
      if (!bannerVisible() && msg) msg.textContent = 'Cookie settings could not open. Please reload and try again. Your browser may be blocking the settings panel.';
    }, 1500);
  });
  // Make the button look like the footer links next to it.
  function styleButtons() {
    var btns = document.querySelectorAll('button[data-cookie-prefs]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i], ref = b.previousElementSibling;
      b.style.background = 'none'; b.style.border = '0'; b.style.padding = '0'; b.style.cursor = 'pointer'; b.style.textAlign = 'left';
      if (ref && ref.tagName === 'A') {
        var s = window.getComputedStyle(ref);
        ['display', 'color', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'margin', 'textDecoration'].forEach(function (p) { b.style[p] = s[p]; });
      } else { b.style.font = 'inherit'; b.style.color = 'inherit'; }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', styleButtons); else styleButtons();
})();

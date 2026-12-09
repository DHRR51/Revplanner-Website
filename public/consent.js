/* ProvenLoop cookie preferences (2026-12-08).
   Uses HubSpot's consent banner (opt-in by category) as the single source of truth.
   - Essential: always on. HubSpot loader (shows the banner), signup.js / screener.js form submission,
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
    o.onload = function () { if (window.trackingFunctions) window.trackingFunctions.onLoad({ appId: APOLLO_APP }); };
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
  _hsp.push(['addPrivacyConsentListener', function (consent) {
    var cat = (consent && consent.categories) || {};
    apply(!!cat.analytics, !!cat.advertisement);
  }]);

  // Footer "Cookie Preferences" link re-opens HubSpot's banner.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('[data-cookie-prefs]');
    if (!a) return;
    e.preventDefault();
    (window._hsp = window._hsp || []).push(['showBanner']);
  });
})();

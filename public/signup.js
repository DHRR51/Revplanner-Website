/* ProvenLoop closed-beta signup -> HubSpot form "ProvenLoop - Closed Beta Waitlist".
   Sends the email only as a form field. The visit's UTM values (utm_source, utm_medium,
   utm_campaign, utm_content) ride on the page address sent with the submission (context.pageUri),
   because HubSpot Free has no room for utm_* contact properties (Option 1, Dan 2026-10-07).
   Growth OS reads the UTMs from that saved page address.
   UTM rules: values are lowercased, trimmed and capped at 100 characters. They are kept in
   sessionStorage for the visit so a signup on a later page still carries them. A new URL that
   carries any UTM replaces the stored set (last touch inside a visit). Only the four UTM values
   are ever stored; the email is never stored.
   Never shows success unless HubSpot accepted the submission. */
(function () {
  var ENDPOINT = 'https://api.hsforms.com/submissions/v3/integration/submit/246125112/320c5de0-499d-4493-9dcb-a1e6464e02c8';
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  var STORE_KEY = 'pl_utm';

  function clean(v) {
    return String(v).trim().toLowerCase().slice(0, 100);
  }

  function readStored() {
    try {
      var raw = window.sessionStorage.getItem(STORE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      var out = {};
      for (var i = 0; i < UTM_KEYS.length; i++) {
        var k = UTM_KEYS[i];
        if (typeof parsed[k] === 'string' && parsed[k]) out[k] = clean(parsed[k]);
      }
      return out;
    } catch (e) {
      return {};
    }
  }

  // Cookie preferences (consent.js): campaign tags are kept across pages only with analytics consent.
  // Without it, a signup still works and carries this page's own tags; nothing is stored.
  var pending = null;
  function allowed() { return !!(window.plConsent && window.plConsent.analytics); }
  function persist(obj) {
    pending = obj;
    if (!allowed()) return;
    try { window.sessionStorage.setItem(STORE_KEY, JSON.stringify(obj)); } catch (e) { /* storage blocked */ }
  }
  window.plPersistUtms = function () { if (pending) persist(pending); };

  function captureUtms() {
    var fromUrl = {};
    var found = false;
    try {
      var params = new URLSearchParams(window.location.search);
      for (var i = 0; i < UTM_KEYS.length; i++) {
        var v = params.get(UTM_KEYS[i]);
        if (v !== null) {
          var c = clean(v);
          if (c) { fromUrl[UTM_KEYS[i]] = c; found = true; }
        }
      }
    } catch (e) { /* no URLSearchParams: fall back to stored */ }
    if (!found) return readStored();
    persist(fromUrl);
    return fromUrl;
  }

  var UTMS = captureUtms();

  // Campaign landing pages (e.g. /no-crm) carry <meta name="pl-default-campaign" content="...">.
  // If this visit has no utm_campaign, tag it with that value (keeping any other UTMs present) and
  // store it for the visit, so signups that follow are identifiable. Added 2026-11-18 (v9 site).
  (function () {
    var m = document.querySelector('meta[name="pl-default-campaign"]');
    var def = m ? clean(m.getAttribute('content') || '') : '';
    if (!def || UTMS.utm_campaign) return;
    UTMS.utm_campaign = def;
    persist(UTMS);
  })();

  // Current page address with the visit's UTMs written onto it (replacing any utm_* already there).
  function pageUriWithUtms(utms) {
    try {
      var u = new URL(window.location.href);
      for (var i = 0; i < UTM_KEYS.length; i++) {
        u.searchParams.delete(UTM_KEYS[i]);
        if (utms[UTM_KEYS[i]]) u.searchParams.set(UTM_KEYS[i], utms[UTM_KEYS[i]]);
      }
      return u.toString();
    } catch (e) {
      return window.location.href;
    }
  }

  function hutk() {
    var m = document.cookie.match(/(?:^|; )hubspotutk=([^;]+)/);
    return m ? m[1] : undefined;
  }

  function bind(form) {
    var input = form.querySelector('input[type="email"]');
    var button = form.querySelector('button[type="submit"]');
    var msg = form.querySelector('.beta-msg');
    // v9 site forms (form.ecap) have no message line inside: add one right after the form.
    var outside = false;
    if (!msg) {
      msg = document.createElement('p');
      msg.className = 'beta-msg';
      msg.setAttribute('role', 'status');
      msg.setAttribute('aria-live', 'polite');
      form.parentNode.insertBefore(msg, form.nextSibling);
      outside = true;
    }
    var label = button.textContent;

    function fail(text) {
      msg.textContent = text;
      msg.className = 'beta-msg err';
      button.disabled = false;
      button.textContent = label;
      input.focus();
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = input.value.trim();
      msg.className = 'beta-msg';
      msg.textContent = '';
      if (!EMAIL_RE.test(email)) { fail('Enter a valid email address.'); return; }

      button.disabled = true;
      button.textContent = 'Sending...';
      var utms = allowed() ? readStored() : {};
      if (!Object.keys(utms).length) utms = UTMS;
      var context = { pageUri: pageUriWithUtms(utms), pageName: document.title };
      var t = hutk();
      if (t) context.hutk = t;

      var fields = [{ objectTypeId: '0-1', name: 'email', value: email }];
      // Application fields (beta page): first and last name (required on /beta), company, call recorder.
      var extra = ['firstname', 'lastname', 'company', 'call_recorder'];
      for (var x = 0; x < extra.length; x++) {
        var el = form.querySelector('[name="' + extra[x] + '"]');
        if (!el) continue;
        var val = String(el.value || '').trim();
        if (!val) { if (!el.required) continue; fail('Please fill in every field.'); el.focus(); return; }
        fields.push({ objectTypeId: '0-1', name: extra[x], value: val.slice(0, 200) });
      }

      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: fields, context: context })
      }).then(function (res) {
        if (!res.ok) throw new Error('HubSpot ' + res.status);
        if (window.va) window.va('event', { name: 'beta_signup' });
        // Confirmation email (server decides if sending is on). Never blocks the redirect for long.
        var fn = form.querySelector('[name="firstname"]');
        var confirm = fetch('/api/beta-confirm', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email, firstname: fn ? fn.value.trim() : '' }), keepalive: true }).catch(function () {});
        var to = form.getAttribute('data-redirect');
        if (to) { Promise.race([confirm, new Promise(function (r) { setTimeout(r, 2500); })]).then(function () { window.location.href = to; }); return; }
        if (outside) {
          form.style.display = 'none';
          msg.className = 'beta-msg ok';
          msg.textContent = 'You\'re on the list. We\'ll email you when your seat opens.';
          return;
        }
        form.innerHTML = '<p class="beta-msg ok" role="status">You\'re on the list. We\'ll email you when your seat opens.</p>';
      }).catch(function () {
        fail('That did not go through. Please try again in a moment.');
      });
    });
  }

  function init() {
    var forms = document.querySelectorAll('form.beta-form');
    for (var i = 0; i < forms.length; i++) bind(forms[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

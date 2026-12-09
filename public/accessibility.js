/* Local display preferences for the public site. No telemetry or third-party dependencies. */
(() => {
  'use strict';
  if (document.getElementById('pl-access')) return;
  const root = document.documentElement;
  const main = document.querySelector('main');
  const nav = document.querySelector('#topnav .in, #nav .in');
  if (!main || !nav) return;

  const key = 'pl_accessibility_v1';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 1400px) and (min-height: 420px)');
  const defaults = { size: 100, contrast: false, links: false, spacing: false, motion: false };
  function readSettings() {
    const clean = { ...defaults };
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (saved && [100, 125, 150].includes(saved.size)) clean.size = saved.size;
      for (const name of ['contrast','links','spacing','motion']) clean[name] = saved?.[name] === true;
    } catch { /* Use defaults when storage is unavailable. */ }
    return clean;
  }
  let settings = readSettings();
  if (!main.id) main.id = 'main-content';
  if (!main.hasAttribute('tabindex')) main.tabIndex = -1;
  let skip = document.querySelector('a.pv-skip, a.pl-skip');
  if (!skip) {
    skip = document.createElement('a');
    skip.textContent = 'Skip to main content';
    skip.href = '#' + main.id;
    document.body.prepend(skip);
  }
  skip.classList.add('pl-skip');
  skip.addEventListener('click', () => main.focus({preventScroll:true}));

  const access = document.createElement('button');
  access.type = 'button';
  access.id = 'pl-access';
  access.title = 'Accessibility';
  access.setAttribute('aria-label','Accessibility');
  access.setAttribute('aria-haspopup','dialog');
  access.setAttribute('aria-controls','pl-display');
  const icon = paths => '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + paths + '</svg>';
  const person = icon('<circle cx="12" cy="4.5" r="2.2"/><path d="M3 8l9 2 9-2M12 10v4m-4 7 4-7 4 7"/>');
  access.innerHTML = person + '<span>Accessibility</span>';
  const brand = nav.querySelector('.brand');
  if (brand && !brand.hasAttribute('aria-label')) brand.setAttribute('aria-label','ProvenLoop home');
  function place() {
    const focused = document.activeElement === access;
    if (wide.matches) skip.after(access);
    else nav.insertBefore(access, nav.querySelector('#nhamb'));
    if (focused) access.focus({preventScroll:true});
  }
  place();
  wide.addEventListener('change',place);

  const panel = document.createElement('dialog');
  panel.id = 'pl-display';
  panel.setAttribute('aria-labelledby','pl-display-title');
  const switches = [
    ['contrast','Higher contrast','<circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 1 0 18z"/>'],
    ['links','Underline links','<path d="M9 15l6-6m-8 3-1 1a4 4 0 0 0 6 6l1-1m-2-12 1-1a4 4 0 0 1 6 6l-1 1M4 22h16"/>'],
    ['spacing','More line spacing','<path d="M5 4v16M2 7l3-3 3 3M2 17l3 3 3-3m4-11h10M12 12h8m-8 6h10"/>'],
    ['motion','Reduce motion','<path d="M2 7h8m-6 5h4m-7 5h9"/><circle cx="16" cy="12" r="6"/><path d="M15 10v4m3-4v4"/>']
  ];
  panel.innerHTML = `
    <div class="pla-heading">
      <span class="pla-symbol">${person}</span><h2 id="pl-display-title">Accessibility</h2>
      <button type="button" id="pla-close" aria-label="Close accessibility settings" autofocus>${icon('<path d="m6 6 12 12M6 18 18 6"/>')}</button>
    </div>
    <div class="pla-body">
      <p id="pla-note">Changes apply across this website on this browser.</p>
      <fieldset><legend>Reading text size</legend>
        <div class="pla-sizes">${[100,125,150].map(size => `
          <label><input type="radio" name="pl-size" value="${size}"><span>${size}%</span></label>`).join('')}
        </div>
      </fieldset>
      <div class="pla-options">${switches.map(([name,label,svg]) => `
        <label>${icon(svg)}<span>${label}</span><input type="checkbox" role="switch" id="pla-${name}"></label>`).join('')}
      </div>
      <p id="pla-system" hidden>Reduced motion is on in your device settings.</p>
      <p id="pla-status" role="status"></p>
    </div>
    <div class="pla-actions"><button type="button" id="pla-reset">Reset settings</button>
      <button type="button" id="pla-done">Done</button></div>`;
  document.body.append(panel);
  const find = id => panel.querySelector('#pla-' + id);
  const sizes = [...panel.querySelectorAll('input[type="radio"]')];
  const status = find('status');
  // Site typography uses px and clamp(). Measure unscaled copy once per layout
  // change, then size each text run from its own baseline to avoid compounding.
  const reading = 'p, li, blockquote, dd, dt, figcaption, td, th, summary, small, .sub, .lead, .lede, .md, .desc, .fs-desc, .fs-lede';
  let scaled = [], appliedSize = 100;
  function sizeText(force = false) {
    if (!force && appliedSize === settings.size) return;
    appliedSize = settings.size;
    for (const el of scaled) el.style.removeProperty('--pl-reading-size');
    scaled = [];
    if (settings.size === 100) return;
    const items = [...main.querySelectorAll(reading)].filter(el => !el.closest('nav, [aria-hidden="true"]'));
    const sizes = items.map(el => parseFloat(getComputedStyle(el).fontSize));
    items.forEach((el,i) => {
      if (sizes[i] > 0) {
        el.style.setProperty('--pl-reading-size', (sizes[i] * settings.size / 100) + 'px');
        scaled.push(el);
      }
    });
  }
  let width = innerWidth, scheduled;
  window.addEventListener('resize', () => {
    if (width === innerWidth) return;
    width = innerWidth;
    clearTimeout(scheduled);
    if (settings.size !== 100) scheduled = setTimeout(() => sizeText(true),120);
  });
  function apply() {
    const reduced = settings.motion || motion.matches;
    for (const [name] of switches) {
      const on = name === 'motion' ? reduced : settings[name];
      root.toggleAttribute('data-pl-' + name,on);
      find(name).checked = on;
    }
    find('motion').disabled = motion.matches;
    find('system').hidden = !motion.matches;
    for (const radio of sizes) radio.checked = +radio.value === settings.size;
    sizeText();
    if (reduced) {
      const film = document.querySelector('iframe[src*="principal-spotlight"]');
      if (location.origin !== 'null') film?.contentWindow?.postMessage('pl:pause-spotlight',location.origin);
    }
  }
  function save(reset) {
    apply();
    try {
      if (reset) localStorage.removeItem(key);
      else localStorage.setItem(key,JSON.stringify(settings));
      status.textContent = reset ? 'Website settings reset.' : '';
    } catch {
      status.textContent = 'Your browser only allows changes on this page.';
    }
  }
  panel.addEventListener('change', event => {
    const control = event.target;
    if (control.name === 'pl-size') settings.size = +control.value;
    else if (control.type === 'checkbox') settings[control.id.slice(4)] = control.checked;
    else return;
    save(false);
  });
  find('reset').addEventListener('click', () => { settings = {...defaults}; save(true); });
  access.addEventListener('click', () => {
    if (panel.open) return;
    const menu = nav.querySelector('#nhamb[aria-expanded="true"]');
    if (menu) menu.click();
    panel.showModal();
    root.classList.add('pl-dialog-open');
    find('close').focus({preventScroll:true});
  });
  for (const id of ['close','done']) find(id).addEventListener('click', () => panel.close());
  panel.addEventListener('click', event => {
    if (event.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) panel.close();
  });
  panel.addEventListener('close', () => {
    root.classList.remove('pl-dialog-open');
    access.focus({preventScroll:true});
  });
  motion.addEventListener('change',apply);
  function sync() {settings = readSettings(); apply();}
  window.addEventListener('storage',e => {if (e.key === key || e.key === null) sync();});
  window.addEventListener('pageshow',e => {if (e.persisted) sync();});
  apply();
})();

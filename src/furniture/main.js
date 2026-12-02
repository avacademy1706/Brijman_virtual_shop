// The furniture shop: a catalogue of ten flat-pack pieces, a 3D page for each, an animated step-by-step assembly
// guide, a bag, and "View in your room" (AR). Pages are addressed by the hash, so Back works:
//   #/            the catalogue
//   #/p/<id>      a piece in 3D
//   #/p/<id>/guide/<n>  assembly step n (1-based)
import '../styles/fonts.css';
import './furniture.css';

import {
  PRODUCTS,
  byId,
  CATEGORIES,
  FINISHES,
  FITTINGS,
  dimsLabel,
  fittingsTotal,
  partsList,
  money,
} from './catalogue.js';
import { createViewer, renderThumb } from './viewer.js';
import { arSupport, startWebXR, openQuickLook, startCameraPreview } from './ar.js';

const BAG_KEY = 'furniture-bag-v1';
const $ = (s) => document.querySelector(s);
const svg = (body) =>
  '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  body +
  '</svg>';
const ICONS = {
  logo: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="4" y="22" width="32" height="6" rx="2" fill="#c9a477"/><rect x="7" y="28" width="4" height="9" rx="1.5" fill="#6e4b33"/><rect x="29" y="28" width="4" height="9" rx="1.5" fill="#6e4b33"/><path d="M12 18l8-12 8 12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20" cy="6" r="2.6" fill="#e08a3c"/></svg>',
  bag: svg('<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  next: svg('<path d="M9 5l7 7-7 7"/>'),
  play: svg('<path d="M8 5.5v13l11-6.5z"/>'),
  pause: svg('<path d="M8 5v14M16 5v14"/>'),
  replay: svg('<path d="M4 12a8 8 0 1 0 2.3-5.6"/><path d="M4 4v4h4"/>'),
  turn: svg('<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v4h-4"/>'),
  explode: svg('<path d="M12 3v5M12 16v5M3 12h5M16 12h5"/><rect x="9" y="9" width="6" height="6" rx="1"/>'),
  ar: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>'),
  steps: svg('<path d="M4 6h16M4 12h10M4 18h6"/>'),
  clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  people: svg(
    '<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 19a4.5 4.5 0 0 1 5-4.4"/>',
  ),
  ruler: svg('<path d="M3.5 15.5 15.5 3.5l5 5-12 12z"/><path d="m7 12 1.6 1.6M9.5 9.5l2.4 2.4M12 7l1.6 1.6"/>'),
  tool: svg('<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3z"/><path d="M14.5 6.5 17 4"/>'),
  check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
  minus: svg('<path d="M6 12h12"/>'),
  plus: svg('<path d="M12 6v12M6 12h12"/>'),
};

/* ---------- small helpers ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k);
  return e;
}
const ic = (name) => h('span', { class: 'ic', 'aria-hidden': 'true', html: ICONS[name] });
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {
      /* storage unavailable */
    }
  },
};
document.querySelectorAll('[data-icon]').forEach((n) => (n.innerHTML = ICONS[n.dataset.icon]));
let toastT = 0;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => (t.hidden = true), 3200);
}

/* ---------- state ---------- */
const S = {
  filter: 'All',
  finish: store.get('furniture-finish', {}), // product id -> finish id (a display choice, nothing personal)
  bag: (store.get(BAG_KEY, []) || []).filter((l) => l && byId[l.pid]),
  playing: false,
  playT: 0,
  viewer: null,
  ar: null,
};
const finishOf = (p) => S.finish[p.id] || 'oak';

/* ---------- AR availability (decides the button's wording) ---------- */
arSupport().then((s) => {
  S.ar = s;
  // iPhone and iPad: load the USDZ converter now, so AR Quick Look opens at once when the button is tapped
  if (s.quickLook) import('three/addons/exporters/USDZExporter.js').catch(() => {});
  const b = document.querySelector('#ar-btn span:last-child');
  if (b) b.textContent = arLabel();
});
const arLabel = () => (S.ar && (S.ar.webxr || S.ar.quickLook) ? 'View in your room (AR)' : 'Preview in your room');

/* ---------- catalogue ---------- */
const thumbs = new Map();
function thumbFor(p) {
  const key = p.id + ':' + finishOf(p);
  if (!thumbs.has(key)) thumbs.set(key, renderThumb(p, finishOf(p)));
  return thumbs.get(key);
}
function drawChips() {
  $('#chips').replaceChildren(
    ...CATEGORIES.map((c) =>
      h(
        'button',
        {
          class: 'fu-chip',
          type: 'button',
          role: 'radio',
          'aria-checked': c === S.filter ? 'true' : 'false',
          onclick: () => {
            S.filter = c;
            drawChips();
            drawGrid();
          },
        },
        c === 'All' ? 'All pieces' : c,
      ),
    ),
  );
}
function drawGrid() {
  const list = PRODUCTS.filter((p) => S.filter === 'All' || p.category === S.filter);
  $('#grid').replaceChildren(
    ...list.map((p) => {
      const img = h('img', { alt: '', width: 480, height: 360, loading: 'lazy', decoding: 'async' });
      // drawn one at a time when the browser is idle, so the page stays responsive
      queueThumb(p, img);
      return h(
        'li',
        { class: 'fu-card' },
        h('div', { class: 'fu-card-art' }, img),
        h(
          'div',
          { class: 'fu-card-body' },
          h('p', { class: 'fu-card-cat' }, p.category),
          h('h2', { class: 'fu-card-title' }, h('a', { class: 'fu-card-link', href: '#/p/' + p.id }, p.name)),
          h('p', { class: 'fu-card-price' }, money(p.price)),
          h(
            'ul',
            { class: 'fu-facts', 'aria-label': 'At a glance' },
            h('li', null, ic('ruler'), dimsLabel(p)),
            h('li', null, ic('steps'), p.steps.length + ' steps'),
            h('li', null, ic('clock'), p.time + ' min'),
          ),
        ),
      );
    }),
  );
}
const thumbQueue = [];
let thumbBusy = false;
function queueThumb(p, img) {
  const key = p.id + ':' + finishOf(p);
  if (thumbs.has(key)) {
    img.src = thumbs.get(key);
    return;
  }
  thumbQueue.push([p, img]);
  if (!thumbBusy) pumpThumbs();
}
function pumpThumbs() {
  thumbBusy = thumbQueue.length > 0;
  if (!thumbBusy) return;
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 30));
  idle(() => {
    const [p, img] = thumbQueue.shift();
    try {
      img.src = thumbFor(p);
    } catch (e) {
      img.closest('.fu-card-art').classList.add('no-3d');
    }
    pumpThumbs();
  });
}

/* ---------- studio: one viewer shared by the piece page and the guide ---------- */
function viewer() {
  if (!S.viewer) {
    S.viewer = createViewer($('#canvas'), {
      onStepDone: (i) => {
        if (!S.playing) return;
        const p = current();
        if (!p) return;
        if (i + 1 < p.steps.length) S.playT = setTimeout(() => go('#/p/' + p.id + '/guide/' + (i + 2)), 900);
        else setPlaying(false);
      },
    });
  }
  return S.viewer;
}
let shownId = null;
function current() {
  return byId[shownId];
}
function showProduct(p) {
  const v = viewer();
  if (shownId !== p.id) {
    v.setProduct(p, finishOf(p));
    shownId = p.id;
  }
}

function toolButton(icon, label, pressed, onclick) {
  const b = h(
    'button',
    {
      class: 'fu-tool',
      type: 'button',
      'aria-label': label,
      title: label,
      'aria-pressed': pressed == null ? null : String(pressed),
    },
    ic(icon),
  );
  b.addEventListener('click', onclick);
  return b;
}
function drawTools(mode) {
  const v = viewer();
  const tools = [
    toolButton('turn', 'Turn slowly', v.rotating, (e) => {
      v.setRotate(!v.rotating);
      e.currentTarget.setAttribute('aria-pressed', String(v.rotating));
    }),
  ];
  if (mode === 'product') {
    let exploded = false;
    tools.push(
      toolButton('explode', 'Exploded view', false, (e) => {
        exploded = !exploded;
        v.setExploded(exploded);
        e.currentTarget.setAttribute('aria-pressed', String(exploded));
      }),
    );
  }
  $('#stage-tools').replaceChildren(...tools);
}

function finishPicker(p) {
  return h(
    'div',
    { class: 'fu-finishes', role: 'radiogroup', 'aria-label': 'Finish' },
    FINISHES.map((f) =>
      h('button', {
        class: 'fu-swatch',
        type: 'button',
        role: 'radio',
        'aria-checked': f.id === finishOf(p) ? 'true' : 'false',
        'aria-label': f.n,
        title: f.n,
        style: '--sw:' + f.c,
        onclick: () => {
          S.finish[p.id] = f.id;
          store.set('furniture-finish', S.finish);
          viewer().setFinish(f.id);
          renderPanelProduct(p);
        },
      }),
    ),
    h('span', { class: 'fu-finish-name' }, (FINISHES.find((f) => f.id === finishOf(p)) || FINISHES[0]).n),
  );
}

function renderPanelProduct(p) {
  const fit = fittingsTotal(p);
  $('#panel').replaceChildren(
    h('a', { class: 'fu-backlink', href: '#/' }, ic('back'), 'All furniture'),
    h('p', { class: 'fu-eyebrow' }, p.category),
    h('h1', { class: 'fu-title' }, p.name),
    h('p', { class: 'fu-price' }, money(p.price)),
    h('p', { class: 'fu-blurb' }, p.blurb),
    h(
      'ul',
      { class: 'fu-facts fu-facts-big' },
      h('li', null, ic('ruler'), dimsLabel(p) + ' (W × H × D)'),
      h('li', null, ic('clock'), 'About ' + p.time + ' min to assemble'),
      h('li', null, ic('people'), p.people === 1 ? 'One person' : p.people + ' people recommended'),
    ),
    h('div', { class: 'fu-row' }, h('span', { class: 'fu-label' }, 'Finish'), finishPicker(p)),
    h(
      'div',
      { class: 'fu-actions' },
      h(
        'a',
        { class: 'fu-btn primary', href: '#/p/' + p.id + '/guide/1' },
        ic('steps'),
        h('span', null, 'Assembly guide · ' + p.steps.length + ' steps'),
      ),
      h(
        'button',
        { class: 'fu-btn', type: 'button', id: 'ar-btn', onclick: () => openAR(p) },
        ic('ar'),
        h('span', null, arLabel()),
      ),
      h(
        'button',
        { class: 'fu-btn', type: 'button', onclick: () => addToBag(p) },
        ic('bag'),
        h('span', null, 'Add to bag'),
      ),
    ),
    h(
      'details',
      { class: 'fu-box', open: true },
      h('summary', null, 'In the box'),
      h(
        'ul',
        { class: 'fu-list' },
        partsList(p).map((x) => h('li', null, h('span', null, x.name), h('b', null, '× ' + x.n))),
      ),
      h(
        'ul',
        { class: 'fu-list' },
        Object.entries(fit).map(([k, n]) =>
          h('li', null, h('span', null, FITTINGS[k] + (n > 1 ? 's' : '')), h('b', null, '× ' + n)),
        ),
      ),
    ),
    h(
      'details',
      { class: 'fu-box' },
      h('summary', null, 'Tools you need'),
      h(
        'ul',
        { class: 'fu-list' },
        p.tools.map((t) => h('li', null, ic('tool'), h('span', null, t))),
      ),
    ),
  );
}

function renderPanelGuide(p, i) {
  const s = p.steps[i];
  const last = i === p.steps.length - 1;
  const names = s.parts.map((id) => p.parts.find((x) => x.id === id).name.replace(/\s+\d+$/, ''));
  const counted = [...names.reduce((m, n) => m.set(n, (m.get(n) || 0) + 1), new Map())];
  $('#panel').replaceChildren(
    h('a', { class: 'fu-backlink', href: '#/p/' + p.id }, ic('back'), p.name),
    h('p', { class: 'fu-eyebrow' }, 'Step ' + (i + 1) + ' of ' + p.steps.length),
    h(
      'ol',
      { class: 'fu-dots', 'aria-label': 'Steps' },
      p.steps.map((st, k) =>
        h(
          'li',
          null,
          h('a', {
            href: '#/p/' + p.id + '/guide/' + (k + 1),
            class: k < i ? 'done' : k === i ? 'now' : '',
            'aria-label': 'Step ' + (k + 1) + ': ' + st.title,
            'aria-current': k === i ? 'step' : null,
          }),
        ),
      ),
    ),
    h('h1', { class: 'fu-title fu-step-title' }, s.title),
    h('p', { class: 'fu-step-text' }, s.text),
    counted.length
      ? h(
          'div',
          { class: 'fu-row' },
          h('span', { class: 'fu-label' }, 'Parts'),
          h(
            'ul',
            { class: 'fu-tags' },
            counted.map(([n, c]) => h('li', null, n + (c > 1 ? ' × ' + c : ''))),
          ),
        )
      : null,
    s.fix.length
      ? h(
          'div',
          { class: 'fu-row' },
          h('span', { class: 'fu-label' }, 'Fittings'),
          h(
            'ul',
            { class: 'fu-tags fu-tags-fit' },
            s.fix.map((f) => h('li', null, FITTINGS[f.kind] + ' × ' + f.n)),
          ),
        )
      : null,
    h(
      'div',
      { class: 'fu-stepnav' },
      h(
        'a',
        {
          class: 'fu-btn',
          href: i > 0 ? '#/p/' + p.id + '/guide/' + i : '#/p/' + p.id,
          'aria-label': i > 0 ? 'Previous step' : 'Back to the piece',
        },
        ic('back'),
        h('span', null, i > 0 ? 'Back' : 'Piece'),
      ),
      h(
        'button',
        {
          class: 'fu-btn',
          type: 'button',
          'aria-label': 'Play the step again',
          onclick: () => viewer().setStep(i, true),
        },
        ic('replay'),
      ),
      h(
        'button',
        {
          class: 'fu-btn',
          type: 'button',
          id: 'play-btn',
          'aria-pressed': String(S.playing),
          'aria-label': S.playing ? 'Stop playing' : 'Play every step',
          onclick: () => setPlaying(!S.playing, p, i),
        },
        ic(S.playing ? 'pause' : 'play'),
      ),
      last
        ? h('a', { class: 'fu-btn primary', href: '#/p/' + p.id + '/done' }, h('span', null, 'Finish'), ic('check'))
        : h(
            'a',
            { class: 'fu-btn primary', href: '#/p/' + p.id + '/guide/' + (i + 2), 'aria-label': 'Next step' },
            h('span', null, 'Next'),
            ic('next'),
          ),
    ),
  );
}

function renderPanelDone(p) {
  $('#panel').replaceChildren(
    h('a', { class: 'fu-backlink', href: '#/p/' + p.id }, ic('back'), p.name),
    h('p', { class: 'fu-eyebrow' }, 'All ' + p.steps.length + ' steps done'),
    h('h1', { class: 'fu-title' }, 'Your ' + p.name.split(' ').slice(1).join(' ').toLowerCase() + ' is ready'),
    h('p', { class: 'fu-blurb' }, 'Check every bolt once more after a week of use: wood settles a little.'),
    h(
      'div',
      { class: 'fu-actions' },
      h(
        'button',
        { class: 'fu-btn primary', type: 'button', id: 'ar-btn', onclick: () => openAR(p) },
        ic('ar'),
        h('span', null, arLabel()),
      ),
      h(
        'a',
        { class: 'fu-btn', href: '#/p/' + p.id + '/guide/1' },
        ic('replay'),
        h('span', null, 'Watch the guide again'),
      ),
      h(
        'button',
        { class: 'fu-btn', type: 'button', onclick: () => addToBag(p) },
        ic('bag'),
        h('span', null, 'Add to bag'),
      ),
    ),
  );
}

function setPlaying(on, p, i) {
  S.playing = on;
  clearTimeout(S.playT);
  const b = $('#play-btn');
  if (b) {
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Stop playing' : 'Play every step');
    b.replaceChildren(ic(on ? 'pause' : 'play'));
  }
  if (on && p) viewer().setStep(i, true); // starts from this step; each finished step moves on to the next
}

/* ---------- AR ---------- */
async function openAR(p) {
  const v = viewer();
  if (shownId !== p.id) showProduct(p);
  const model = v.assembledClone();
  const s = S.ar || (await arSupport());
  try {
    if (s.webxr) await startWebXR(model, p.name);
    else if (s.quickLook) {
      toast('Opening the AR viewer…');
      await openQuickLook(model);
    } else await startCameraPreview(model, p.name);
  } catch (e) {
    console.warn(e);
    toast('AR could not start on this device. Showing a camera preview instead.');
    await startCameraPreview(v.assembledClone(), p.name).catch(() => toast('The camera is not available here.'));
  }
}

/* ---------- bag (saved: piece, finish and quantity only) ---------- */
function saveBag() {
  store.set(BAG_KEY, S.bag);
  const n = S.bag.reduce((a, l) => a + l.qty, 0);
  $('#bag-n').hidden = !n;
  $('#bag-n').textContent = n;
  $('#bag-btn').setAttribute('aria-label', n ? 'Your bag, ' + n + (n === 1 ? ' item' : ' items') : 'Your bag, empty');
}
function addToBag(p) {
  const f = finishOf(p);
  const line = S.bag.find((l) => l.pid === p.id && l.finish === f);
  if (line) line.qty = Math.min(9, line.qty + 1);
  else S.bag.push({ pid: p.id, finish: f, qty: 1 });
  saveBag();
  toast(p.name + ' added to your bag');
}
function openBag() {
  const sheet = $('#bag-sheet');
  const total = S.bag.reduce((a, l) => a + byId[l.pid].price * l.qty, 0);
  const close = () => {
    sheet.hidden = true;
    document.removeEventListener('keydown', onKey);
    $('#bag-btn').focus();
  };
  const onKey = (e) => e.key === 'Escape' && close();
  sheet.replaceChildren(
    h(
      'div',
      { class: 'fu-sheet-card' },
      h(
        'div',
        { class: 'fu-sheet-head' },
        h('h2', { id: 'bag-title' }, 'Your bag'),
        h('button', { class: 'fu-tool', type: 'button', 'aria-label': 'Close', onclick: close }, ic('close')),
      ),
      S.bag.length
        ? h(
            'ul',
            { class: 'fu-bag-list' },
            S.bag.map((l) => {
              const p = byId[l.pid];
              const qty = (d) => () => {
                l.qty = Math.max(0, Math.min(9, l.qty + d));
                if (!l.qty) S.bag = S.bag.filter((x) => x !== l);
                saveBag();
                openBag();
              };
              return h(
                'li',
                null,
                h(
                  'div',
                  null,
                  h('b', null, p.name),
                  h('span', null, (FINISHES.find((f) => f.id === l.finish) || FINISHES[0]).n),
                ),
                h(
                  'div',
                  { class: 'fu-qty' },
                  h('button', { type: 'button', 'aria-label': 'One fewer', onclick: qty(-1) }, ic('minus')),
                  h('span', null, String(l.qty)),
                  h('button', { type: 'button', 'aria-label': 'One more', onclick: qty(1) }, ic('plus')),
                ),
                h('b', { class: 'fu-line-price' }, money(p.price * l.qty)),
              );
            }),
          )
        : h('p', { class: 'fu-empty' }, 'Your bag is empty.'),
      S.bag.length
        ? h(
            'div',
            { class: 'fu-sheet-foot' },
            h('p', null, 'Total ', h('b', null, money(total))),
            h(
              'button',
              {
                class: 'fu-btn primary',
                type: 'button',
                onclick: () => {
                  S.bag = [];
                  saveBag();
                  close();
                  toast('Demo order placed. No payment was taken.');
                },
              },
              h('span', null, 'Place demo order'),
            ),
          )
        : null,
    ),
  );
  sheet.hidden = false;
  document.addEventListener('keydown', onKey);
  sheet.onclick = (e) => e.target === sheet && close();
  setTimeout(() => sheet.querySelector('button')?.focus(), 30);
}
$('#bag-btn').addEventListener('click', openBag);

/* ---------- routing ---------- */
function go(hash) {
  if (location.hash !== hash) location.hash = hash;
}
function route() {
  const m = location.hash.match(/^#\/p\/([a-z0-9]+)(?:\/(guide)\/(\d+)|\/(done))?$/);
  const p = m && byId[m[1]];
  if (!p) {
    setPlaying(false);
    $('#studio').hidden = true;
    $('#cat').hidden = false;
    document.title = 'Assemble · Flat-pack Furniture';
    return;
  }
  $('#cat').hidden = true;
  $('#studio').hidden = false;
  try {
    showProduct(p);
  } catch (e) {
    console.warn(e);
    $('#studio').classList.add('no-3d');
  }
  const v = S.viewer;
  if (m[2]) {
    const i = Math.max(0, Math.min(p.steps.length - 1, +m[3] - 1));
    document.title = p.name + ' · Step ' + (i + 1) + ' · Assemble';
    if (v) v.setStep(i, true);
    drawTools('guide');
    renderPanelGuide(p, i);
  } else if (m[4]) {
    setPlaying(false);
    document.title = p.name + ' · Assembled · Assemble';
    if (v) v.showAssembled();
    drawTools('product');
    renderPanelDone(p);
  } else {
    setPlaying(false);
    document.title = p.name + ' · Assemble';
    if (v) v.showAssembled();
    drawTools('product');
    renderPanelProduct(p);
  }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
// arrow keys move through the steps
document.addEventListener('keydown', (e) => {
  const m = location.hash.match(/^#\/p\/([a-z0-9]+)\/guide\/(\d+)$/);
  if (!m || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  const p = byId[m[1]],
    n = +m[2];
  if (e.key === 'ArrowRight') go(n < p.steps.length ? '#/p/' + p.id + '/guide/' + (n + 1) : '#/p/' + p.id + '/done');
  if (e.key === 'ArrowLeft') go(n > 1 ? '#/p/' + p.id + '/guide/' + (n - 1) : '#/p/' + p.id);
});

drawChips();
drawGrid();
saveBag();
route();

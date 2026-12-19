/*
 * The desktop's behavior. Every window, view, menu and tab is HTML that the
 * page arrives with (src/components/Desktop.astro). This script attaches
 * behavior to it and keeps it in step: it shows and hides, reorders, and
 * updates text and attributes. A view that is not in the page is read from
 * its own address. Drawings are lists of shapes (./shared) that Astro and
 * this script render into the same SVG elements.
 */
import { drawShapes } from './shared/shapes';
import { diagram, figureDefaults, figureDownload, figureNumbers, paramLabel } from './shared/figures';
import { labDownload, plotLab } from './shared/labs';
import { scopeFrame, waveFrame } from './shared/scope';
import { grooveInfo, grooveUsed, mountGroove, stopGroove, stepGroovePattern, toggleGroove } from '../soundlab/ui';
import { appFor, initialOrder, parentView as sectionsParent, sections as sections6, startOpen, viewTitles as menus } from './shared/desk';

const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  main = $('main');
const SOURCE = (await import(/* @vite-ignore */ main.dataset.source)).default;
const DATA = SOURCE.data,
  IMAGES = SOURCE.images;
const { posts: P, pics: T, category: C } = DATA;
const URLs = SOURCE.links;
const bound = (x, lo, hi) => Math.max(lo, Math.min(x, hi)),
  pad = (n) => String(n).padStart(2, '0');
const hash = (name) => 'kk-' + name;
const recall = (name, d) => {
  try {
    return JSON.parse(localStorage.getItem(hash(name))) ?? d;
  } catch {
    return d;
  }
};
const remember = (n, v) => {
  try {
    localStorage.setItem(hash(n), JSON.stringify(v));
  } catch {}
};
let saved = new Set(recall('saved', [])),
  size = recall('text', 20),
  idx = 0,
  query = '',
  category = 'All',
  sort = 'Recent';
const film = SOURCE.order;
const tags = ['All', ...C, 'Bookmarks'];
const report = (e) => {
  const m = $('#status');
  m.textContent = e;
  clearTimeout(report.timer);
  report.timer = setTimeout(() => (m.textContent = ''), 2100);
};
const foldSearch8 = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘']/g, '')
    .trim()
    .toLowerCase();
// A text node that follows an element (a label after its icon).
const setTail = (el, text) => {
  const last = el.lastChild;
  if (last?.nodeType === Node.TEXT_NODE) last.data = text;
  else el.append(text);
};

/* Addresses */
// Every view has a real address. src/desktop/routes.ts builds them, with a page for each.
const pathOf = (code) => SOURCE.routes[code] || '/';
const routeAt = Object.fromEntries(Object.entries(SOURCE.routes).map(([code, path]) => [path, code]));
const here = () => location.pathname.replace(/\/?$/, '/');
let followingURL = false;
function writePath(replace = false) {
  if (followingURL) return;
  const target = route ? pathOf(route) : '/';
  if (target === here()) return;
  try {
    history[replace ? 'replaceState' : 'pushState'](null, '', target);
  } catch {}
}
function loadPath() {
  const code = routeAt[here()];
  if (!code && here() !== '/') return;
  followingURL = true;
  try {
    if (!code) {
      for (const w of apps) if (!w.hidden && previewOf(w)) shrinkApp(w);
      if (overlay()) {
        tuckApps(null);
        paintLayers();
      }
      return;
    }
    if (code === route && pageVisible()) {
      front(pageWin);
      return;
    }
    if (pageWin === instance(code) && trail.length && trail.at(-1)[0] === code) {
      front(pageWin);
      goBack();
    } else return openPage(code, true);
  } finally {
    followingURL = false;
  }
}

/* Views. Each view is the element its address renders in its app window. The
   page brings one; the others are read from their pages the first time they
   open, and kept, so a view keeps its searches and its place. */
const nodeKey = (code) => (code === 'bookmarks' ? 'archive' : code);
const viewNodes = new Map(),
  loading = new Map();
function loadView(code) {
  const key = nodeKey(code);
  if (viewNodes.has(key)) return Promise.resolve(viewNodes.get(key));
  if (!loading.has(key))
    loading.set(
      key,
      fetch(pathOf(code))
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.text();
        })
        .then((html) => {
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const view = doc.querySelector('#app-' + appFor(code) + ' .content > *');
          if (!view) throw new Error('No view at ' + pathOf(code));
          if (!viewNodes.has(key)) viewNodes.set(key, document.adoptNode(view));
          return viewNodes.get(key);
        })
        .finally(() => loading.delete(key)),
    );
  return loading.get(key);
}
const isView = (code) => !!code && code in SOURCE.routes;
const prefetch = (code) => isView(code) && loadView(code).catch(() => {});
let navToken = 0;
// Run `then` once the view is here; if it can't be read, go to its page.
function whenLoaded(code, then) {
  const token = navToken;
  return loadView(code).then(
    () => {
      if (token === navToken) return then();
    },
    () => {
      if (token === navToken) location.assign(pathOf(code));
    },
  );
}

/* Writing */
const collectionOf = () => $('#cat').selectedOptions[0]?.text ?? '';
function writingUpdate() {
  const results = $('#results');
  if (!results) return;
  const desired = category === 'Bookmarks' ? 'bookmarks' : 'archive';
  if ((route === 'archive' || route === 'bookmarks') && route !== desired) {
    route = desired;
    titlePage(menus[desired]);
    writePath(true);
  }
  $('#cat').value = category;
  $('#sort').value = sort;
  if ($('#filter').value !== query) $('#filter').value = query;
  const entries = [...results.querySelectorAll('.entry')];
  const shown = entries.filter((e) => {
    const i = +e.dataset.post;
    return (
      (category === 'All' || category === P[i].cat || (category === 'Bookmarks' && saved.has(i))) &&
      foldSearch8(P[i].title + ' ' + P[i].cat + ' ' + P[i].date).includes(foldSearch8(query))
    );
  });
  const at = (e) => +e.dataset.post;
  if (sort === 'Title') shown.sort((a, b) => P[at(a)].title.localeCompare(P[at(b)].title));
  else if (sort === 'Shortest') shown.sort((a, b) => P[at(a)].min - P[at(b)].min);
  else shown.sort((a, b) => at(a) - at(b));
  for (const e of entries) e.hidden = !shown.includes(e);
  const end = results.querySelector('.noMatch');
  for (const e of shown) results.insertBefore(e, end);
  results.dataset.topic = category;
  results.querySelector('.fileHead span').textContent = collectionOf();
  results.querySelector('.fileHead small').textContent = shown.length + (shown.length === 1 ? ' essay' : ' essays');
  const noBookmarks = category === 'Bookmarks' && !saved.size;
  results.querySelector('[data-empty="search"]').hidden = !!shown.length || noBookmarks;
  results.querySelector('[data-empty="bookmarks"]').hidden = !!shown.length || !noBookmarks;
  $$('.topicKey').forEach((b, i) => b.setAttribute('aria-pressed', String(tags[i] === category)));
}
function writingInit() {
  $('#filter').oninput = (e) => {
    query = e.target.value;
    writingUpdate();
    holder.scrollTop = 0;
  };
  $('#cat').onchange = (e) => {
    category = e.target.value;
    writingUpdate();
    holder.scrollTop = 0;
  };
  $('#sort').onchange = (e) => {
    sort = e.target.value;
    writingUpdate();
    holder.scrollTop = 0;
  };
  writingUpdate();
}
function readingInit() {
  const page = holder;
  page.onscroll = () => {
    const p = page.querySelector('.readingProgress');
    if (p)
      p.style.width =
        100 *
          Math.min(1, Math.max(0, page.scrollTop / Math.max(1, page.scrollHeight - page.clientHeight))) +
        '%';
  };
  page.querySelector('.words').style.fontSize = size + 'px';
  page.onscroll();
  typeControls8();
}
function typeControls8() {
  const less = $('.texttools [data-action="smaller"]'),
    more = $('.texttools [data-action="bigger"]');
  if (!less || !more) return;
  less.disabled = size <= 16;
  more.disabled = size >= 30;
  if ($('#app-archive .content').onscroll) $('#app-archive .content').onscroll();
}
// A star shows whether its essay is bookmarked, wherever it is.
function paintStar(b) {
  const i = +b.dataset.action.slice(5),
    on = saved.has(i);
  b.textContent = on ? '★' : '☆';
  b.title = (on ? 'Remove bookmark for ' : 'Bookmark ') + P[i].title;
  b.setAttribute('aria-label', b.title);
  b.setAttribute('aria-pressed', String(on));
}
const paintStars = (root) => root.querySelectorAll('[data-action^="save:"]').forEach(paintStar);

/* The address's parent view, and the way back */
function upTo(parent) {
  const index = trail.map((item) => item[0]).lastIndexOf(parent);
  if (index >= 0) {
    trail.length = index + 1;
    goBack();
    return;
  }
  trail = [];
  if (parent === 'archive' && category === 'Bookmarks') category = 'All';
  drawRoute(parent, true);
}
function returnToWriting(view) {
  const parent = [...trail].reverse().find(([name]) => name === 'archive' || name === 'bookmarks')?.[0];
  const back = view.querySelector('.texttools .sectionBack');
  back.dataset.action = 'section:' + (parent === 'bookmarks' ? 'bookmarks' : 'archive');
  back.textContent = '← ' + (parent === 'bookmarks' ? 'Bookmarks' : 'Writing');
}

/* Photography */
const photoDesc = SOURCE.descriptions;
let photoSequence = [...film],
  photoQuery = '',
  photoOrder = 'original',
  photoMode = 'grid';
const frameOf = (el) => +el.dataset.action.split(':')[1];
function paintGallery() {
  const q = foldSearch8(photoQuery),
    grid = $('#frames');
  if (!grid) return;
  const ids = film.filter((n) => foldSearch8(T[n] + ' ' + (photoDesc[T[n]] || '')).includes(q));
  if (photoOrder === 'title') ids.sort((a, b) => T[a].localeCompare(T[b]));
  photoSequence = ids;
  $('#photoCount').textContent = ids.length + ' ' + (ids.length === 1 ? 'frame' : 'frames');
  grid.setAttribute('class', 'contact ' + (photoMode === 'rows' ? 'photoRows' : ''));
  const links = new Map([...grid.querySelectorAll('.frameLink')].map((a) => [frameOf(a), a]));
  for (const [n, a] of links) a.hidden = !ids.includes(n);
  const end = grid.querySelector('.noMatch');
  for (const n of ids) grid.insertBefore(links.get(n), end);
  end.hidden = !!ids.length;
  $$('.photoMode button').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.action === 'photoView:' + photoMode)),
  );
}
function initGallery() {
  const field = $('#gallerySearch'),
    order = $('#photoSort');
  field.value = photoQuery;
  order.value = photoOrder;
  field.oninput = (e) => {
    photoQuery = e.target.value;
    paintGallery();
    holder.scrollTop = 0;
  };
  order.onchange = (e) => {
    photoOrder = e.target.value;
    paintGallery();
    holder.scrollTop = 0;
  };
  paintGallery();
}
// The film strip follows the contact sheet: its search, its order, seven frames around this one.
function syncPicture(view) {
  const n = film[idx];
  if (!photoSequence.includes(n)) photoSequence = [...film];
  const pos = photoSequence.indexOf(n),
    count = photoSequence.length,
    start = bound(pos - 3, 0, Math.max(0, count - 7));
  view.querySelector('.filmNum').textContent = pad(pos + 1) + ' / ' + pad(count);
  const strip = view.querySelector('.filmStrip');
  const cells = new Map([...strip.children].map((c) => [frameOf(c), c]));
  for (const c of cells.values()) c.hidden = true;
  photoSequence.forEach((id, i) => {
    const cell = cells.get(id);
    strip.append(cell);
    cell.hidden = i < start || i >= start + 7;
  });
  strip.hidden = count < 2;
  // With one frame the arrows give way to spacers that keep the title centered.
  for (const b of view.querySelectorAll('.caption > [data-action^="step:"]')) b.hidden = count < 2;
  for (const i of view.querySelectorAll('.caption > i')) i.hidden = count > 1;
  if (count > 1) {
    prefetch('picture:' + photoSequence[(pos + 1) % count]);
    prefetch('picture:' + photoSequence[(pos - 1 + count) % count]);
  }
}
function swipePhoto() {
  const target = $('.bigPhoto');
  let x, y;
  target.ontouchstart = (e) => {
    if (e.touches.length !== 1) {
      x = null;
      return;
    }
    x = e.touches[0].clientX;
    y = e.touches[0].clientY;
  };
  target.ontouchcancel = () => {
    x = null;
  };
  target.ontouchend = (e) => {
    if (x == null || e.touches?.length || !e.changedTouches.length || photoSequence.length < 2) return;
    const t = e.changedTouches[0],
      d = t.clientX - x;
    if (Math.abs(d) > 48 && Math.abs(d) > 1.4 * Math.abs(t.clientY - y)) advance(d > 0 ? -1 : 1);
    x = null;
  };
}

/* App routing and navigation */
let route = '',
  trail = [],
  holder;
function drawRoute(next, back = false) {
  ++navToken;
  if (!viewNodes.has(nodeKey(next))) {
    const w = pageWin;
    return whenLoaded(next, () => {
      if (pageWin === w && !w.hidden) drawRoute(next, back);
    });
  }
  const [name, v] = next.split(':'),
    id = Number(v);
  if (!back && route && route !== next) {
    if (sectionsParent[name])
      trail.push([
        route,
        holder.scrollTop,
        ...(pageWin.id === 'app-archive' ? [query, category, sort] : []),
      ]);
    else trail = [];
  }
  if (!back && name === 'bookmarks') {
    query = '';
    category = 'Bookmarks';
  }
  if (!back && name === 'archive' && category === 'Bookmarks') category = 'All';
  if (route.startsWith('figure:')) figures6.stop();
  if (name === 'volume' && (!back || !route.startsWith('volume:'))) shelfApp.choose(v, route);
  if (name === 'picture') idx = film.indexOf(id);
  const focused = document.activeElement,
    focusAction = focused && holder.contains(focused) ? focused.dataset?.action : '';
  const view = viewNodes.get(nodeKey(next));
  route = next;
  holder.onscroll = null;
  paintStars(view);
  if (holder.firstElementChild !== view) holder.replaceChildren(view);
  holder.scrollTop = 0;
  writePath(back);
  titlePage(menus[name]);
  afterPage(name, view);
  if (focusAction) {
    const control =
      back && ['figStep', 'step', 'turnbook', 'otherAlbum', 'frame'].includes(focusAction.split(':')[0])
        ? Array.from(holder.querySelectorAll('[data-action]')).find(
            (a) =>
              a.dataset.action === focusAction ||
              (a.getAttribute('aria-label') &&
                a.getAttribute('aria-label') === focused.getAttribute('aria-label')),
          )
        : null;
    (control || holder).focus({ preventScroll: true });
  }
}
function afterPage(view, node) {
  const id = Number(route.split(':')[1]);
  if (view === 'library') shelfApp.init();
  if (view === 'volume') shelfApp.place(node);
  if (view === 'gallery') initGallery();
  if (view === 'vinyl') initCrate();
  if (view === 'record') albumPlace(node, id);
  if (view === 'soundlab') mountGroove(node);
  if (view === 'figure') figures6.mount(id);
  if (view === 'experiment') labMount(id);
  if (view === 'archive' || view === 'bookmarks') writingInit();
  if (view === 'read') {
    returnToWriting(node);
    readingInit();
    prefetch('read:' + ((id + 1) % P.length));
  }
  if (view === 'picture') {
    syncPicture(node);
    swipePhoto();
  }
}
function goBack() {
  if (!trail.length) {
    const parent = sectionsParent[route.split(':')[0]];
    if (parent) return drawRoute(parent, true);
    const from = linkedFrom(pageWin);
    if (from) {
      pageWin.session.returnTo = null;
      front(from);
      syncPathToTop();
      return;
    }
    return closePage();
  }
  let [prev, y, q, c, s] = trail.pop();
  if (pageWin.id === 'app-archive' && c !== undefined) {
    query = q;
    category = c;
    sort = s;
  }
  drawRoute(prev, true);
  holder.scrollTop = y;
}
function advance(d) {
  let pos = (photoSequence.indexOf(film[idx]) + d + photoSequence.length) % photoSequence.length;
  drawRoute('picture:' + photoSequence[pos], true);
}
function navigate(a) {
  const [kind, v] = a.split(':'),
    i = Number(v);
  if (kind in menus) {
    if (a === 'archive' && route.startsWith('read:') && trail.at(-1)?.[0] === 'archive') {
      front(pageWin);
      return goBack();
    }
    return openPage(a);
  }
  if (kind === 'step') return advance(i);
  if (kind === 'copypost') {
    fetch(URLs.archive + '/' + P[i].slug + '/md')
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((md) => navigator.clipboard.writeText(md))
      .then(
        () => report('Post copied as Markdown'),
        () => report('Couldn’t copy the post'),
      );
    return;
  }
  if (kind === 'return') return goBack();
  if (kind === 'dismiss') return closePage();
  if (kind === 'save') {
    if (saved.has(i)) saved.delete(i);
    else saved.add(i);
    remember('saved', [...saved]);
    paintStars(document);
    for (const view of viewNodes.values()) if (!view.isConnected) paintStars(view);
    if ($('#results') && category === 'Bookmarks') writingUpdate();
    report(saved.has(i) ? 'Essay bookmarked' : 'Bookmark removed');
    return;
  }
  if (kind === 'smaller' || kind === 'bigger') {
    size = bound(size + (kind === 'bigger' ? 2 : -2), 16, 30);
    const paper = $('#app-archive .content'),
      height = paper.scrollHeight - paper.clientHeight;
    const pos = height > 0 ? paper.scrollTop / height : 0;
    $('.words').style.fontSize = size + 'px';
    paper.scrollTop = Math.max(0, paper.scrollHeight - paper.clientHeight) * pos;
    remember('text', size);
    typeControls8();
    return;
  }
  act(kind, v);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-action]');
  if (a) {
    const source = a.closest('.appWindow');
    if (source && source !== pageWin && !a.closest('.bar')) raise(source);
    if (a.tagName === 'A' && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;
    const dest = instance(a.dataset.action);
    if (small() && dest && dest !== source) {
      if (source) {
        source.session.returnTo = source.session.returnTo === dest ? null : source.session.returnTo;
      }
      dest.session.returnTo = source || null;
    }
    e.preventDefault();
    if (a.closest('.space nav.apps') && Object.values(sections6).includes(a.dataset.action))
      return showWindow(a.dataset.action);
    navigate(a.dataset.action);
    return;
  }
  const anchor = e.target.closest('a[href]');
  if (!anchor) return;
  let url = anchor.getAttribute('href');
  if (url.startsWith('#')) {
    const el = document.getElementById(url.slice(1));
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ block: 'start' });
    }
  }
  // In-site links to a desktop address open that view here.
  url = url.replace(/^https?:\/\/(www\.)?kurtiskemple\.com/, '');
  if (!url.startsWith('/') || anchor.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const [path, fragment] = url.split('#');
  const code = routeAt[path.split('?')[0].replace(/\/?$/, '/')];
  if (code && !fragment && !anchor.hasAttribute('data-own-page')) {
    e.preventDefault();
    openPage(code);
  }
});
// Read a view while the pointer or focus is on its way to it.
const aimedAt = (e) => {
  const a = e.target.closest?.('[data-action]');
  if (a) prefetch(a.dataset.action);
};
document.addEventListener('pointerover', aimedAt);
document.addEventListener('focusin', aimedAt);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    escapeView(e);
    return;
  }
  const controls = Array.from(dropdown.querySelectorAll('a:not([hidden]),button:not([hidden])'));
  if (menu && ['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
    if (!controls.length) return;
    e.preventDefault();
    const at = controls.indexOf(document.activeElement),
      dir = e.key === 'ArrowUp' ? -1 : 1;
    const i =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? controls.length - 1
          : at < 0
            ? dir < 0
              ? controls.length - 1
              : 0
            : (at + dir + controls.length) % controls.length;
    controls[i].focus();
    return;
  }
  if (menu && e.key === 'Tab' && !dropdown.contains(document.activeElement)) {
    closeMenu();
  }
  if (!menu && e.key === 'ArrowDown' && e.target?.dataset?.action?.startsWith('menu:')) {
    e.preventDefault();
    popup(e.target.dataset.action.split(':')[1]);
    dropdown.querySelector('a:not([hidden]),button:not([hidden])')?.focus();
    return;
  }
  if (
    e.defaultPrevented ||
    e.isComposing ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    e.target.closest('input,textarea,select,[contenteditable]')
  )
    return;
  if (
    pageVisible() &&
    active === pageWin.id &&
    route.startsWith('volume:') &&
    ['ArrowRight', 'ArrowLeft'].includes(e.key)
  ) {
    e.preventDefault();
    shelfApp.action('turnbook', e.key === 'ArrowRight' ? 1 : -1);
    return;
  }
  if (
    pageVisible() &&
    active === pageWin.id &&
    route.startsWith('picture:') &&
    photoSequence.length > 1 &&
    ['ArrowRight', 'ArrowLeft'].includes(e.key)
  ) {
    e.preventDefault();
    advance(e.key === 'ArrowRight' ? 1 : -1);
  }
  if (
    pageVisible() &&
    active === pageWin.id &&
    route.startsWith('record:') &&
    ['ArrowRight', 'ArrowLeft'].includes(e.key)
  ) {
    e.preventDefault();
    const buttons = $$('.waxDetail .lrNav .row button');
    buttons[e.key === 'ArrowRight' ? 1 : 0]?.click();
  }
  if (e.key === '/' && !e.metaKey && !e.ctrlKey) {
    e.preventDefault();
    act('find');
  }
});

/* The Science workspace on the desktop */
const Science = (() => {
  const plates = SOURCE.science;
  let plate = 0,
    state = figureDefaults(0),
    playing = false,
    motionId = 0,
    lastFrame = 0,
    anchor = null;
  const savedViews = new Map();
  let root, surface;
  const get = (s) => root.querySelector(s);
  function draw() {
    const fig = diagram(plate, state);
    drawShapes(surface.querySelector('svg g'), fig.shapes);
    get('#bpMetric').textContent = fig.caption;
    get('#bpValue').textContent = fig.legend;
    get('#bpTitle').textContent = fig.remark;
  }
  function setMotion(on) {
    playing = on;
    const b = get('.bpPlay'),
      title = on ? 'Pause' : 'Play',
      [play, pause] = b.querySelectorAll('.icon');
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', title + ' rotation');
    b.title = title + ' rotation';
    play.hidden = on;
    pause.hidden = !on;
    setTail(b, title);
    cancelAnimationFrame(motionId);
    if (on) {
      lastFrame = performance.now();
      motionId = requestAnimationFrame(frame);
    }
  }
  function frame(t) {
    if (!playing) return;
    if (root.hidden || document.hidden) {
      setMotion(false);
      return;
    }
    const dt = Math.min(90, t - lastFrame);
    if (dt >= 40) {
      lastFrame = t;
      state.phase = (state.phase + dt * 0.000088) % 1;
      state.yaw += dt * 0.0002;
      draw();
    }
    motionId = requestAnimationFrame(frame);
  }
  const control = (i) => get('#adjust' + plate + '-' + i);
  function sync() {
    state.params.forEach((n, i) => {
      const label = paramLabel(plate, i, n);
      control(i).value = String(n);
      control(i).setAttribute('aria-valuetext', label);
      get('#answer' + plate + '-' + i).textContent = label;
    });
    get('.bpGuides').setAttribute('aria-pressed', String(state.detail));
    draw();
  }
  function select(id, reset = false) {
    setMotion(false);
    anchor = null;
    if (!reset) savedViews.set(plate, { ...state, params: [...state.params] });
    plate = id;
    const card = plates[id],
      old = reset ? null : savedViews.get(id);
    state = old ? { ...old, params: [...old.params] } : figureDefaults(id);
    get('#bpSelect').value = String(id);
    get('#bpNum').textContent = 'Fig. ' + figureNumbers[id];
    get('.bpMeta').textContent = card.type + '  /  Fig. ' + figureNumbers[id];
    get('#bpNotes').textContent = card.desc;
    for (const el of root.querySelectorAll('.bpFormula, #bpParams > [data-plate]')) el.hidden = +el.dataset.plate !== id;
    surface.setAttribute('aria-label', card.title + '. Drag or use the arrow keys to rotate.');
    state.params.forEach(
      (_, i) =>
        (control(i).oninput = (e) => {
          state.params[i] = +e.target.value;
          sync();
        }),
    );
    sync();
  }
  function setExpanded(expand) {
    root.classList.toggle('enlarged', expand);
    const b = get('.bpTools'),
      z = get('.max');
    b.setAttribute('aria-expanded', String(expand));
    b.title = expand ? 'Compact view' : 'Open controls and notes';
    b.setAttribute('aria-label', b.title);
    b.querySelector(':scope > svg').toggleAttribute('hidden', expand);
    b.querySelector('.icon').hidden = !expand;
    b.querySelector(':scope > span:last-child').textContent = expand ? 'Compact' : 'Controls';
    z.setAttribute('aria-pressed', String(expand));
    z.title = expand ? 'Restore window' : 'Expand Science';
    z.textContent = expand ? '❐' : '□';
    z.setAttribute('aria-label', z.title);
    get('.inside').scrollTop = 0;
    if (!expand && small() && !root.hidden) root.scrollIntoView({ block: 'nearest' });
  }
  function action(k) {
    if (k === 'next' || k === 'prev') select((plate + (k === 'next' ? 1 : 2)) % 3);
    if (k === 'spin') setMotion(!playing);
    if (k === 'tools') zoom(root);
    if (k === 'guides') {
      state.detail = !state.detail;
      sync();
    }
    if (k === 'reset') select(plate, true);
    if (k === 'save')
      saveSVG(figureFile(surface.querySelector('svg')), 'Kemple-Fig-' + figureNumbers[plate] + '-' + plates[plate].title.replaceAll(' ', '-'));
  }
  function init() {
    root = $('#science');
    surface = get('#bpCanvas');
    get('#bpSelect').onchange = (e) => select(+e.target.value);
    surface.onpointerdown = (e) => {
      if (e.button > 0 || e.ctrlKey) return;
      setMotion(false);
      surface.setPointerCapture(e.pointerId);
      anchor = [e.clientX, e.clientY, state.yaw, state.pitch];
    };
    surface.onpointermove = (e) => {
      if (!anchor) return;
      let speed = 4.1 / Math.max(200, Math.min(surface.clientWidth, surface.clientHeight));
      state.yaw = anchor[2] + (e.clientX - anchor[0]) * speed;
      state.pitch = anchor[3] + (e.clientY - anchor[1]) * speed;
      draw();
    };
    surface.onlostpointercapture = () => (anchor = null);
    surface.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.stopPropagation();
      e.preventDefault();
      setMotion(false);
      state.yaw += 0.09 * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft'));
      state.pitch += 0.09 * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp'));
      draw();
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) setMotion(false);
    });
    select(0, true);
  }
  return { init, action, setExpanded, pause: () => setMotion(false) };
})();
// A figure as a file: its drawing at print size on the blue ground.
function figureFile(svg) {
  const file = svg.cloneNode(true);
  file.setAttribute('width', figureDownload.width);
  file.setAttribute('height', figureDownload.height);
  const ground = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  const [x, y, w, h] = file.getAttribute('viewBox').split(' ');
  for (const [k, v] of Object.entries({ x, y, width: w, height: h, fill: figureDownload.ground })) ground.setAttribute(k, v);
  file.prepend(ground);
  return new XMLSerializer().serializeToString(file);
}
function saveSVG(source, file) {
  const anchor = document.createElement('a');
  anchor.download = file + '.svg';
  anchor.href = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 4000);
}

/* Library */
const shelfApp = (() => {
  const books = SOURCE.books;
  const briefs = SOURCE.briefs;
  const fold = (s) =>
    String(s ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[’‘]/g, "'")
      .trim();
  const idMap = new Map(books.map((b) => [b.id, b]));
  const textOf = (b) =>
    fold(
      [
        b.title,
        b.titleOriginal,
        b.author,
        ...b.additionalAuthors,
        b.isbn13,
        briefs[b.id]?.[0],
        briefs[b.id]?.[3],
      ].join(' '),
    );
  const titleKey = (b) => fold(b.title).replace(/^(the|an|a) /, '');
  const current = books.filter((x) => x.shelf === 'currently-reading');
  let shelf = 'all',
    search = '',
    sortBy = 'added',
    results = [],
    view = 'grid',
    group = [];
  function rank(a, b) {
    let diff = 0;
    if (sortBy === 'added') diff = b.dateAdded.localeCompare(a.dateAdded);
    if (sortBy === 'author')
      diff = fold(a.authorSort || a.author).localeCompare(fold(b.authorSort || b.author));
    if (sortBy === 'rating') diff = (b.rating || 0) - (a.rating || 0);
    return diff || titleKey(a).localeCompare(titleKey(b));
  }
  function refresh() {
    const words = fold(search)
      .replace(/\b[\d-]{10,17}\b/g, (s) => s.replaceAll('-', ''))
      .split(/\s+/);
    results = books
      .filter((b) => (shelf === 'all' || b.shelf === shelf) && words.every((w) => textOf(b).includes(w)))
      .sort(rank);
    $('#lrCurrent').hidden = !!search.trim() || shelf !== 'all';
    let label = '';
    $$('.lrShelf').forEach((el) => {
      const on = el.dataset.action === 'shelf:' + shelf;
      el.setAttribute('aria-pressed', String(on));
      if (on) label = el.dataset.status;
    });
    $$('#app-library .lrView button').forEach((el) =>
      el.setAttribute('aria-pressed', String(el.dataset.action === 'shelfView:' + view)),
    );
    $('#lrSummary').textContent =
      label + '  /  ' + results.length + ' ' + (results.length === 1 ? 'title' : 'titles');
    const out = $('#lrResults');
    out.setAttribute('class', 'lrBooks ' + (view === 'list' ? 'lrList' : 'lrGrid'));
    const cards = new Map([...out.querySelectorAll('.lrCard')].map((c) => [c.dataset.action.slice(7), c]));
    const shown = new Set(results.map((b) => String(b.id)));
    for (const [id, card] of cards) card.hidden = !shown.has(id);
    const end = out.querySelector('.lrEmpty');
    for (const b of results) out.insertBefore(cards.get(String(b.id)), end);
    end.hidden = !!results.length;
  }
  function init() {
    const input = $('#lrSearch'),
      sort = $('#lrSort');
    input.value = search;
    sort.value = sortBy;
    input.oninput = (e) => {
      search = e.target.value;
      refresh();
      holder.scrollTop = 0;
    };
    sort.onchange = (e) => {
      sortBy = e.target.value;
      refresh();
      holder.scrollTop = 0;
    };
    refresh();
  }
  // A book's place among the books it was opened from.
  function place(node) {
    const b = idMap.get(route.split(':')[1]);
    if (!group.includes(b)) group = books;
    const i = group.indexOf(b);
    node.querySelector('.lrNav > span').textContent = i + 1 + ' / ' + group.length;
    for (const k of node.querySelectorAll('[data-action^="turnbook:"]')) k.hidden = group.length < 2;
    if (group.length > 1) {
      prefetch('volume:' + group[(i + 1) % group.length].id);
      prefetch('volume:' + group[(i - 1 + group.length) % group.length].id);
    }
  }
  function action(k, v) {
    if (k === 'shelf') {
      shelf = v;
      refresh();
      holder.scrollTop = 0;
    }
    if (k === 'shelfView') {
      view = v;
      refresh();
      holder.scrollTop = 0;
    }
    if (k === 'turnbook' && group.length) {
      const b = idMap.get(route.split(':')[1]);
      const n = (group.indexOf(b) + Number(v) + group.length) % group.length;
      drawRoute('volume:' + group[n].id, true);
    }
    if (k === 'clearbooks') {
      search = '';
      shelf = 'all';
      $('#lrSearch').value = '';
      refresh();
      holder.scrollTop = 0;
    }
  }
  function choose(id, from) {
    let b = idMap.get(String(id));
    group = from === 'library' && results.includes(b) ? results : current.includes(b) ? current : books;
  }
  return { init, place, action, choose };
})();

/* Vinyl */
const records = SOURCE.records;
let crateQuery = '',
  crateGenre = 'All formats',
  crateSort = 'index',
  crateIDs = [];
const normalize6 = (t) =>
  t
    .toLowerCase()
    .replace(/['’.,]/g, '')
    .trim();
function drawCrate() {
  const q = normalize6(crateQuery);
  crateIDs = records
    .map((_, i) => i)
    .filter((i) => {
      const r = records[i];
      return (
        (crateGenre === 'All formats' || r[3] === crateGenre) &&
        normalize6(r.slice(0, 5).join(' ')).includes(q)
      );
    });
  if (crateSort !== 'index') {
    const k = { artist: 0, title: 1, year: 2 }[crateSort];
    crateIDs.sort((a, b) => String(records[a][k]).localeCompare(String(records[b][k])));
  }
  $('#crateCount').textContent = crateIDs.length + (crateIDs.length === 1 ? ' record' : ' records');
  const crate = $('#crate');
  const cards = new Map([...crate.querySelectorAll('.waxCard')].map((c) => [frameOf(c), c]));
  for (const [i, card] of cards) card.hidden = !crateIDs.includes(i);
  const end = crate.querySelector('.noMatch');
  for (const i of crateIDs) crate.insertBefore(cards.get(i), end);
  end.hidden = !!crateIDs.length;
}
function initCrate() {
  const q = $('#crateQ'),
    g = $('#crateG'),
    s = $('#crateS');
  q.value = crateQuery;
  g.value = crateGenre;
  s.value = crateSort;
  q.oninput = (e) => {
    crateQuery = e.target.value;
    drawCrate();
  };
  g.onchange = (e) => {
    crateGenre = e.target.value;
    drawCrate();
  };
  s.onchange = (e) => {
    crateSort = e.target.value;
    drawCrate();
  };
  drawCrate();
}
// A record's place in the crate as it was last searched and sorted.
function albumPlace(node, i) {
  const group = crateIDs.includes(i) ? crateIDs : records.map((_, j) => j);
  const pos = group.indexOf(i);
  node.querySelector('.lrNav > span').textContent = pos + 1 + ' / ' + group.length;
  const [prev, next] = node.querySelectorAll('[data-action^="otherAlbum:"]');
  prev.dataset.action = 'otherAlbum:' + group[(pos - 1 + group.length) % group.length];
  next.dataset.action = 'otherAlbum:' + group[(pos + 1) % group.length];
  prev.hidden = next.hidden = group.length < 2;
  if (group.length > 1) {
    prefetch('record:' + prev.dataset.action.split(':')[1]);
    prefetch('record:' + next.dataset.action.split(':')[1]);
  }
}

/* Sound Lab */
const intervalNames = SOURCE.intervals;
let scopeMode = 'waves',
  speed7 = 1;
function paintScope() {
  if (!$('#soundScope')) return;
  const [, p, q] = tunes[track];
  $$('.scopeStrip button').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.action === 'scope:' + scopeMode)),
  );
  for (const el of $$('#app-soundlab [data-scope]')) el.hidden = el.dataset.scope !== scopeMode;
  $('#runningLamp').textContent = playing ? 'Playing' : 'Stopped';
  $('#runningLamp').classList.toggle('lit', playing);
  $('#ratioNote [data-voice="p"]').textContent = p;
  $('#ratioNote [data-voice="q"]').textContent = q;
  $('#studioRate').value = String(speed7);
  $('#studioRate').onchange = (e) => {
    speed7 = +e.target.value;
  };
  drawStudio(0);
}
function syncStudio() {
  if (!$('#soundScope')) return;
  const [name, p, q] = tunes[track];
  $('#studyName').textContent = name;
  $('#ratioRead').textContent = p + ' ∶ ' + q;
  $('#intervalName').textContent = intervalNames[track];
  $('.bigPlay').textContent = playing ? 'Pause' : 'Play';
  $('.bigPlay').setAttribute('aria-label', (playing ? 'Pause ' : 'Play ') + name);
  $('.bigPlay').title = (playing ? 'Pause ' : 'Play ') + name;
  $('.bigPlay').setAttribute('aria-pressed', String(playing));
  $$('.studyRow').forEach((b, i) => b.setAttribute('aria-pressed', String(track === i)));
  $('#studioVolume').value = $('#vol').value;
  $('#studioVolume').oninput = $('#vol').oninput;
  paintScope();
}
function drawStudio(t) {
  const scope = $('#soundScope');
  if (!scope) return;
  const [, p, q] = tunes[track];
  drawShapes(scope, scopeFrame(p, q, scopeMode, t));
}
function studioTrack(n) {
  if (n === track) {
    if (playing) stopSound();
    else startSound();
    return;
  }
  stopSound();
  track = n;
  updatePlayer();
  startSound();
}

/* Labs */
const labsData = SOURCE.labs;
const settings6 = labsData.map((l) => l.params.map((p) => p[3]));
const samples7 = SOURCE.presets;
// Draw a plot into an <svg>: its shapes, and what the <svg> says it is.
function drawPlot(svg, plot) {
  svg.removeAttribute('aria-label');
  svg.removeAttribute('aria-hidden');
  for (const [k, v] of Object.entries(plot.svg)) svg.setAttribute(k, v);
  drawShapes(svg, plot.shapes);
}
function labMount(n) {
  const draw = () => {
    $$('.patternChoice').forEach((b, j) =>
      b.setAttribute('aria-pressed', String(samples7[n][j].join() == settings6[n].join())),
    );
    drawPlot($('#labPlot svg'), plotLab(n, settings6[n]));
  };
  settings6[n].forEach((v, k) => {
    const control = $('#labParam' + k);
    control.value = v;
    $('#labReading' + k).textContent = v;
    control.oninput = (e) => {
      settings6[n][k] = +e.target.value;
      $('#labReading' + k).textContent = e.target.value;
      draw();
    };
  });
  draw();
}
function labAct(k) {
  const n = Number(route.split(':')[1]);
  if (k === 'labReset') {
    settings6[n] = labsData[n].params.map((p) => p[3]);
    labMount(n);
    return;
  }
  const { plot, ground } = labDownload(n, settings6[n]);
  const ns = 'http://www.w3.org/2000/svg',
    file = document.createElementNS(ns, 'svg');
  for (const [a, v] of Object.entries({ width: 1200, height: 1200, viewBox: '0 0 400 400' })) file.setAttribute(a, v);
  drawPlot(file, { svg: plot.svg, shapes: [{ el: 'rect', a: { width: 400, height: 400, fill: ground } }, ...plot.shapes] });
  saveSVG(new XMLSerializer().serializeToString(file), labsData[n].title.replaceAll(' ', '-'));
}

/* Science figures */
const figures6 = (() => {
  let plate = 0,
    state = figureDefaults(0),
    playing = false,
    motionId = 0,
    lastFrame = 0;
  const states = new Map();
  function draw() {
    const f = diagram(plate, state);
    drawShapes($('#figurePlot svg g'), f.shapes);
    const [caption, legend] = $('#figMetric').children;
    caption.textContent = f.caption;
    legend.textContent = f.legend;
    states.set(plate, { ...state, params: [...state.params] });
  }
  function stop() {
    cancelAnimationFrame(motionId);
    playing = false;
    const play = $('.figSpin');
    if (play) {
      play.textContent = 'Play';
      play.setAttribute('aria-pressed', 'false');
    }
  }
  function frame(t) {
    if (!playing || !$('#figurePlot') || $('#app-science').hidden || document.hidden) {
      stop();
      return;
    }
    const dt = Math.min(90, t - lastFrame);
    if (dt >= 40) {
      lastFrame = t;
      state.phase = (state.phase + dt * 0.000088) % 1;
      state.yaw += dt * 0.0002;
      draw();
    }
    motionId = requestAnimationFrame(frame);
  }
  function mount(n, reset = false) {
    plate = n;
    const kept = !reset && states.get(n);
    state = kept ? { ...kept, params: [...kept.params] } : figureDefaults(n);
    const surface = $('#figurePlot');
    let drag = null;
    state.params.forEach((v, k) => {
      const el = $('#param' + k);
      el.value = v;
      const update = () => {
        const s = paramLabel(plate, k, state.params[k]);
        $('#reading' + k).textContent = s;
        el.setAttribute('aria-valuetext', s);
      };
      update();
      el.oninput = (e) => {
        state.params[k] = +e.target.value;
        update();
        draw();
      };
    });
    surface.onpointerdown = (e) => {
      if (e.button > 0 || e.ctrlKey) return;
      stop();
      drag = [e.clientX, e.clientY, state.yaw, state.pitch];
      surface.setPointerCapture(e.pointerId);
    };
    surface.onpointermove = (e) => {
      if (!drag) return;
      let f = 4.1 / Math.max(200, surface.clientWidth);
      state.yaw = drag[2] + f * (e.clientX - drag[0]);
      state.pitch = drag[3] + f * (e.clientY - drag[1]);
      draw();
    };
    surface.onlostpointercapture = () => (drag = null);
    surface.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      stop();
      state.yaw += 0.09 * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft'));
      state.pitch += 0.09 * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp'));
      draw();
    };
    $('.figGrid').setAttribute('aria-pressed', String(state.detail));
    draw();
    prefetch('figure:' + ((n + 1) % 3));
    prefetch('figure:' + ((n + 2) % 3));
  }
  function action(k, v) {
    if (k === 'figStep') {
      drawRoute('figure:' + ((plate + 3 + Number(v)) % 3), true);
      return;
    }
    if (k === 'figGrid') {
      state.detail = !state.detail;
      $('.figGrid').setAttribute('aria-pressed', String(state.detail));
      draw();
    }
    if (k === 'figReset') {
      stop();
      mount(plate, true);
    }
    if (k === 'figSave') saveSVG(figureFile($('#figurePlot svg')), 'Kemple-Fig-' + figureNumbers[plate]);
    if (k === 'figSpin') {
      if (playing) stop();
      else {
        playing = true;
        $('.figSpin').textContent = 'Pause';
        $('.figSpin').setAttribute('aria-pressed', 'true');
        lastFrame = performance.now();
        motionId = requestAnimationFrame(frame);
      }
    }
  }
  return { mount, stop, action };
})();

/* Windows */
const small = () => matchMedia('(max-width:850px),(max-height:585px)').matches;
const instance = (k) => document.getElementById('app-' + appFor(k.split(':')[0]));
const isApp = (w) => !!w?.classList.contains('appWindow');
const area = $('.space'),
  dropdown = $('.pulldown');
let mode = recall('sky', 0),
  shot = 0,
  menu = '',
  active = '';
// The wallpaper is painted at build time for each time of day; CSS shows the
// one named on <html data-sky>.
const applyTheme = () => {
  document.documentElement.dataset.sky = mode;
  $('.theme').textContent = ['◒', '☼', '☾'][mode];
  remember('sky', mode);
};
const refreshShot = () => {
  const id = film[shot],
    img = $('#polaroid img'),
    caption = $('.print .caption>span');
  img.src = IMAGES[id];
  img.alt = T[id];
  $('#polaroid').setAttribute('aria-label', 'Open Photography · ' + T[id]);
  caption.firstChild.data = T[id] + ' ';
  caption.querySelector('.filmnumber').textContent = ' ' + pad(shot + 1) + '/' + pad(film.length);
};
const tick = () => {
  const d = new Date(),
    clock = $('.top time');
  clock.firstChild.textContent =
    d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + '\u00a0 ';
  setTail(clock, d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }));
};

/* Window manager, focus and dock */
const windows = $$('.win'),
  apps = windows.filter(isApp);
const initialLayers = () => initialOrder.map((id) => document.getElementById(id));
// The page arrives stacked as its address opens it.
let layers = windows.slice().sort((a, b) => a.style.zIndex - b.style.zIndex),
  dragOwner = null,
  pageWin = null,
  beforeClear = null;
for (const w of apps) {
  w.session = { route: '', trail: [], origin: null };
  w.defaultStyle = w.getAttribute('style').replace(/;\s*z-index:[^;]*;?$/, '');
}
const overlay = () =>
  layers
    .slice()
    .reverse()
    .find((w) => isApp(w) && !w.hidden);
function syncSession() {
  if (pageWin) {
    pageWin.session.route = route;
    pageWin.session.trail = trail;
  }
}
function useApp(w) {
  if (!isApp(w) || pageWin === w) return;
  syncSession();
  pageWin = w;
  holder = w.querySelector('.content');
  route = w.session.route;
  trail = w.session.trail;
}
function appLock() {
  const pane = small() && overlay();
  for (const w of windows) w.inert = !!pane && w !== pane;
  for (const nav of $$('.space nav.apps')) nav.inert = !!pane;
  main.classList.toggle('inApp', !!pane);
}
// The dock has a tab for every app and window; it shows the ones that are open.
function dock() {
  const row = $('.dock'),
    pos = row.scrollLeft;
  const open = apps.filter((w) => !w.hidden || w.dataset.min === 'y');
  const state = (w) => (w.hidden ? 'sleep' : active === w.id ? 'on' : '');
  for (const w of windows) {
    const tab = row.querySelector((isApp(w) ? '.appTab' : ':not(.appTab)') + '[data-action="switch:' + w.id + '"]');
    const shown = isApp(w)
      ? open.includes(w)
      : (!w.hidden || w.dataset.min === 'y') && !open.includes(instance(w.dataset.section));
    tab.hidden = !shown;
    tab.className = isApp(w) ? 'appTab ' + state(w) : state(w);
  }
  setTail(row.querySelector('.show'), windows.some((w) => !w.hidden) ? ' Show desktop' : ' Restore windows');
  row.scrollLeft = pos;
  const current = row.querySelector('.on:not([hidden])');
  if (current && row.scrollWidth > row.clientWidth) {
    if (current.offsetLeft < row.scrollLeft) row.scrollLeft = Math.max(0, current.offsetLeft - 12);
    else if (current.offsetLeft + current.offsetWidth > row.scrollLeft + row.clientWidth)
      row.scrollLeft = current.offsetLeft + current.offsetWidth - row.clientWidth + 10;
  }
}
function paintLayers() {
  const next = layers
    .slice()
    .reverse()
    .find((n) => !n.hidden);
  active = next?.id || '';
  layers.forEach((n, i) => {
    n.style.zIndex = String(2 + i);
    n.classList.toggle('active', n === next);
  });
  if (isApp(next)) {
    useApp(next);
    backVisibility8(next);
  }
  appLock();
  dock();
}
function raise(w) {
  if (!w || w.hidden || (dragOwner && dragOwner !== w)) return;
  if (w === layers.at(-1) && active === w.id) {
    if (isApp(w)) useApp(w);
    appLock();
    return;
  }
  layers = layers.filter((n) => n !== w);
  layers.push(w);
  paintLayers();
  if (isApp(w) && route && !opening8) writePath(true);
}
function tuckApps(except) {
  for (const w of apps)
    if (w !== except && !w.hidden) {
      w.hidden = true;
      w.dataset.min = 'y';
      w.classList.remove('active');
    }
}
/* One window per app. A preview on the desktop and its app window are the same
   window in two sizes: the preview is its desktop size, the app is full screen. */
const previewOf = (app) => {
  const id = Object.keys(sections6).find((p) => 'app-' + sections6[p] === app?.id);
  return id ? document.getElementById(id) : null;
};
const appOf = (preview) => (sections6[preview?.id] ? instance(sections6[preview.id]) : null);
// Put a preview back at its desktop size and place.
function restoreSize(p) {
  if (p.id === 'science') Science.setExpanded(false);
  p.classList.remove('enlarged');
  p.style.removeProperty('left');
  p.style.removeProperty('top');
  p.style.removeProperty('bottom');
  p.style.removeProperty('width');
  p.style.removeProperty('height');
}
// Close an app window without stopping its sound or releasing it to the dock.
function dropApp(w) {
  if (w === dragOwner) stopDrag();
  w.hidden = true;
  w.dataset.min = 'n';
  w.classList.remove('active', 'enlarged');
  releaseApp(w);
}
// Shrink a full-screen app back to its window on the desktop.
function shrinkApp(w) {
  const p = previewOf(w);
  if (!p) return hideWin(w, true);
  restoreSize(p);
  p.hidden = false;
  p.dataset.min = 'n';
  dropApp(w);
  front(p);
  syncPathToTop();
}
// A desktop icon: show that app's window at its desktop size.
function showWindow(section) {
  const app = instance(section);
  const p = previewOf(app);
  if (!p) return openPage(section);
  if (app && (!app.hidden || app.dataset.min === 'y')) dropApp(app);
  restoreSize(p);
  front(p);
  paintLayers();
  syncPathToTop();
}
// □ and double-click: a preview opens full screen, a full-screen app shrinks back.
function maximize(w) {
  if (small()) return zoom(w);
  if (isApp(w)) return previewOf(w) ? shrinkApp(w) : zoom(w);
  if (w.id === 'science' || !appOf(w)) return zoom(w);
  openPage(sections6[w.id]);
}
function front(w, lift = true) {
  if (!w) return;
  if (lift) {
    windows.forEach((n) => {
      if (n === w || n.hidden || !n.classList.contains('enlarged')) return;
      if (n.id === 'science') Science.setExpanded(false);
      else n.classList.remove('enlarged');
    });
    if (small()) tuckApps(w);
    w.hidden = false;
    w.dataset.min = 'n';
    const p = isApp(w) && previewOf(w);
    if (p) {
      if (p.id === 'science') Science.pause();
      if (p === dragOwner) stopDrag();
      p.hidden = true;
      p.dataset.min = 'n';
      p.classList.remove('active');
      if (!small()) w.classList.add('enlarged');
    }
  }
  raise(w);
  if (lift) {
    fitWindow(w);
    if (small() && !isApp(w) && !w.classList.contains('enlarged'))
      w.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    if (!w.contains?.(document.activeElement)) w.querySelector('.bar').focus({ preventScroll: true });
  }
}
// A closed app lets go of its view; the view is kept for when it opens again.
function releaseApp(w) {
  if (w.id === 'app-science') figures6.stop();
  const body = w.querySelector('.content');
  body.onscroll = null;
  body.replaceChildren();
  w.session = { route: '', trail: [], origin: null };
  if (w === pageWin) {
    pageWin = null;
    holder = null;
    route = '';
    trail = [];
  }
}
// After a window closes or shrinks, the address follows what is now on top.
// It is a new history entry, so Back reopens what was closed.
function syncPathToTop() {
  const top = overlay();
  if (top) useApp(top);
  if (top && route) writePath();
  else if (here() !== '/' && !followingURL) {
    try {
      history.pushState(null, '', '/');
    } catch {}
  }
}
function hideWin(w, min) {
  if (w === dragOwner) stopDrag();
  const origin = w.session?.origin;
  if (w.id === 'science') {
    Science.pause();
    if (!min || small()) Science.setExpanded(false);
  }
  if (!min) w.classList.remove('enlarged');
  w.hidden = true;
  w.dataset.min = min ? 'y' : 'n';
  w.classList.remove('active');
  if ((w.id === 'music' || w.id === 'app-soundlab') && !min) stopSound();
  if (w.id === 'app-soundlab' && !min && $('#music').hidden && playing) stopSound();
  if ((w.id === 'app-soundlab' || w.id === 'music') && !min) stopGroove();
  if (isApp(w) && !min) releaseApp(w);
  paintLayers();
  syncPathToTop();
  if (
    isApp(w) &&
    origin?.isConnected &&
    (!origin.closest('.win') || origin.closest('.win').id === active || (small() && !overlay()))
  )
    origin.focus({ preventScroll: true });
}
function resetDesktop() {
  stopDrag();
  Science.setExpanded(false);
  if (playing) stopSound();
  stopGroove();
  windows.forEach((w) => {
    if (isApp(w)) {
      releaseApp(w);
      w.setAttribute('style', w.defaultStyle);
    } else w.removeAttribute('style');
    w.classList.remove('enlarged', 'active', 'dragging');
    w.hidden = isApp(w) || !startOpen.includes(w.id);
    w.dataset.min = 'n';
  });
  layers = initialLayers();
  paintLayers();
  syncPathToTop();
  area.scrollTop = 0;
  $('.dock').scrollLeft = 0;
  windows.forEach(fitWindow);
}
function toggleDesktop() {
  const showing = windows.filter((n) => !n.hidden);
  if (showing.length) {
    stopDrag();
    beforeClear = showing;
    Science.pause();
    showing.forEach((n) => {
      n.hidden = true;
      n.dataset.min = 'y';
    });
  } else {
    const targets = beforeClear || windows.filter((n) => n.dataset.min === 'y');
    if (!targets.length) {
      resetDesktop();
      return;
    }
    targets.forEach((n) => {
      n.hidden = false;
      n.dataset.min = 'n';
    });
    beforeClear = null;
    if (small()) tuckApps(overlay());
    targets.forEach(fitWindow);
  }
  paintLayers();
  syncPathToTop();
}
function fitWindow(w) {
  if (small() || w.hidden || w === dragOwner || w.classList.contains('enlarged')) return;
  if (w.offsetWidth + w.offsetLeft > area.clientWidth - 6)
    w.style.left = Math.max(0, area.clientWidth - w.offsetWidth - 6) + 'px';
  if (w.offsetHeight + w.offsetTop > area.clientHeight - 7) {
    w.style.bottom = 'auto';
    w.style.top = Math.max(0, area.clientHeight - w.offsetHeight - 7) + 'px';
  }
}
// Leave the Science title exposed if the greeting wraps to an extra line.
const fit = new ResizeObserver((changes) => {
  for (const entry of changes) fitWindow(entry.target);
});
windows.forEach((w) => fit.observe(w));
function zoom(w) {
  if (w.id === 'science') {
    if (small() && overlay()) tuckApps(null);
    front(w, false);
    Science.setExpanded(!w.classList.contains('enlarged'));
    return;
  }
  if (!small()) {
    w.classList.toggle('enlarged');
    front(w);
  }
}
function closeMenu() {
  dropdown.hidden = true;
  $$('[data-action^="menu:"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  menu = '';
}
// A menu shows its own items; "Resume" items for the apps that are open, and
// in the main menu, an app's own item only while it is not.
function popup(n) {
  const running = new Set(apps.filter((w) => !w.hidden || w.dataset.min === 'y').map((w) => w.id));
  let equal = menu === n;
  closeMenu();
  if (equal) return;
  menu = n;
  for (const item of dropdown.children)
    item.hidden =
      item.dataset.menu !== n ||
      (!!item.dataset.resume && !running.has(item.dataset.resume)) ||
      (!!item.dataset.app && running.has(item.dataset.app));
  for (const item of dropdown.querySelectorAll('[data-action^="theme:"]')) {
    const label = item.textContent.replace(/ ✓$/, '');
    item.textContent = label + (item.dataset.action === 'theme:' + mode ? ' ✓' : '');
  }
  dropdown.scrollTop = 0;
  let src = $('[data-action="menu:' + n + '"]');
  src.setAttribute('aria-expanded', 'true');
  dropdown.style.left = src.offsetLeft + 'px';
  dropdown.hidden = false;
}
function pageVisible() {
  return !!pageWin && !pageWin.hidden;
}
let opening8 = false;
function openPage(k, followed = false) {
  ++navToken;
  if (!viewNodes.has(nodeKey(k)))
    return whenLoaded(k, () => {
      followingURL = followed;
      try {
        return openPage(k, followed);
      } finally {
        followingURL = false;
      }
    });
  const w = instance(k);
  if (!w) return;
  const hadPage = !!w.session.route;
  if (!hadPage) w.session.origin = document.activeElement;
  opening8 = true;
  try {
    front(w);
    useApp(w);
  } finally {
    opening8 = false;
  }
  if (k !== route || !hadPage) {
    if (sectionsParent[route.split(':')[0]] === k && trail.some((t) => t[0] === k)) upTo(k);
    else drawRoute(k);
  } else writePath();
  w.querySelector('.bar').focus({ preventScroll: true });
}
function closePage() {
  if (pageVisible()) hideWin(pageWin, false);
}
function linkedFrom(w) {
  const source = w?.session?.returnTo;
  return small() && source?.session?.route && source !== w && source.dataset.min === 'y' ? source : null;
}
function backVisibility8(w) {
  if (!w?.session) return;
  w.querySelector('.back').hidden =
    !w.session.trail.length && !sectionsParent[w.session.route.split(':')[0]] && !linkedFrom(w);
}
function titlePage(n) {
  syncSession();
  pageWin.dataset.view = route.split(':')[0];
  pageWin.setAttribute('aria-label', n);
  backVisibility8(pageWin);
  dock();
}
function escapeView() {
  if (menu) {
    const control = $('[data-action="menu:' + menu + '"]');
    closeMenu();
    control?.focus({ preventScroll: true });
  } else if (active && active !== 'science' && $('#' + active).classList.contains('enlarged'))
    zoom($('#' + active));
  else if (!$('#science').hidden && $('#science').classList.contains('enlarged'))
    Science.setExpanded(false);
  else if (pageVisible() && active === pageWin.id) goBack();
  else if (active) hideWin($('#' + active), true);
}
function appAction(k, v) {
  if (k === 'backApp') {
    const w = instance(v);
    front(w);
    goBack();
  } else if (k === 'frame') drawRoute('picture:' + v, true);
  else if (k === 'topic' || k === 'allWriting') {
    if (k === 'allWriting') {
      category = 'All';
      query = '';
    } else category = tags[Number(v)];
    writingUpdate();
    holder.scrollTop = 0;
  } else if (k === 'scope') {
    scopeMode = v;
    paintScope();
  } else if (k === 'labPreset') {
    const n = Number(route.split(':')[1]);
    settings6[n] = [...samples7[n][Number(v)]];
    labMount(n);
  } else return false;
  return true;
}
function act(k, v) {
  if (appAction(k, v)) return;
  if (k === 'section') return upTo(v);
  if (['shelf', 'shelfView', 'turnbook', 'clearbooks'].includes(k)) return shelfApp.action(k, v);
  if (k === 'study') return studioTrack(Number(v));
  if (k === 'photoView') {
    photoMode = v;
    paintGallery();
    return;
  }
  if (k === 'clearGallery') {
    photoQuery = '';
    $('#gallerySearch').value = '';
    paintGallery();
    holder.scrollTop = 0;
    $('#gallerySearch').focus({ preventScroll: true });
    return;
  }
  if (k === 'resetCrate') {
    crateQuery = '';
    crateGenre = 'All formats';
    crateSort = 'index';
    initCrate();
    return;
  }
  if (k === 'otherAlbum') return drawRoute('record:' + v, true);
  if (k === 'labReset' || k === 'labSave') return labAct(k);
  if (k.startsWith('fig')) return figures6.action(k, v);
  if (k === 'bp') {
    Science.action(v);
    return;
  }
  const w = document.getElementById(v || 'hello');
  if (k === 'menu') return popup(v);
  if (k === 'find') {
    return Promise.resolve(openPage('archive')).then(() => {
      if (!$('#filter')) return;
      query = '';
      category = 'All';
      writingUpdate();
      holder.scrollTop = 0;
      $('#filter').focus({ preventScroll: true });
    });
  }
  if (k === 'theme' || k === 'cycle') {
    mode = k === 'cycle' ? (mode + 1) % 3 : +v;
    applyTheme();
  }
  if (k === 'open') {
    front(w);
    syncPathToTop();
    if (w.id === 'science') fitWindow(w);
  }
  if (k === 'switch') {
    if (!small() && active === v && !w.hidden) hideWin(w, true);
    else {
      front(w);
      syncPathToTop();
    }
  }
  if (k === 'close') hideWin(w, false);
  if (k === 'min') {
    if (isApp(w)) shrinkApp(w);
    else if (appOf(w)) {
      restoreSize(w);
      front(w);
    } else hideWin(w, true);
  }
  if (k === 'max') maximize(w);
  if (k === 'snap') {
    shot = (shot + Number(v) + film.length) % film.length;
    refreshShot();
  }
  if (k === 'reset') {
    beforeClear = null;
    resetDesktop();
    return;
  }
  if (k === 'clear') {
    toggleDesktop();
    return;
  }
  if (k === 'play') {
    if (grooveUsed() && !playing) return toggleGroove();
    playing ? stopSound() : startSound();
  }
  if (k === 'tone' && grooveUsed() && !playing) return stepGroovePattern(Number(v));
  if (k === 'tone') {
    let was = playing;
    stopSound();
    track = (track + Number(v) + 3) % 3;
    updatePlayer();
    if (was) startSound();
  }
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('[data-action^="menu:"]')) closeMenu();
});
let grab = null;
function stopDrag() {
  const w = dragOwner,
    g = grab;
  if (!w) return;
  dragOwner = null;
  grab = null;
  g?.cleanup?.();
  w.classList.remove('dragging');
  if (g?.bar.hasPointerCapture?.(g.id)) g.bar.releasePointerCapture(g.id);
  if (!w.hidden) {
    raise(w);
    fitWindow(w);
  }
}
windows.forEach((w) => {
  const bar = w.querySelector('.bar');
  if (!isApp(w))
    w.querySelector('.inside').onclick = (e) => {
      if (
        e.target.closest('button,a,input,select,label,textarea,#bpCanvas,[contenteditable]') ||
        window.getSelection?.()?.toString()
      )
        return;
      openPage(w.dataset.section);
    };
  if (small()) bar.title = '';
  w.onpointerdown = (e) => {
    if (!e.target.closest('.bar button') || e.button === 2) raise(w);
  };
  w.onfocusin = () => {
    if (!w.hidden && active !== w.id) raise(w);
  };
  w.oncontextmenu = (e) => {
    if (small()) return;
    if (
      e.target.closest('.sectionTitle') ||
      !e.target.closest('input,textarea,select,a[href],[contenteditable]')
    )
      e.preventDefault();
    closeMenu();
    raise(w);
  };
  bar.ondblclick = (e) => {
    if (!small() && !e.target.closest('button,a')) maximize(w);
  };
  bar.onpointerdown = (e) => {
    if (
      small() ||
      e.button !== 0 ||
      e.ctrlKey ||
      e.isPrimary === false ||
      dragOwner ||
      e.target.closest('button')
    )
      return;
    raise(w);
    closeMenu();
    if (w.classList.contains('enlarged')) return;
    const capture = e.target.closest('.sectionTitle') || bar;
    grab = {
      bar: capture,
      id: e.pointerId,
      dx: e.clientX - w.offsetLeft,
      dy: e.clientY - w.offsetTop,
      sx: e.clientX,
      sy: e.clientY,
    };
    dragOwner = w;
    capture.setPointerCapture(e.pointerId);
  };
  bar.onpointermove = (e) => {
    if (!grab || dragOwner !== w || e.pointerId !== grab.id) return;
    if (!w.classList.contains('dragging') && Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) < 2)
      return;
    if (!w.classList.contains('dragging') && grab.bar !== bar) {
      const ignore = (e) => {
        e.preventDefault();
        e.stopPropagation();
      };
      const link = grab.bar;
      link.addEventListener('click', ignore, { once: true });
      grab.cleanup = () => setTimeout(() => link.removeEventListener('click', ignore), 60);
    }
    w.classList.add('dragging');
    const left = bound(e.clientX - grab.dx, 0, Math.max(0, area.clientWidth - w.offsetWidth - 6));
    const top = bound(e.clientY - grab.dy, 0, Math.max(0, area.clientHeight - w.offsetHeight - 7));
    w.style.bottom = 'auto';
    w.style.left = left + 'px';
    w.style.top = top + 'px';
  };
  bar.onpointerup =
    bar.onpointercancel =
    bar.onlostpointercapture =
      (e) => {
        if (dragOwner === w && grab?.id === e.pointerId) stopDrag();
      };
});
addEventListener('blur', stopDrag);

/* Web Audio engine */
let playing = false,
  track = 0,
  ac,
  bus,
  timer,
  bit = 0,
  when = 0,
  anim,
  running = 0;
const tunes = SOURCE.tunes;
function updatePlayer() {
  if (grooveUsed() && !playing) {
    const g = grooveInfo();
    $('#channel').textContent = 'Groovebox · ' + g.bpm + ' BPM · ' + g.mood;
    $('#track').textContent = 'Pattern ' + g.pattern;
    $('#play').textContent = g.playing ? 'Ⅱ' : '▶';
    $('#play').setAttribute('aria-label', g.playing ? 'Stop the groovebox' : 'Play the groovebox');
    $('.deck').classList.toggle('playing', g.playing);
    return;
  }
  let [label, p, q] = tunes[track];
  $('#channel').textContent = 'Study ' + pad(track + 1) + ' · ' + p + ' / ' + q;
  $('#track').textContent = label;
  $('#play').textContent = playing ? 'Ⅱ' : '▶';
  $('#play').setAttribute('aria-label', playing ? 'Pause sound' : 'Play sound');
  $('.deck').classList.toggle('playing', playing);
  syncStudio();
  osc(0);
}
function osc(t) {
  if ($('#soundScope')) drawStudio(t);
  const [, p, q] = tunes[track];
  drawShapes($('#wave'), waveFrame(p, q, t));
  if (playing && !matchMedia('(prefers-reduced-motion: reduce)').matches) anim = requestAnimationFrame(osc);
}
function stopSound() {
  running++;
  playing = false;
  clearInterval(timer);
  cancelAnimationFrame(anim);
  if (bus) {
    let old = bus;
    bus = null;
    old.gain.setTargetAtTime(0, ac.currentTime, 0.025);
    setTimeout(() => old.disconnect(), 250);
  }
  updatePlayer();
}
async function startSound() {
  const id = ++running;
  dispatchEvent(new Event('player:start'));
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    await ac.resume();
    if (id !== running) return;
    bus = ac.createGain();
    bus.gain.value = $('#vol').value * 0.003;
    bus.connect(ac.destination);
    playing = true;
    when = ac.currentTime + 0.025;
    bit = 0;
    updatePlayer();
    const [, p, q, notes, step] = tunes[track];
    const sequence = () => {
      if (id !== running) return;
      when = Math.max(when, ac.currentTime);
      while (when < ac.currentTime + 0.12) {
        let root = 130.8128 * 2 ** ([0, -3, 5, -5][Math.floor(bit / 8) % 4] / 12),
          note = root * 2 ** (notes[bit % 8] / 12);
        [note, (note * p) / q, ...(bit % 4 ? [] : [root * 0.5])].forEach((hz, j) => {
          const o = ac.createOscillator(),
            g = ac.createGain();
          o.type = 'sine';
          o.frequency.value = hz;
          g.gain.setValueAtTime(0, when);
          g.gain.linearRampToValueAtTime([0.26, 0.093, 0.23][j], when + 0.038);
          g.gain.exponentialRampToValueAtTime(0.0001, when + step * (j === 2 ? 9 : 6));
          o.connect(g);
          g.connect(bus);
          o.start(when);
          o.stop(when + step * 10);
        });
        bit++;
        when += step / speed7;
      }
    };
    sequence();
    timer = setInterval(sequence, 50);
  } catch {
    stopSound();
    report('Audio is unavailable in this browser.');
  }
}
$('#vol').oninput = (e) => {
  $('#vol').value = e.target.value;
  if ($('#studioVolume')) $('#studioVolume').value = e.target.value;
  if (bus) bus.gain.setTargetAtTime(e.target.value * 0.003, ac.currentTime, 0.01);
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) stopSound();
});
// Sound Lab's groovebox and the desktop player take turns.
addEventListener('soundlab:start', () => {
  if (playing) stopSound();
});
addEventListener('soundlab:state', () => {
  if (!playing) updatePlayer();
});
let stacked = small();
addEventListener('resize', () => {
  const next = small();
  if (stacked !== next) {
    closeMenu();
    stopDrag();
    stacked = next;
    windows.forEach((w) => {
      if (w.classList.contains('enlarged') && w.id === 'science') Science.setExpanded(false);
      w.classList.remove('enlarged');
      w.querySelector('.bar').title = stacked
        ? ''
        : 'Drag to move · Right-click to bring forward · Double-click to expand';
    });

    if (stacked) tuckApps(overlay());
    paintLayers();
    syncPathToTop();
  }
  if (!stacked) windows.forEach(fitWindow);
});
document.addEventListener('focusin', (e) => {
  if (menu && !e.target.closest('.top')) closeMenu();
});

/* Start from the page as it arrived: its open app is the address's view. */
Science.init();
applyTheme();
refreshShot();
tick();
setInterval(tick, 15000);
{
  const open = apps.find((w) => !w.hidden);
  const code = routeAt[here()];
  if (open && code) {
    const [name, v] = code.split(':');
    pageWin = open;
    holder = open.querySelector('.content');
    route = code;
    open.session.route = code;
    viewNodes.set(nodeKey(code), holder.firstElementChild);
    if (name === 'bookmarks') category = 'Bookmarks';
    if (name === 'volume') shelfApp.choose(v, '');
    if (name === 'picture') idx = film.indexOf(Number(v));
    afterPage(name, holder.firstElementChild);
  }
}
updatePlayer();
paintLayers();
addEventListener('popstate', loadPath);

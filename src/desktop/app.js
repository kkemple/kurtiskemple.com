/* Content bindings and shared controls */
const DATA = SOURCE.data,
  IMAGES = SOURCE.images;
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)],
  main = $('main'),
  panel = $('dialog');
const { posts: P, pics: T, category: C } = DATA,
  photos = Object.keys(IMAGES).map(Number).filter(Boolean);
const URLs = SOURCE.links;
const svg = (inside, view = '0 0 24 24') =>
  '<svg aria-hidden="true" viewBox="' +
  view +
  '" fill="none" stroke="currentColor" stroke-width="1.6">' +
  inside +
  '</svg>';
const icon = (key = 'r') =>
  '<span class="icon">' +
  svg(
    '<path d="' +
      {
        r: 'M3 12h18m-8-8 8 8-8 8',
        l: 'M21 12H3m8-8-8 8 8 8',
        up: 'M5 19 19 5M5 5h14v14',
        x: 'M5 5l14 14M19 5 5 19',
        d: 'M12 3v18m8-8-8 8-8-8',
        plus: 'M12 3v18M3 12h18',
        pause: 'M9 5v14M15 5v14',
        play: 'M6 4l13 8-13 8z',
        grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
      }[key] +
      '"/>',
  ) +
  '</span>';
const ext = (key, title, cl = '') =>
  '<a target="_blank" rel="noopener" class="' +
  cl +
  '" href="' +
  (URLs[key] || key) +
  '">' +
  title +
  '</a>';
const btn = (k, t, cl = '') => '<button class="' + cl + '" data-page="' + k + '">' + t + '</button>';
const pic = (id, cl = '') =>
  '<img class="' + cl + '" src="' + IMAGES[id] + '" alt="' + T[id] + '" loading="lazy" decoding="async">';
const photo = (id, cl = '', caption = '') => btn('photo' + id, pic(id) + caption, cl);
const date = (i, month = 'short') =>
  new Date(P[i].date + 'T12:00:00').toLocaleDateString('en-US', { month, day: 'numeric', year: 'numeric' });
const article = (i, text = P[i].title, cl = '') =>
  '<a class="' +
  cl +
  '" href="' +
  URLs.archive +
  '/' +
  P[i].slug +
  '" data-page="post' +
  i +
  '">' +
  text +
  '</a>';
const bound = (x, lo, hi) => Math.max(lo, Math.min(x, hi)),
  pad = (n) => String(n).padStart(2, '0');
const sym = (n) => ({ zoom: '⤢', minus: '−', back: '←', next: '→', x: '×', expand: '□' })[n] || n;
const key = (n, t, c = '', label = '') =>
  '<button data-action="' +
  n +
  '" class="' +
  c +
  '" ' +
  (label ? 'aria-label="' + label + '" title="' + label + '"' : '') +
  '>' +
  t +
  '</button>';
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
  sort = 'Recent',
  reading = -1;
const film = SOURCE.order;
const escapeText = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const linkPost = (i, t, c = '') => linkSection('read:' + i, t, c);
const iconStar = (i) =>
  key(
    'save:' + i,
    saved.has(i) ? '★' : '☆',
    'star',
    escapeText((saved.has(i) ? 'Remove bookmark for ' : 'Bookmark ') + P[i].title),
  ).replace('<button ', '<button aria-pressed="' + saved.has(i) + '" ');
const thumb = (id, title = '', cl = '') => key('picture:' + id, pic(id) + title, cl, T[id]);
const tags = ['All', ...C, 'Bookmarks'];
const menus = {
  archive: 'Writing',
  bookmarks: 'Bookmarks',
  gallery: 'Photography',
  library: 'Library',
  volume: 'Library',
  vinyl: 'Vinyl',
  record: 'Vinyl',
  science: 'Science',
  figure: 'Science',
  labs: 'Labs',
  experiment: 'Labs',
  soundlab: 'Sound Lab',
  picture: 'Photograph',
  read: 'Reader',
  about: 'My story',
  research: 'Research',
  book: 'Effective DevRel',
  help: 'Help',
};
const report = (e) => {
  const m = $('#status');
  m.textContent = e;
  clearTimeout(report.timer);
  report.timer = setTimeout(() => (m.textContent = ''), 2100);
};
function ui7(name) {
  const shapes = {
    search: 'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z',
    shelf: 'M3 4h4v16H3zM8 6h4v14H8zm6 0 4-1 4 14-4 1z',
    bookmark: 'M5 3h14v18l-7-5-7 5z',
    check: 'm4 12 5 5L20 6',
    pause: 'M8 5v14m8-14v14',
    reading: 'M2 5q5-2 10 1 5-3 10-1v15q-5-2-10 1-5-3-10-1ZM12 6v15',
    page: 'M5 2h10l4 4v16H5ZM14 2v5h5M8 11h8m-8 4h8m-8 4h5',
    folder: 'M2 5h8l3 3h9v11H2ZM2 10h20',
    disc: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM5 12q1-6 7-7m7 7q-1 6-7 7',
    rows: 'M4 5h16M4 12h16M4 19h16',
    next: 'm9 5 7 7-7 7',
    minus: 'M4 12h16',
    plus: 'M4 12h16M12 4v16',
    star: 'M12 2l3 6.6 7.4.8-5.5 5 1.6 7.1L12 18l-6.5 3.5 1.6-7.1-5.5-5 7.4-.8z',
  };
  return (
    '<span class="miniGlyph">' +
    svg('<path stroke-linecap="round" stroke-linejoin="round" d="' + shapes[name] + '"/>') +
    '</span>'
  );
}
const findField = (id, placeholder, label, value = '') =>
  '<label class="finder7">' +
  ui7('search') +
  '<input type="search" id="' +
  id +
  '" aria-label="' +
  label +
  '" placeholder="' +
  placeholder +
  '" value="' +
  escapeText(value) +
  '" autocomplete="off"></label>';
const emptyState = (title, hint, action, label) =>
  '<div class="noMatch">' +
  ui7('search') +
  '<strong>' +
  title +
  '</strong><span>' +
  hint +
  '</span>' +
  key(action, label, 'sectionBack') +
  '</div>';

/* Writing, filters and reading progress */
function listMarkup() {
  let list = P.map((p, i) => i).filter(
    (i) =>
      (category === 'All' || category === P[i].cat || (category === 'Bookmarks' && saved.has(i))) &&
      foldSearch8(P[i].title + ' ' + P[i].cat + ' ' + P[i].date).includes(foldSearch8(query)),
  );
  if (sort === 'Title') list.sort((i, j) => P[i].title.localeCompare(P[j].title));
  else if (sort === 'Shortest') list.sort((i, j) => P[i].min - P[j].min);
  const savedView = category === 'Bookmarks';
  return (
    '<div class="fileHead"><span>' +
    escapeText(category === 'All' ? 'All essays' : category) +
    '</span><small>' +
    list.length +
    ' ' +
    (list.length === 1 ? 'essay' : 'essays') +
    '</small></div>' +
    list
      .map(
        (i) =>
          '<div class="entry">' +
          linkPost(
            i,
            ui7('page') +
              '<span class="fileWords"><span class="itemTitle">' +
              P[i].title +
              '</span><small>' +
              P[i].cat +
              ' · ' +
              date(i) +
              ' · ' +
              P[i].min +
              ' min</small></span>',
          ) +
          iconStar(i) +
          '</div>',
      )
      .join('') +
    (!list.length
      ? emptyState(
          savedView && !saved.size ? 'No bookmarks yet' : 'No essays found',
          savedView && !saved.size
            ? 'Use the star beside an essay to save it here.'
            : 'Try another title, year, or topic.',
          'allWriting',
          'Show all writing',
        )
      : '')
  );
}
function archive() {
  const collection = (t) => (t === 'All' ? 'All essays' : t);
  return (
    '<section class="fileCabinet"><aside class="fileRail"><h2>Writing</h2><nav aria-label="Writing topics">' +
    tags
      .map((t, i) =>
        key(
          'topic:' + i,
          ui7(t === 'Bookmarks' ? 'star' : t === 'All' ? 'page' : 'folder') + collection(t),
          'topicKey',
        ),
      )
      .join('') +
    '</nav></aside><div class="fileList"><div class="fileTools">' +
    findField('filter', 'Search essays', 'Search essays', query) +
    '<select id="cat" aria-label="Filter by topic">' +
    tags.map((t) => '<option value="' + t + '">' + collection(t) + '</option>').join('') +
    '</select><select id="sort" aria-label="Sort essays">' +
    ['Recent', 'Title', 'Shortest'].map((t) => '<option>' + t + '</option>').join('') +
    '</select></div><div id="results" aria-live="polite">' +
    listMarkup() +
    '</div></div></section>'
  );
}
function writingUpdate() {
  if (!$('#results')) return;
  const desired = category === 'Bookmarks' ? 'bookmarks' : 'archive';
  if ((route === 'archive' || route === 'bookmarks') && route !== desired) {
    route = desired;
    titlePage(menus[desired]);
    writePath(true);
  }
  $('#results').innerHTML = listMarkup();
  $('#cat').value = category;
  $('#sort').value = sort;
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

/* Hash routes and photography */
const photoDesc = SOURCE.descriptions;
const sections6 = {
  hello: 'about',
  notes: 'archive',
  photo: 'gallery',
  music: 'soundlab',
  library: 'library',
  science: 'science',
  labs: 'labs',
  vinyl: 'vinyl',
};
// Every view has a real address. src/desktop/routes.ts builds them, with a page for each.
const pathOf = (code) => SOURCE.routes[code] || '/';
const routeAt = Object.fromEntries(Object.entries(SOURCE.routes).map(([code, path]) => [path, code]));
const here = () => location.pathname.replace(/\/?$/, '/');
const linkSection = (code, content, cls = '', label = '') =>
  '<a draggable="false" href="' +
  pathOf(code) +
  '" data-action="' +
  code +
  '" class="' +
  cls +
  '"' +
  (label ? ' aria-label="' + escapeText(label) + '" title="' + escapeText(label) + '"' : '') +
  '>' +
  content +
  '</a>';
const sectionsParent = {
  read: 'archive',
  volume: 'library',
  picture: 'gallery',
  figure: 'science',
  record: 'vinyl',
  experiment: 'labs',
};
let followingURL = false;
function writePath(replace = false) {
  if (followingURL || typeof location === 'undefined' || typeof history === 'undefined') return;
  const target = route ? pathOf(route) : '/';
  if (target === here()) return;
  try {
    history[replace ? 'replaceState' : 'pushState'](null, '', target);
  } catch {}
}
function loadPath() {
  if (typeof location === 'undefined') return;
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
    } else openPage(code);
  } finally {
    followingURL = false;
  }
}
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
function returnToWriting() {
  const parent = [...trail].reverse().find(([name]) => name === 'archive' || name === 'bookmarks')?.[0];
  return parent === 'bookmarks' ? sectionBack('bookmarks', 'Bookmarks') : sectionBack('archive', 'Writing');
}
function sectionBack(parent, label) {
  return key('section:' + parent, '← ' + label, 'sectionBack');
}
const badge = (label) => '<span class="pageTag">' + label + '</span>';
const foldSearch8 = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’‘']/g, '')
    .trim()
    .toLowerCase();
let photoSequence = [...film],
  photoQuery = '',
  photoOrder = 'original',
  photoMode = 'grid';
function paintGallery() {
  const q = foldSearch8(photoQuery),
    grid = $('#frames');
  if (!grid) return;
  const ids = film.filter((n) => foldSearch8(T[n] + ' ' + (photoDesc[T[n]] || '')).includes(q));
  if (photoOrder === 'title') ids.sort((a, b) => T[a].localeCompare(T[b]));
  photoSequence = ids;
  $('#photoCount').textContent = ids.length + ' ' + (ids.length === 1 ? 'frame' : 'frames');
  grid.setAttribute('class', 'contact ' + (photoMode === 'rows' ? 'photoRows' : ''));
  grid.innerHTML =
    ids
      .map((n) =>
        linkSection(
          'picture:' + n,
          '<span class="negative"><img alt="' +
            escapeText(photoDesc[T[n]] || T[n]) +
            '" src="' +
            IMAGES[n] +
            '" loading="lazy"></span><span class="filmTitle"><small>' +
            pad(film.indexOf(n) + 1) +
            '</small>' +
            T[n] +
            '</span>',
          'frameLink',
        ),
      )
      .join('') ||
    emptyState('No photographs found', 'Try a different title or subject.', 'clearGallery', 'Show all');
  $$('.photoMode button').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.action === 'photoView:' + photoMode)),
  );
}
function gallery() {
  return (
    '<section class="imageIndex"><div class="darkroomHead"><h2>Photography</h2><span id="photoCount" role="status"></span></div><div class="catalogTools">' +
    findField('gallerySearch', 'Search the collection', 'Search photography', photoQuery) +
    '<select id="photoSort" aria-label="Sort photographs"><option value="original">Portfolio order</option><option value="title">Title</option></select><div class="lrView photoMode">' +
    key('photoView:grid', icon('grid'), '', 'Contact sheet') +
    key('photoView:rows', ui7('rows'), '', 'List view') +
    '</div></div><div id="frames"></div></section>'
  );
}
function initGallery() {
  const field = $('#gallerySearch'),
    order = $('#photoSort');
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
function largePic() {
  const n = film[idx];
  if (!photoSequence.includes(n)) photoSequence = [...film];
  const pos = photoSequence.indexOf(n),
    count = photoSequence.length,
    start = bound(pos - 3, 0, Math.max(0, count - 7));
  const strip = photoSequence
    .slice(start, start + 7)
    .map((i) =>
      key(
        'frame:' + i,
        '<img src="' + IMAGES[i] + '" alt="">',
        'filmCell' + (i === n ? ' current' : ''),
        escapeText(T[i]),
      ),
    )
    .join('');
  return (
    '<section class="fullpic"><div class="between">' +
    sectionBack('gallery', 'Photography') +
    '<span class="filmNum">' +
    pad(pos + 1) +
    ' / ' +
    pad(count) +
    '</span></div><div class="bigPhoto"><img alt="' +
    escapeText(photoDesc[T[n]] || T[n]) +
    '" src="' +
    IMAGES[n] +
    '"></div><div class="caption">' +
    (count > 1 ? key('step:-1', icon('l'), '', 'Previous photograph') : '<i></i>') +
    '<span aria-live="polite">' +
    T[n] +
    '</span>' +
    (count > 1 ? key('step:1', icon(), '', 'Next photograph') : '<i></i>') +
    '</div>' +
    (count > 1 ? '<div class="filmStrip">' + strip + '</div>' : '') +
    '</section>'
  );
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
/* Essays are fetched from their own /blog/<slug>/ pages the first time they open. */
const essayCache = new Map();
function prepEssay(body) {
  for (const a of body.querySelectorAll('a[href^="http"]')) {
    if (/^https?:\/\/(www\.)?kurtiskemple\.com(\/|$)/.test(a.getAttribute('href'))) continue;
    a.target = '_blank';
    a.rel = 'noopener';
  }
  return body.innerHTML;
}
// /blog/<slug>/ ships its essay in the page: as the body handed to the build,
// or already in the reader the build opened.
for (const body of document.querySelectorAll('main .essayBody[data-slug], main .words[data-essay]'))
  essayCache.set(body.dataset.slug || body.dataset.essay, prepEssay(body));
function essayBody(slug) {
  if (essayCache.has(slug)) return essayCache.get(slug);
  const page = URLs.archive + '/' + slug + '/';
  fetch(page)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.text();
    })
    .then((html) => {
      const body = new DOMParser().parseFromString(html, 'text/html').querySelector('.words[data-essay="' + slug + '"]');
      if (!body) throw new Error('missing body');
      essayCache.set(slug, prepEssay(body));
    })
    .catch(() => {
      essayCache.set(slug, '<p>This essay didn’t load. <a href="' + page + '" data-own-page>Reload it →</a></p>');
    })
    .finally(() => {
      for (const el of $$('.words[data-essay="' + slug + '"]')) el.innerHTML = essayCache.get(slug);
      holder?.onscroll?.();
    });
  return '<p class="essayLoading">Loading…</p>';
}
function reader(i) {
  let p = P[i];
  reading = i;
  return (
    '<article class="paper"><div class="texttools">' +
    returnToWriting() +
    '<div>' +
    key('smaller', 'A−', '', 'Decrease type size') +
    key('bigger', 'A+', '', 'Increase type size') +
    iconStar(i) +
    '</div><span class="readingProgress"></span></div><header><small>' +
    p.cat +
    ' &nbsp; / &nbsp; ' +
    date(i) +
    ' &nbsp; / &nbsp; ' +
    p.min +
    ' min</small><h2>' +
    p.title +
    '</h2><i>By Kurtis Kemple</i></header><div class="words" data-essay="' +
    p.slug +
    '" style="font-size:' +
    size +
    'px">' +
    essayBody(p.slug) +
    '</div><div class="articleend">' +
    key('copypost:' + i, 'Copy post as Markdown') +
    linkPost((i + 1) % P.length, 'Next essay →') +
    '</div></article>'
  );
}
const storyEpisode = SOURCE.episode.url;
const episodeCover8 = SOURCE.episode.src;

/* My story, podcast, publication and help */
function who() {
  const episode = ext(
    storyEpisode,
    '<img src="' +
      episodeCover8 +
      '" width="640" height="640" alt="">' +
      '<span class="epMeta"><span class="epShow">' +
      escapeText(SOURCE.episode.show) +
      '</span><strong>' +
      escapeText(SOURCE.episode.title) +
      ' <span>' +
      escapeText(SOURCE.episode.credit) +
      '</span></strong>' +
      '<span class="epTime">' +
      escapeText(SOURCE.episode.duration) +
      '</span></span>' +
      '<span class="listen">' +
      icon('play') +
      'Listen on Spotify ' +
      icon('up') +
      '</span>',
    'episode8',
  );
  return (
    '<section class="personalFile story8">' +
    '<header>' +
    pic(0) +
    '<div><span class="eyebrow">Kurtis Kemple</span><h2>My story</h2></div></header>' +
    '<div class="storyCopy"><p>In 2004 I woke up in a jail cell. I’d robbed a bank the day before and had no memory of it.</p>' +
    '<p>A year later, I sat in a courtroom and heard the judge say five to seven years. I decided right there that I wasn’t going to waste a minute of it. I taught myself to code in prison.</p></div>' +
    episode +
    '<div class="storyCopy"><p>I talked with Emily and Courtney about that morning, life after prison, and how I ended up studying black holes. My formal education ended with a GED, so I taught myself physics on nights and weekends. My ' +
    linkSection('research', 'research') +
    ' on black hole thermodynamics made it into <i>Physics Letters B</i>.</p>' +
    '<p>I lead developer experience at Sentry and wrote ' +
    linkSection('book', '<i>Effective DevRel</i>') +
    '. I also shoot street photography, ride my motorcycle, and advocate for ' +
    ext('life', 'second chances') +
    '.</p></div>' +
    '<div class="refs">' +
    ext('https://medium.com/@kurtiskemple/im-an-imposter-832418db8a45', 'I’m an Imposter ↗') +
    ext('work', 'LinkedIn ↗') +
    ext('lens', 'LensCulture ↗') +
    '</div>' +
    '<nav class="personalLinks" aria-label="More about Kurt">' +
    [
      ['archive', 'Writing', artList[0]],
      ['gallery', 'Photography', artList[1]],
      ['research', 'Research', artList[2]],
    ]
      .map(([dest, label, glyph]) => linkSection(dest, glyph + label + icon()))
      .join('') +
    '</nav></section>'
  );
}
function research() {
  return (
    '<section class="researchApp"><div class="researchMark">' +
    artList[2] +
    '<span>Independent research</span></div><h2>Research</h2><p>I study the mathematics of physical systems. My work on black hole thermodynamics appeared in <i>Physics Letters B</i>.</p><div class="researchIndex"><small>Publication</small>' +
    ext('doi', 'Physics Letters B · 140493 ' + icon('up')) +
    '<small>Research profile</small>' +
    ext('https://orcid.org/0009-0001-1482-6335', 'ORCID · 0009-0001-1482-6335 ' + icon('up')) +
    '<small>Notes in progress</small>' +
    ext('science', 'Science & Mathematics ' + icon('up')) +
    '</div><p class="researchNote">My notes on constraints, planning, and coordination are works in progress.</p>' +
    linkSection('science', 'Explore the interactive figures →', 'push') +
    '</section>'
  );
}
function help() {
  const topics = [
    [
      'Move between apps',
      'Each app has one window. Select a desktop icon to bring its window back to the desktop. Select its title, anything inside it, or the square button to open it full screen. The minus button returns it to its place on the desktop and the × closes it. The bottom bar switches between windows.',
    ],
    [
      'Arrange the desktop',
      'Drag a title bar to move a window, or right-click to bring it forward. Double-click the striped area to open it full screen. Use the corner to resize. Reset layout puts every window back in its place.',
    ],
    [
      'Read and save essays',
      'Press / to search writing. Select a topic to narrow the list. Use the star to bookmark an essay and the type controls to adjust its size. Bookmarks, wallpaper, and type size stay in this browser when local storage is available.',
    ],
    [
      'Browse collections',
      'Select a book, a photograph, or a record to see its details. Use the arrow keys to step through the results. On a phone, swipe left or right over a photograph. Use the arrow in the title bar to go back.',
    ],
    [
      'Try the instruments',
      'Sound Lab plays synthesized loops. Minimize it to keep listening or close it to stop. In Science, drag a figure or use its arrow keys to rotate it. Labs lets you change the patterns with sliders. Use SVG to save a drawing.',
    ],
  ];
  return (
    '<section class="manual"><div class="manualTitle">' +
    mac +
    '<h2>Desktop help</h2></div>' +
    topics
      .map(
        ([h, t], i) =>
          '<details ' + (!i ? 'open' : '') + '><summary>' + h + '</summary><p>' + t + '</p></details>',
      )
      .join('') +
    '</section>'
  );
}

/* App routing and navigation */
function renderPage(view, n) {
  if (view === 'archive' || view === 'bookmarks') return archive();
  if (view === 'gallery') return gallery();
  if (view === 'library') return shelfApp.markup;
  if (view === 'volume') return shelfApp.details(n);
  if (view === 'soundlab') return soundPage();
  if (view === 'science' || view === 'labs') return projectList(view);
  if (view === 'figure') return figures6.page(n);
  if (view === 'experiment') return labPage(n);
  if (view === 'vinyl') return vinylPage();
  if (view === 'record') return albumPage(n);
  if (view === 'picture') {
    idx = film.indexOf(n);
    return largePic();
  }
  if (view === 'read') return reader(n);
  if (view === 'about') return who();
  if (view === 'book')
    return (
      '<section class="collection bookInfo"><div class="bookart"><small>Kurtis Kemple</small><b>Effective<br>DevRel</b><div></div><strong>Apress</strong></div><div><small class="eyebrow">Kurtis Kemple · Apress</small><h2>Effective DevRel</h2><p>How do you decide what a developer relations team should work on? How do you know whether it worked?</p><p>I wrote this book about the strategy, day-to-day operations, and measurement behind developer relations.</p><div class="refs">' +
      ext('book', 'Find the book at Springer ↗') +
      (SOURCE.essays.metrics >= 0 ? linkPost(SOURCE.essays.metrics, 'Read my guide to metrics →') : '') +
      '</div></div></section>'
    );
  if (view === 'research') return research();
  if (view === 'help') return help();
}
let route = '',
  trail = [],
  holder;
function drawRoute(next, back = false) {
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
  const focused = document.activeElement,
    focusAction = focused && holder.contains(focused) ? focused.dataset?.action : '';
  route = next;
  holder.onscroll = null;
  holder.innerHTML = renderPage(name, id);
  holder.scrollTop = 0;
  writePath(back);
  titlePage(menus[name]);
  afterPage(name);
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
function afterPage(view) {
  const id = Number(route.split(':')[1]);
  if (view === 'library') shelfApp.init();
  if (view === 'gallery') initGallery();
  if (view === 'vinyl') initCrate();
  if (view === 'soundlab') syncStudio();
  if (view === 'figure') figures6.mount();
  if (view === 'experiment') labMount(id);
  if (view === 'archive' || view === 'bookmarks') writingInit();
  if (view === 'read') readingInit();
  if (view === 'picture') swipePhoto();
  if (view === 'record') side7(0);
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
    $$('[data-action="save:' + i + '"]').forEach((b) => {
      b.textContent = saved.has(i) ? '★' : '☆';
      b.title = (saved.has(i) ? 'Remove bookmark for ' : 'Bookmark ') + P[i].title;
      b.setAttribute('aria-label', b.title);
      b.setAttribute('aria-pressed', String(saved.has(i)));
    });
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
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    escapeView(e);
    return;
  }
  if (menu && ['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) {
    const controls = Array.from(dropdown.querySelectorAll('a,button'));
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
    dropdown.querySelector('a,button')?.focus();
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
// The landscape is drawn in wallpaper.js.

/* Original 32-unit icon artwork */
const art = (inner) =>
  '<svg viewBox="0 0 32 32" fill="none" stroke="#22223d" stroke-width="1.25" stroke-linejoin="round" aria-hidden="true">' +
  inner +
  '</svg>';
const mac = art(
  '<path fill="#ddd6bc" d="M6 2h20v23H6zM5 26h22v4H5z"/><rect x="8" y="4" width="16" height="14" rx="2.5" fill="#94e1d0"/><path d="M13 8v3m6-3v3m-6 2q3 4 6 0m-3 9h7M9 22h2"/>',
);
const artList = [
  art(
    '<path fill="#fca758" d="M2 6h10l3 3h15v18H2z"/><path fill="#fffef7" d="M6 4h15l5 5v14H6z"/><path d="M21 4v5h5M8 8h9M8 11h13"/><path fill="#ffdc55" d="M1 13h12l2-2h16l-2 16H3z"/><path stroke="#fff5b8" d="M4 15h9l3-2h12"/><path d="M7 24h6"/>',
  ),
  art(
    '<g transform="rotate(9 17 14)"><path fill="#e2d9f6" d="M6 3h22v24H6z"/></g><g transform="rotate(-9 15 16)"><path fill="#fff9e9" d="M4 6h22v23H4z"/><path fill="#95daf8" d="M6 8h18v16H6z"/><circle fill="#ffde58" cx="19" cy="12" r="2.2"/><path fill="#59b89c" d="m6 19 5-6 6 7 3-4 4 4v4H6z"/><path d="M10 26h10"/></g>',
  ),
  art(
    [0, 60, 120]
      .map(
        (a) =>
          '<ellipse stroke-width="1.8" transform="rotate(' +
          a +
          ' 16 16)" cx="16" cy="16" rx="15" ry="6"/>',
      )
      .join('') +
      '<circle cx="16" cy="16" r="4" fill="#ffe773"/><circle cx="23" cy="4" r="2.8" fill="#fa877e"/><circle cx="4" cy="19" r="2" fill="#92eee4"/>',
  ),
  art(
    '<path fill="#f87959" d="m4 7 17-5 6 3v22L10 31l-6-3z"/><path fill="#fff8df" d="m4 7 17-5 6 3-17 5z"/><path d="M10 10v21m4-2V9m3 4 7-2m-7 6 7-2"/><path stroke="#ffdd72" d="m6 11 2 1m-2 12 2 1"/>',
  ),
  art(
    '<path fill="#c0a5eb" d="M3 3h23l3 3v23H3z"/><path fill="#eee" d="M9 3h13v9H9z"/><path fill="#22223d" d="M17 3h3v7h-3z"/><path fill="#fffcde" d="M7 17h18v12H7z"/><path d="M10 20h12m-12 4h8"/>',
  ),
];
const file = art(
  '<path fill="#fff" d="M6 2h13l7 7v21H6z"/><path d="M19 2v7h7m-16 4h12m-12 4h12m-12 4h8"/>',
);

/* Interactive desktop Science preview */
const Science = (() => {
  // Only the three selected figures share this workspace.
  const plates = SOURCE.science;
  let plate = 0,
    params = [],
    yaw = 0.45,
    pitch = 0.66,
    roll = -0.31,
    projectionScale = 1,
    playing = false,
    detail = true,
    phase = 0,
    motionId = 0,
    lastFrame = 0;
  const { sin, cos, sqrt, PI, abs } = Math,
    tau = PI * 2,
    fixed = (x) => (Math.round(x * 100) / 100).toFixed(2),
    fmt = (x) => Math.round(x * 10) / 10;
  const white = '#f3f8ff',
    ice = '#a2cfff',
    green = '#d3ff86',
    navy = '#123990';
  function viewPoint(x, y, z) {
    const u = x * cos(yaw) - y * sin(yaw),
      v = x * sin(yaw) + y * cos(yaw),
      b = v * sin(pitch) - z * cos(pitch);
    return [
      projectionScale * (u * cos(roll) - b * sin(roll)),
      projectionScale * (u * sin(roll) + b * cos(roll)),
      v * cos(pitch) + z * sin(pitch),
    ];
  }
  const XY = (p) => fmt(p[0]) + ' ' + fmt(p[1]);
  function trace(fn, n, from = 0, to = tau) {
    let d = '';
    for (let j = 0; j <= n; j++) d += (j ? 'L' : 'M') + XY(fn(from + (j * (to - from)) / n));
    return d;
  }
  const line = (d, color = white, w = 1, o = 1, dash = '') =>
    '<path d="' +
    d +
    '" fill="none" stroke="' +
    color +
    '" stroke-width="' +
    w +
    '" stroke-linecap="round" opacity="' +
    o +
    '" ' +
    (dash ? 'stroke-dasharray="' + dash + '"' : '') +
    '/>';
  const ring = (x, y, r, color, w = 1, opacity = 0.6, dash = '') =>
    '<circle cx="' +
    fmt(x) +
    '" cy="' +
    fmt(y) +
    '" r="' +
    fmt(r) +
    '" stroke="' +
    color +
    '" stroke-width="' +
    w +
    '" fill="none" opacity="' +
    opacity +
    '" stroke-dasharray="' +
    dash +
    '"/>';
  const dot = (p, r = 3, color = green) =>
    '<circle cx="' + fmt(p[0]) + '" cy="' + fmt(p[1]) + '" r="' + r + '" fill="' + color + '"/>';
  const label = (p, str, align = 'middle', color = green, sz = 13) =>
    '<text x="' +
    fmt(p[0]) +
    '" y="' +
    fmt(p[1]) +
    '" text-anchor="' +
    align +
    '" fill="' +
    color +
    '" stroke="' +
    navy +
    '" stroke-width="3" paint-order="stroke" font-family="Menlo,monospace" font-size="' +
    sz +
    '">' +
    str +
    '</text>';
  function draft() {
    let d = '';
    for (let i = 0; i < 120; i++) {
      let a = (i * tau) / 120,
        r = i % 10 === 0 ? 210 : i % 5 === 0 ? 214 : 217;
      d += 'M' + XY([r * cos(a), r * sin(a)]) + 'L' + XY([221 * cos(a), 221 * sin(a)]);
    }
    return (
      line(d, ice, 0.85, 0.74) +
      ring(0, 0, 215, ice, 0.67, 0.5, '2 5') +
      ring(0, 0, 152, ice, 0.75, 0.34, '5 5') +
      line('M-298 0H298M0 -228V228', ice, 0.7, 0.55, '8 5 2 5') +
      line('M-5 0h10M0 -5v10', white, 1.5) +
      [0, 1, 2, 3]
        .map((i) =>
          label(
            [
              [247, 4],
              [0, 242],
              [-243, 4],
              [0, -231],
            ][i],
            i * 90 + '°',
            'middle',
            ice,
            10,
          ),
        )
        .join('')
    );
  }
  const guides = draft();
  function projected(fn, n, paths, a = 0, b = tau) {
    let prev = fn(a),
      last = -1;
    for (let k = 1; k <= n; k++) {
      const p = fn(a + ((b - a) * k) / n),
        slot = p[2] < -45 ? 0 : p[2] < 35 ? 1 : 2;
      paths[slot] += (last === slot ? '' : 'M' + XY(prev)) + 'L' + XY(p);
      last = slot;
      prev = p;
    }
  }
  function mesh(paths) {
    return paths.map((d, i) => line(d, white, [0.78, 0.92, 1.03][i], [0.25, 0.56, 0.94][i])).join('');
  }
  function ribbon(fn, n, limit = tau, width = 2.75) {
    let edges = [],
      len = limit / n;
    for (let j = 0; j < n; j++) {
      let a = fn(j * len),
        b = fn((j + 1) * len);
      edges.push({
        d:
          'M' +
          XY([a[0] - 0.033 * (b[0] - a[0]), a[1] - 0.033 * (b[1] - a[1])]) +
          'L' +
          XY([b[0] + 0.033 * (b[0] - a[0]), b[1] + 0.033 * (b[1] - a[1])]),
        z: (a[2] + b[2]) / 2,
      });
    }
    let out = '';
    for (let part = 0; part < 16; part++) {
      let d = edges
        .filter((e) => bound(Math.floor(((e.z + 236) / 472) * 16), 0, 15) === part)
        .map((e) => e.d)
        .join('');
      if (d) out += line(d, navy, width + 1.75, 0.82) + line(d, green, width, 0.72 + (0.28 * part) / 15);
    }
    let tip = fn((phase % 1) * limit);
    return out + dot(tip, 6, navy) + dot(tip, 4.8) + dot(tip, 2, white);
  }
  function diagram() {
    let d = detail ? guides : '',
      meshLines = ['', '', ''],
      legend = '',
      remark = '',
      caption = '',
      stroke = 0;
    let [a, b] = params;
    if (plate === 0) {
      let [p, q] = [
        [2, 3],
        [2, 5],
        [3, 4],
        [3, 7],
      ][a];
      const R = 150;
      function torus(u, v) {
        let rr = R + b * cos(v);
        return viewPoint(rr * cos(u), rr * sin(u), b * sin(v));
      }
      for (let i = 0; i < 50; i++) projected((t) => torus((tau * i) / 50, t), 44, meshLines);
      for (let i = 0; i < 22; i++) projected((t) => torus(t, (tau * i) / 22), 104, meshLines);
      d += mesh(meshLines) + ribbon((t) => torus(t * p, t * q), 540);
      if (detail) {
        let a1 = viewPoint(R * cos(yaw), -R * sin(yaw), 0),
          b1 = viewPoint((R + b) * cos(yaw), -(R + b) * sin(yaw), 0);
        d +=
          line('M0 0L' + XY(b1), green, 1.2) +
          dot([0, 0], 2.5) +
          dot(a1, 3) +
          dot(b1, 3) +
          label([a1[0] * 0.47, a1[1] * 0.47 - 7], 'R') +
          label([(b1[0] + a1[0]) / 2, (b1[1] + a1[1]) / 2 - 8], 'r');
      }
      legend = 'R = 150 &nbsp; r = ' + b;
      caption = 'T(' + p + ', ' + q + ')';
      remark = ['Trefoil knot', 'Cinquefoil knot', 'T(3, 4) torus knot', 'T(3, 7) torus knot'][a];
    } else if (plate === 1) {
      const f = [
          [1, 2, 3],
          [2, 3, 5],
          [3, 4, 7],
          [5, 7, 9],
        ][a],
        fn = (t) =>
          viewPoint(132 * sin(f[0] * t + (b * PI) / 180), 132 * sin(f[1] * t), 132 * cos(f[2] * t));
      if (detail)
        for (let i = 0; i < 3; i++) {
          const index = [0, 1, 2].filter((v) => v !== i);
          for (let sign of [-1, 1])
            for (let sign2 of [-1, 1]) {
              let p = [0, 0, 0];
              p[index[0]] = sign * 132;
              p[index[1]] = sign2 * 132;
              p[i] = -132;
              let x = viewPoint(...p);
              p[i] = 132;
              d += line('M' + XY(x) + 'L' + XY(viewPoint(...p)), ice, 0.8, 0.67, '4 3');
            }
        }
      for (let i = 0; i < 6; i++)
        d += line(
          trace(
            (t) =>
              viewPoint(
                132 * sin(f[0] * t + ((b - i * 4 - 4) * PI) / 180),
                132 * sin(f[1] * t),
                132 * cos(f[2] * t),
              ),
            480,
          ),
          white,
          0.95,
          0.68 - i * 0.085,
        );
      d += ribbon(fn, 660);
      legend = 'δ = ' + b + '°';
      caption = f.join(' ∶ ');
      remark = 'Harmonic projection';
    } else {
      const strip = (t, v) =>
        viewPoint(
          (150 + v * cos((a * t) / 2)) * cos(t),
          (150 + v * cos((a * t) / 2)) * sin(t),
          v * sin((a * t) / 2),
        );
      for (let i = 0; i < 80; i++) projected((v) => strip((i * tau) / 80, v), 8, meshLines, -b, b);
      for (let i = 1; i < 22; i++) projected((t) => strip(t, -b + (2 * b * i) / 22), 144, meshLines);
      d += mesh(meshLines) + ribbon((t) => strip(t, b), 576, 2 * tau);
      legend = '−' + b + ' ≤ v ≤ ' + b;
      caption = 'n = ' + a;
      remark = 'One continuous edge';
    }
    return { d, legend, caption, remark };
  }
  function imageSVG(d, download = false) {
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-312 -250 624 500" ' +
      (download ? 'width="1872" height="1500"' : '') +
      '>' +
      (download ? '<rect x="-312" y="-250" width="624" height="500" fill="#123990"/>' : '') +
      '<g transform="scale(' +
      Math.min(1, 1.035 / projectionScale) +
      ')">' +
      d +
      '</g></svg>'
    );
  }
  const numbers = ['01', '03', '04'];
  const savedViews = new Map();
  const slider = svg(
    '<path d="M2 7h5m4 0h11M2 17h11m4 0h5"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
  );
  const markup = `<div class="bpBody"><div class="bpStage">
    <div class="bpHead">${key('bp:prev', icon('l'), 'bpArrow', 'Previous figure')}<div class="bpNames"><span id="bpNum"></span><select id="bpSelect" aria-label="Choose a diagram">${plates.map((p, i) => '<option value="' + i + '">' + p.title + '</option>').join('')}</select><span aria-hidden="true">⌄</span></div>${key('bp:next', icon(), 'bpArrow', 'Next figure')}</div>
    <div class="bpView"><div id="bpCanvas" tabindex="0" role="img"></div><span id="bpMetric"></span><span id="bpValue"></span></div>
    <div class="bpStrip">${key('bp:spin', icon('play') + 'Play', 'bpPlay', 'Play rotation')}${key('bp:tools', slider + '<span>Controls</span>', 'bpTools', 'Open controls and notes')}${key('bp:save', 'SVG ↓', 'bpSave', 'Export current figure as SVG')}</div>
  </div><aside class="bpNotes"><div class="bpMeta"></div><h2 id="bpTitle"></h2><p id="bpNotes"></p><div class="bpFormula"></div><div id="bpParams"></div><div class="bpUtilities">${key('bp:guides', 'Guides', 'bpGuides')}${key('bp:reset', '↺ Reset', 'bpReset')}</div><small>Drag the drawing or use the arrow keys to rotate it.</small></aside></div>`;
  let root, surface, anchor, controls;
  const get = (s) => root.querySelector(s);
  function draw() {
    const fig = diagram();
    surface.innerHTML = imageSVG(fig.d);
    get('#bpMetric').textContent = fig.caption;
    get('#bpValue').innerHTML = fig.legend;
    get('#bpTitle').textContent = fig.remark;
  }
  function setMotion(on) {
    playing = on;
    const b = get('.bpPlay'),
      title = on ? 'Pause' : 'Play';
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', title + ' rotation');
    b.title = title + ' rotation';
    b.innerHTML = icon(on ? 'pause' : 'play') + title;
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
      phase = (phase + dt * 0.000088) % 1;
      yaw += dt * 0.0002;
      draw();
    }
    motionId = requestAnimationFrame(frame);
  }
  function sync() {
    params.forEach((n, i) => {
      const label =
        plates[plate].labels && !i ? plates[plate].labels[n] : String(n) + (plate === 1 && i ? '°' : '');
      get('#adjust' + i).value = String(n);
      get('#adjust' + i).setAttribute('aria-valuetext', label);
      get('#answer' + i).textContent = label;
    });
    get('.bpGuides').setAttribute('aria-pressed', String(detail));
    draw();
  }
  function select(id, reset = false) {
    setMotion(false);
    anchor = null;
    if (!reset && params.length) savedViews.set(plate, { params: [...params], yaw, pitch, phase, detail });
    plate = id;
    const card = plates[id],
      old = reset ? null : savedViews.get(id);
    if (old) {
      ({ params, yaw, pitch, phase, detail } = old);
    } else {
      params = card.params.map((s) => s[4]);
      yaw = [0.45, 0.35, -0.74][id];
      pitch = [0.66, 0.44, 0.62][id];
      phase = 0.087;
      detail = true;
    }
    get('#bpSelect').value = String(id);
    get('#bpNum').textContent = 'Fig. ' + numbers[id];
    get('.bpMeta').textContent = card.type + '  /  Fig. ' + numbers[id];
    get('#bpNotes').textContent = card.desc;
    get('.bpFormula').innerHTML = card.formula;
    surface.setAttribute('aria-label', card.title + '. Drag or use the arrow keys to rotate.');
    get('#bpParams').innerHTML = card.params
      .map(
        ([text, min, max, step], i) =>
          '<div><label for="adjust' +
          i +
          '">' +
          text +
          '</label><output for="adjust' +
          i +
          '" id="answer' +
          i +
          '"></output><input type="range" id="adjust' +
          i +
          '" min="' +
          min +
          '" max="' +
          max +
          '" step="' +
          step +
          '"></div>',
      )
      .join('');
    params.forEach(
      (_, i) =>
        (get('#adjust' + i).oninput = (e) => {
          params[i] = +e.target.value;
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
    b.innerHTML = expand ? icon('l') + '<span>Compact</span>' : slider + '<span>Controls</span>';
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
      detail = !detail;
      sync();
    }
    if (k === 'reset') select(plate, true);
    if (k === 'save') {
      const a = document.createElement('a');
      a.download = 'Kemple-Fig-' + numbers[plate] + '-' + plates[plate].title.replaceAll(' ', '-') + '.svg';
      a.href = URL.createObjectURL(new Blob([imageSVG(diagram().d, true)], { type: 'image/svg+xml' }));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
  }
  function init() {
    root = $('#science');
    surface = get('#bpCanvas');
    get('#bpSelect').onchange = (e) => select(+e.target.value);
    surface.onpointerdown = (e) => {
      if (e.button > 0 || e.ctrlKey) return;
      setMotion(false);
      surface.setPointerCapture(e.pointerId);
      anchor = [e.clientX, e.clientY, yaw, pitch];
    };
    surface.onpointermove = (e) => {
      if (!anchor) return;
      let speed = 4.1 / Math.max(200, Math.min(surface.clientWidth, surface.clientHeight));
      yaw = anchor[2] + (e.clientX - anchor[0]) * speed;
      pitch = anchor[3] + (e.clientY - anchor[1]) * speed;
      draw();
    };
    surface.onlostpointercapture = () => (anchor = null);
    surface.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.stopPropagation();
      e.preventDefault();
      setMotion(false);
      yaw += 0.09 * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft'));
      pitch += 0.09 * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp'));
      draw();
    };
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) setMotion(false);
    });
    select(0);
  }
  return {
    markup,
    init,
    action,
    setExpanded,
    pause: () => setMotion(false),
    openCurve: () => {
      if (plate !== 1) select(1);
    },
  };
})();

const extraIDs = ['library', 'vinyl', 'labs'];

/* Library, including fallback jacket layouts */
const shelfApp = (() => {
  const books = SOURCE.books;
  const shelves = [
    ['all', 'All'],
    ['currently-reading', 'Reading'],
    ['read', 'Read'],
    ['to-read', 'To read'],
    ['did-not-finish', 'Did not finish'],
  ];
  const status = {
    'currently-reading': 'Currently reading',
    read: 'Read',
    'to-read': 'To read',
    'did-not-finish': 'Did not finish',
  };
  const clean = (s) => escapeText(String(s ?? ''));
  const credit = (b) => b.author || (b.publisher ? 'Published by ' + b.publisher : 'Author unlisted');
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
  const tones = [
    ['#193f57', '#f7eece'],
    ['#8f3d39', '#ffeaca'],
    ['#f4c15e', '#362528'],
    ['#385441', '#f5eed6'],
    ['#392e53', '#ffd788'],
    ['#e3d5b3', '#212841'],
  ];
  const stars = (b) =>
    b.rating
      ? '<span class="lrStars" aria-label="' +
        b.rating +
        ' out of five stars">' +
        '★'.repeat(b.rating) +
        '☆'.repeat(5 - b.rating) +
        '</span>'
      : '';
  const current = books.filter((x) => x.shelf === 'currently-reading');
  let shelf = 'all',
    search = '',
    sortBy = 'added',
    results = [],
    view = 'grid',
    group = [];
  function jacket(b) {
    if (b.cover)
      return (
        '<span class="lrCover"><img decoding="async" loading="lazy" alt="" width="' +
        b.cover.w +
        '" height="' +
        b.cover.h +
        '" src="' +
        b.cover.src +
        '"></span>'
      );
    const [cloth, ink] = tones[Number(b.id) % tones.length];
    return (
      '<span class="lrCover"><span class="lrCloth" style="background:' +
      cloth +
      ';color:' +
      ink +
      '"><i>✦</i><span class="lrClothTitle" style="font-size:' +
      (b.title.length > 70 ? '8' : b.title.length > 40 ? '10' : '13') +
      'cqw">' +
      clean(b.title) +
      '</span><small>' +
      clean(credit(b)) +
      '</small></span></span>'
    );
  }
  const card = (b, prefix) =>
    linkSection(
      prefix + ':' + b.id,
      jacket(b) +
        '<span class="lrMeta"><strong>' +
        clean(b.title) +
        '</strong><small>' +
        clean(credit(b)) +
        '</small>' +
        stars(b) +
        '</span>',
      'lrCard',
    );
  const gridIcon = icon('grid'),
    rowIcon = svg('<path d="M3 5h18M3 12h18M3 19h18"/>');
  const briefs = SOURCE.briefs;
  function nowReading(b, preview) {
    const [title, description, short, author] = briefs[b.id] || [b.title, b.author, b.author, b.author];
    const copy =
      '<span class="currentText"><strong>' +
      clean(title) +
      '</strong><span class="currentAuthor">' +
      clean(author) +
      '</span><span class="currentLong">' +
      clean(description) +
      '</span><span class="currentShort">' +
      clean(short) +
      '</span></span>';
    return linkSection(
      'volume:' + b.id,
      jacket(b) + copy,
      preview ? 'lrJacket' : 'lrCard nowCard',
      title + '. ' + description,
    );
  }
  const pocket =
    '<div id="lrPocket"><div class="pocketHead"><h3>Currently reading</h3></div><div class="lrPair">' +
    current.map((b) => nowReading(b, true)).join('') +
    '</div></div>';
  const markup = `<section class="lrMain bookRoom"><aside class="shelfRail"><h2>Library</h2><div class="lrTabs">${shelves.map(([id, name], i) => key('shelf:' + id, ui7(['shelf', 'reading', 'check', 'bookmark', 'pause'][i]) + '<span>' + name + '</span><b>' + books.filter((b) => id === 'all' || b.shelf === id).length + '</b>', 'lrShelf')).join('')}</div></aside><div class="shelfBody">
 <div class="lrTools"><div class="lrFind">${findField('lrSearch', 'Title, author or ISBN', 'Search books')}<select id="lrSort" aria-label="Sort books"><option value="added">Recently added</option><option value="title">Title</option><option value="author">Author</option><option value="rating">Rating</option></select><div class="lrView">${key('shelfView:grid', gridIcon, '', 'Book covers')}${key('shelfView:list', rowIcon, '', 'List view')}</div></div></div>
 <section id="lrCurrent"><h3>Currently reading</h3><div class="lrCurrentRow">${current.map((b) => nowReading(b, false)).join('')}</div></section>
 <div id="lrSummary" class="lrSmall" role="status"></div><div id="lrResults"></div></div></section>`;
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
    $$('.lrShelf').forEach((el) =>
      el.setAttribute('aria-pressed', String(el.dataset.action === 'shelf:' + shelf)),
    );
    $$('#app-library .lrView button').forEach((el) =>
      el.setAttribute('aria-pressed', String(el.dataset.action === 'shelfView:' + view)),
    );
    $('#lrSummary').textContent =
      (shelf === 'all' ? 'All books' : status[shelf]) +
      '  /  ' +
      results.length +
      ' ' +
      (results.length === 1 ? 'title' : 'titles');
    const out = $('#lrResults');
    out.setAttribute('class', 'lrBooks ' + (view === 'list' ? 'lrList' : 'lrGrid'));
    out.innerHTML = results.length
      ? results.map((b) => card(b, 'volume')).join('')
      : '<div class="lrEmpty"><p>No books match this search.</p>' +
        key('clearbooks', 'Show all books', 'push') +
        '</div>';
  }
  function details(id) {
    const b = idMap.get(String(id));
    if (!b) return markup;
    if (!group.includes(b)) group = books;
    const i = group.indexOf(b);
    const facts = [
      ['Pages', b.pages?.toLocaleString('en-US')],
      ['First published', b.year < 0 ? Math.abs(b.year) + ' BCE' : b.year],
      ['Publisher', b.author && b.publisher],
      ['Format', b.format],
      ['ISBN', b.isbn13],
    ].filter((x) => x[1]);

    return `<section class="collection lrDetail"><div class="lrNav between">${sectionBack('library', 'Library')}<span>${i + 1} / ${group.length}</span><div class="row">${group.length > 1 ? key('turnbook:-1', icon('l'), '', 'Previous book') + key('turnbook:1', icon(), '', 'Next book') : ''}</div></div><div class="lrSpread">${jacket(b)}<div><div class="lrSmall">${status[b.shelf]}</div><h2>${clean(b.title)}</h2><p class="lrBy">${[credit(b), ...b.additionalAuthors].map(clean).join(', ')}</p>${briefs[b.id] ? '<p class="bookSynopsis">' + clean(briefs[b.id][1]) + '</p>' : ''}${stars(b)}${b.review ? '<blockquote>' + clean(b.review) + '</blockquote>' : ''}<dl>${facts.map(([k, v]) => '<dt>' + k + '</dt><dd>' + clean(v) + '</dd>').join('')}</dl></div></div></section>`;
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
  return { markup, pocket, init, details, action, choose, ids: books.map((b) => b.id) };
})();

/* Additional desktop icons and sample record sleeves */
const newArt = [
  art(
    '<path fill="#665f88" d="M2 26h28v4H2z"/><path fill="#ffaa80" d="M3 4h7v22H3z"/><path fill="#ffe57f" d="M10 7h6v19h-6z"/><path fill="#87d9bf" d="m16 6 7-2 6 20-7 2z"/><path d="M3 9h7M3 22h7m0-11h6m-6 11h6m1-12 7-2m-3 14 7-2"/><path stroke="#fff7db" d="M5 12v7m8-5v5m8-7 2 7"/>',
  ),
  art(
    '<path fill="#f794b0" d="M1 4h24v24H1z"/><path d="m3 24 10-16 9 16z" stroke="#fff9db"/><circle cx="18" cy="16" r="13" fill="#292844"/><circle cx="18" cy="16" r="9.5" stroke="#5d5b7d"/><path d="m8.5 12 4-5 3.3 4.5L12 15zm19 8-4 5-3-4 3-4z" fill="#bcadf0" stroke="none"/><circle cx="18" cy="16" r="5" fill="#ffb87e"/><circle cx="18" cy="16" r="1.2" fill="#fffbed"/>',
  ),
  art(
    '<path fill="#e8eeff" d="M11 2h10v3h-2v7l10 14q1 3-3 3H6q-4 0-3-3l10-14V5h-2Z"/><path fill="#6ed6b2" d="M9 19q4-3 8-1t6 0l6 8q1 3-3 3H6q-4 0-3-3Z"/><path d="M13 5h6m-6 4h3m-3 3h3"/><circle cx="13" cy="23" r="2" fill="#ffdc70"/><circle cx="21" cy="25" r="1" fill="white"/><circle cx="25" cy="8" r="2" fill="#94ede0"/><circle cx="28" cy="3" r="1" fill="#ffcf71"/>',
  ),
];
// The crate: [artist, title, year, format, pressing, paper, ink, cover, discogs, spotify].
// A record without a cover photo gets a generated line-pattern sleeve.
const records = SOURCE.records;
const sleeveArt = new Map();
function sleeve(n) {
  if (sleeveArt.has(n)) return sleeveArt.get(n);
  const [artist, title, , , , paper, ink, cover] = records[n];
  if (cover) {
    const html =
      '<span class="jacketArt hasCover" style="--paper:' +
      paper +
      ';--print:' +
      ink +
      '"><img src="' +
      cover +
      '" alt="" loading="lazy" decoding="async"></span>';
    sleeveArt.set(n, html);
    return html;
  }
  let paths = '';
  for (let i = 0; i < 25; i++) {
    const a = i / 24;
    let d = '';
    for (let j = 0; j <= 144; j++) {
      const t = (j * Math.PI) / 72;
      const x =
        110 +
        Math.cos(t * (1 + (n % 3)) + a * (n % 2 ? 1.8 : 0.85)) * ((n % 2 ? 40 : 72) + a * 28) +
        11 * Math.cos(3 * t + a * 3);
      const y = 95 + Math.sin(t * (2 + (n % 4)) + 0.2 * n) * (33 + 49 * a) + 8 * Math.cos(t * 3 - a * 2);
      d += (j ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    paths += '<path stroke-width="1.25" d="' + d + '"/>';
  }
  const html =
    '<span class="jacketArt" style="--paper:' +
    paper +
    ';--print:' +
    ink +
    '"><strong>' +
    title +
    '</strong>' +
    svg(paths, '0 0 220 190') +
    '<small>' +
    artist +
    '</small></span>';
  sleeveArt.set(n, html);
  return html;
}
const recordPreview =
  '<div class="waxPreview">' +
  linkSection(
    'vinyl',
    '<span class="sampleTag">' + records.length + ' records</span><span class="sleeveStack">' +
      sleeve(2) +
      sleeve(1) +
      sleeve(0) +
      '<i class="waxDisc"></i></span><span class="waxLink">Browse vinyl →</span>',
    'waxAnchor',
  ) +
  '</div>';
let crateQuery = '',
  crateGenre = 'All formats',
  crateSort = 'index',
  crateIDs = [];
function vinylPage() {
  const genres = ['All formats', ...new Set(records.map((r) => r[3]))];
  return (
    '<section class="collection waxPage"><div class="crateTop">' +
    ui7('disc') +
    '<h2>Vinyl</h2>' +
    badge(records.length + ' records') +
    '</div><div class="catalogTools">' +
    findField('crateQ', 'Artist or album', 'Search vinyl') +
    '<select id="crateG" aria-label="Format">' +
    genres.map((g) => '<option>' + g + '</option>').join('') +
    '</select><select id="crateS" aria-label="Sort records"><option value="index">Collection order</option><option value="artist">Artist</option><option value="title">Album</option><option value="year">Year</option></select></div><div class="countline" id="crateCount" role="status"></div><div id="crate"></div></section>'
  );
}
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
  $('#crate').innerHTML =
    crateIDs
      .map((i) => {
        const [artist, title, year] = records[i];
        return linkSection(
          'record:' + i,
          sleeve(i) + '<strong>' + title + '</strong><small>' + artist + ' · ' + year + '</small>',
          'waxCard',
        );
      })
      .join('') ||
    '<div class="noMatch">No records match. ' +
      key('resetCrate', 'Clear filters', 'sectionBack') +
      '</div>';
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
function albumPage(i) {
  const [artist, title, year, format, pressing, , ink, , discogs, spotify] = records[i];
  const group = crateIDs.includes(i) ? crateIDs : records.map((_, j) => j);
  const pos = group.indexOf(i);
  const links = [
    spotify ? ext(spotify, 'Listen on Spotify ↗') : '',
    discogs ? ext(discogs, 'This pressing on Discogs ↗') : '',
  ].join('');
  return (
    '<section class="collection waxDetail"><div class="lrNav between">' +
    sectionBack('vinyl', 'Vinyl') +
    '<span>' +
    (pos + 1) +
    ' / ' +
    group.length +
    '</span>' +
    '<div class="row">' +
    (group.length > 1
      ? key(
          'otherAlbum:' + group[(pos - 1 + group.length) % group.length],
          icon('l'),
          '',
          'Previous record',
        ) + key('otherAlbum:' + group[(pos + 1) % group.length], icon(), '', 'Next record')
      : '') +
    '</div></div><div class="albumSpread"><div class="albumOut"><span class="blackDisc" style="--press:' +
    ink +
    '"></span>' +
    sleeve(i) +
    '</div><div><p>' +
    artist +
    '</p><h2>' +
    title +
    '</h2><div class="monoLine">' +
    year +
    ' · ' +
    format +
    '</div>' +
    '<p class="pressing">' +
    escapeText(pressing) +
    '</p>' +
    (links ? '<div class="refs">' + links + '</div>' : '') +
    '</div></div></section>'
  );
}
const intervalNames = SOURCE.intervals;

/* Sound Lab controls and oscilloscope */
let scopeMode = 'waves',
  speed7 = 1;
function soundPage() {
  return (
    '<section class="synthPage"><header class="synthTitle"><h2>Sound Lab</h2><span id="runningLamp"></span></header><div class="soundPanel"><div class="scopeHead between"><div><small id="intervalName"></small><h3 id="studyName"></h3></div><span id="ratioRead"></span></div><canvas id="soundScope" width="1200" height="372" aria-label="Frequency ratio display"></canvas><div class="scopeStrip"><div>' +
    key('scope:waves', 'Waves') +
    key('scope:xy', 'X / Y') +
    '</div><span id="scopeLegend"></span></div></div><div class="deskKnobs"><div class="scopeTools">' +
    key('tone:-1', icon('l'), '', 'Previous study') +
    key('play', 'Play', 'bigPlay', 'Play study') +
    key('tone:1', icon(), '', 'Next study') +
    '</div><label>Speed<select id="studioRate" aria-label="Loop speed">' +
    [0.5, 0.75, 1, 1.25, 1.5].map((n) => '<option value="' + n + '">' + n + '×</option>').join('') +
    '</select></label><label>Volume<input id="studioVolume" aria-label="Volume" type="range" min="0" max="100"></label></div><div class="studyList">' +
    tunes
      .map(([name, p, q], i) =>
        key(
          'study:' + i,
          '<span>' +
            pad(i + 1) +
            '</span><strong>' +
            name +
            '</strong><span>' +
            intervalNames[i] +
            '</span><b>' +
            p +
            ' ∶ ' +
            q +
            '</b>',
          'studyRow',
        ),
      )
      .join('') +
    '</div><p class="soundNote" id="ratioNote"></p></section>'
  );
}
function paintScope() {
  if (!$('#soundScope')) return;
  const [, p, q] = tunes[track];
  $$('.scopeStrip button').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.action === 'scope:' + scopeMode)),
  );
  $('#scopeLegend').textContent = scopeMode === 'waves' ? 'High + low' : 'Phase portrait';
  $('#runningLamp').textContent = playing ? 'Playing' : 'Stopped';
  $('#runningLamp').classList.toggle('lit', playing);
  $('#ratioNote').textContent =
    'For every ' +
    q +
    ' cycles of the lower voice, the higher voice completes ' +
    p +
    '. ' +
    (scopeMode === 'waves'
      ? 'Switch to X / Y to trace one voice against the other.'
      : 'The two voices set the horizontal and vertical positions of the moving point.');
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
// A canvas in the page shows the first frame the build drew for it until the
// script draws its own.
function drawn(c) {
  if (c?.hasAttribute('data-frame')) {
    c.removeAttribute('data-frame');
    c.style.backgroundImage = '';
  }
  return c;
}
function drawStudio(t) {
  const c = drawn($('#soundScope'));
  if (!c) return;
  const ctx = c.getContext('2d'),
    w = c.width || 1280,
    h = c.height || 330,
    [, p, q] = tunes[track];
  ctx.fillStyle = '#232341';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#414063';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    ctx.moveTo((i * w) / 32, 0);
    ctx.lineTo((i * w) / 32, h);
  }
  for (let i = 0; i <= 8; i++) {
    ctx.moveTo(0, (h * i) / 8);
    ctx.lineTo(w, (h * i) / 8);
  }
  ctx.stroke();
  if (scopeMode === 'xy') {
    ctx.beginPath();
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = '#a7f6da';
    for (let j = 0; j <= 1000; j++) {
      let a = (j / 1000) * Math.PI * 2;
      ctx.lineTo(w * (0.5 + 0.39 * Math.sin(q * a)), h * (0.5 + 0.42 * Math.sin(p * a + 0.37)));
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.fillStyle = '#ffa5c9';
    ctx.arc(
      w * (0.5 + 0.39 * Math.sin(q * t * 0.001)),
      h * (0.5 + 0.42 * Math.sin(p * t * 0.001 + 0.37)),
      9,
      0,
      2 * Math.PI,
    );
    ctx.fill();
    return;
  }
  [p, q].forEach((f, j) => {
    ctx.beginPath();
    ctx.lineWidth = 4;
    ctx.strokeStyle = ['#a7f6da', '#ffaece'][j];
    for (let i = 0; i <= 640; i++) {
      const y = h / 2 + h * 0.39 * Math.sin(f * ((i * Math.PI) / 320 - t * 0.00072));
      ctx.lineTo((i * w) / 640, y);
    }
    ctx.stroke();
  });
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

/* Lab plots and SVG downloads */
const labsData = SOURCE.labs;
const settings6 = labsData.map((l) => l.params.map((p) => p[3]));
const shapes6 = new Map();
function plotLab(n, args, size = 125) {
  let d = '';
  if (n === 0) {
    const [a, b, r] = args,
      m = size,
      step = 340 / m;
    let val = [];
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= m; i++) {
        const x = (Math.PI * i) / m,
          y = (Math.PI * j) / m;
        val.push(Math.sin(a * x) * Math.sin(b * y) + (r / 100) * Math.sin(b * x) * Math.sin(a * y));
      }
    if (a === b && r === -100)
      return '<svg viewBox="0 0 400 400" aria-label="Zero displacement"><text fill="#a5f8ca" x="200" y="205" font-size="17" text-anchor="middle">The modes cancel everywhere</text></svg>';
    for (let y = 0; y < m; y++)
      for (let x = 0; x < m; x++) {
        const i = y * (m + 1) + x,
          pts = [
            [x, y],
            [x + 1, y],
            [x + 1, y + 1],
            [x, y + 1],
          ],
          v = [val[i], val[i + 1], val[i + m + 2], val[i + m + 1]],
          hits = [];
        for (let j = 0; j < 4; j++) {
          const k = (j + 1) % 4;
          if (v[j] > 0 === v[k] > 0) continue;
          const f = v[j] / (v[j] - v[k]);
          hits.push(pts[j].map((z, l) => (30 + step * (z + f * (pts[k][l] - z))).toFixed(2)).join(' '));
        }
        if (hits.length === 4 && v.reduce((s, t) => s + t, 0) > 0 === v[0] > 0) hits.unshift(hits.pop());
        for (let j = 0; j < hits.length; j += 2) d += 'M' + hits[j] + 'L' + hits[j + 1];
      }
    d += 'M30 30H370V370H30Z';
  } else {
    for (let j = 0; j <= 360; j++) {
      let a = (j * args[1] * Math.PI) / 180,
        r = 174 * Math.sin(a * args[0]);
      d += (j ? 'L' : 'M') + (200 + r * Math.cos(a)).toFixed(2) + ' ' + (200 - r * Math.sin(a)).toFixed(2);
    }
  }
  return (
    '<svg viewBox="0 0 400 400" aria-hidden="true"><path fill="none" stroke="' +
    (n ? '#ffd995' : '#afffc6') +
    '" stroke-linecap="round" stroke-linejoin="round" stroke-width="' +
    (n ? 0.85 : 1.7) +
    '" d="' +
    d +
    '"/></svg>'
  );
}
function labPreview(n) {
  if (!shapes6.has(n))
    shapes6.set(
      n,
      plotLab(
        n,
        labsData[n].params.map((p) => p[3]),
        55,
      ),
    );
  return shapes6.get(n);
}
const labsMarkup =
  '<div class="labHome">' +
  labsData
    .map((l, i) =>
      linkSection(
        'experiment:' + i,
        labPreview(i) +
          '<span><small>' +
          l.type.toUpperCase() +
          ' / ' +
          pad(i + 1) +
          '</small><strong>' +
          l.title +
          '</strong></span>' +
          icon('up'),
        'labRow',
      ),
    )
    .join('') +
  '</div>';
function fieldControls(params, values) {
  return params
    .map(
      (p, k) =>
        '<label class="tweak" for="param' +
        k +
        '"><span>' +
        p[0] +
        '</span><output for="param' +
        k +
        '" id="reading' +
        k +
        '">' +
        values[k] +
        '</output><input type="range" id="param' +
        k +
        '" min="' +
        p[1] +
        '" max="' +
        p[2] +
        '" step="' +
        (p.length === 5 ? p[3] : 1) +
        '" value="' +
        values[k] +
        '"></label>',
    )
    .join('');
}
function labPage(n) {
  const lab = labsData[n];
  return (
    '<section class="collection instrument">' +
    sectionBack('labs', 'Labs') +
    '<h2>' +
    lab.title +
    '</h2><div class="toolSplit"><div class="plotArea labColor' +
    n +
    '" id="labPlot" role="img" aria-label="' +
    lab.title +
    '"></div><div class="params"><p>' +
    lab.desc +
    '</p>' +
    presets7(n) +
    fieldControls(lab.params, settings6[n])
      .replaceAll('param', 'labParam')
      .replaceAll('reading', 'labReading') +
    '<div class="toolBtns">' +
    key('labReset', 'Reset') +
    key('labSave', 'Save SVG ↓') +
    '</div><p class="fineNote">' +
    lab.note +
    '</p></div></div></section>'
  );
}
function saveSVG6(source, file) {
  const anchor = document.createElement('a');
  anchor.download = file + '.svg';
  anchor.href = URL.createObjectURL(new Blob([source], { type: 'image/svg+xml' }));
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 4000);
}
function labMount(n) {
  const draw = () => {
    $$('.patternChoice').forEach((b, j) =>
      b.setAttribute('aria-pressed', String(samples7[n][j].join() == settings6[n].join())),
    );
    $('#labPlot').innerHTML = plotLab(n, settings6[n]);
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
  } else
    saveSVG6(
      plotLab(n, settings6[n], 200)
        .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" ')
        .replace(
          '><path',
          '><rect width="400" height="400" fill="' + (n ? '#462345' : '#14463f') + '"/><path',
        )
        .replace('><text', '><rect width="400" height="400" fill="#14463f"/><text'),
      labsData[n].title.replaceAll(' ', '-'),
    );
}
function projectList(mode) {
  const labs = mode === 'labs',
    data = labs ? labsData : figures6.cards;
  return (
    '<section class="collection projectIndex"><h2>' +
    (labs ? 'Labs' : 'Science') +
    '</h2><div class="projectGrid ' +
    (labs ? 'twoLabs' : '') +
    '">' +
    data
      .map((l, i) =>
        linkSection(
          (labs ? 'experiment:' : 'figure:') + i,
          '<div class="projectPic ' +
            (labs ? 'labColor' + i : 'plotBlue') +
            '">' +
            (labs ? labPreview(i) : figures6.preview(i)) +
            '</div><small>' +
            (labs ? 'Experiment ' + pad(i + 1) : 'Fig. ' + ['01', '03', '04'][i]) +
            ' · ' +
            l.type +
            '</small><h3>' +
            l.title +
            ' ' +
            icon('up') +
            '</h3><p>' +
            l.desc +
            '</p>',
          'projectLink',
        ),
      )
      .join('') +
    '</div></section>'
  );
}

/* Science projection and vector export */
const figures6 = (() => {
  const plates = SOURCE.science;
  let plate = 0,
    params = [],
    yaw = 0.45,
    pitch = 0.66,
    roll = -0.31,
    projectionScale = 1,
    playing = false,
    detail = true,
    phase = 0,
    motionId = 0,
    lastFrame = 0;
  const { sin, cos, sqrt, PI, abs } = Math,
    tau = PI * 2,
    fixed = (x) => (Math.round(x * 100) / 100).toFixed(2),
    fmt = (x) => Math.round(x * 10) / 10;
  const white = '#f3f8ff',
    ice = '#a2cfff',
    green = '#d3ff86',
    navy = '#123990';
  function viewPoint(x, y, z) {
    const u = x * cos(yaw) - y * sin(yaw),
      v = x * sin(yaw) + y * cos(yaw),
      b = v * sin(pitch) - z * cos(pitch);
    return [
      projectionScale * (u * cos(roll) - b * sin(roll)),
      projectionScale * (u * sin(roll) + b * cos(roll)),
      v * cos(pitch) + z * sin(pitch),
    ];
  }
  const XY = (p) => fmt(p[0]) + ' ' + fmt(p[1]);
  function trace(fn, n, from = 0, to = tau) {
    let d = '';
    for (let j = 0; j <= n; j++) d += (j ? 'L' : 'M') + XY(fn(from + (j * (to - from)) / n));
    return d;
  }
  const line = (d, color = white, w = 1, o = 1, dash = '') =>
    '<path d="' +
    d +
    '" fill="none" stroke="' +
    color +
    '" stroke-width="' +
    w +
    '" stroke-linecap="round" opacity="' +
    o +
    '" ' +
    (dash ? 'stroke-dasharray="' + dash + '"' : '') +
    '/>';
  const ring = (x, y, r, color, w = 1, opacity = 0.6, dash = '') =>
    '<circle cx="' +
    fmt(x) +
    '" cy="' +
    fmt(y) +
    '" r="' +
    fmt(r) +
    '" stroke="' +
    color +
    '" stroke-width="' +
    w +
    '" fill="none" opacity="' +
    opacity +
    '" stroke-dasharray="' +
    dash +
    '"/>';
  const dot = (p, r = 3, color = green) =>
    '<circle cx="' + fmt(p[0]) + '" cy="' + fmt(p[1]) + '" r="' + r + '" fill="' + color + '"/>';
  const label = (p, str, align = 'middle', color = green, sz = 13) =>
    '<text x="' +
    fmt(p[0]) +
    '" y="' +
    fmt(p[1]) +
    '" text-anchor="' +
    align +
    '" fill="' +
    color +
    '" stroke="' +
    navy +
    '" stroke-width="3" paint-order="stroke" font-family="Menlo,monospace" font-size="' +
    sz +
    '">' +
    str +
    '</text>';
  function draft() {
    let d = '';
    for (let i = 0; i < 120; i++) {
      let a = (i * tau) / 120,
        r = i % 10 === 0 ? 210 : i % 5 === 0 ? 214 : 217;
      d += 'M' + XY([r * cos(a), r * sin(a)]) + 'L' + XY([221 * cos(a), 221 * sin(a)]);
    }
    return (
      line(d, ice, 0.85, 0.74) +
      ring(0, 0, 215, ice, 0.67, 0.5, '2 5') +
      ring(0, 0, 152, ice, 0.75, 0.34, '5 5') +
      line('M-298 0H298M0 -228V228', ice, 0.7, 0.55, '8 5 2 5') +
      line('M-5 0h10M0 -5v10', white, 1.5) +
      [0, 1, 2, 3]
        .map((i) =>
          label(
            [
              [247, 4],
              [0, 242],
              [-243, 4],
              [0, -231],
            ][i],
            i * 90 + '°',
            'middle',
            ice,
            10,
          ),
        )
        .join('')
    );
  }
  const guides = draft();
  function projected(fn, n, paths, a = 0, b = tau) {
    let prev = fn(a),
      last = -1;
    for (let k = 1; k <= n; k++) {
      const p = fn(a + ((b - a) * k) / n),
        slot = p[2] < -45 ? 0 : p[2] < 35 ? 1 : 2;
      paths[slot] += (last === slot ? '' : 'M' + XY(prev)) + 'L' + XY(p);
      last = slot;
      prev = p;
    }
  }
  function mesh(paths) {
    return paths.map((d, i) => line(d, white, [0.78, 0.92, 1.03][i], [0.25, 0.56, 0.94][i])).join('');
  }
  function ribbon(fn, n, limit = tau, width = 2.75) {
    let edges = [],
      len = limit / n;
    for (let j = 0; j < n; j++) {
      let a = fn(j * len),
        b = fn((j + 1) * len);
      edges.push({
        d:
          'M' +
          XY([a[0] - 0.033 * (b[0] - a[0]), a[1] - 0.033 * (b[1] - a[1])]) +
          'L' +
          XY([b[0] + 0.033 * (b[0] - a[0]), b[1] + 0.033 * (b[1] - a[1])]),
        z: (a[2] + b[2]) / 2,
      });
    }
    let out = '';
    for (let part = 0; part < 16; part++) {
      let d = edges
        .filter((e) => bound(Math.floor(((e.z + 236) / 472) * 16), 0, 15) === part)
        .map((e) => e.d)
        .join('');
      if (d) out += line(d, navy, width + 1.75, 0.82) + line(d, green, width, 0.72 + (0.28 * part) / 15);
    }
    let tip = fn((phase % 1) * limit);
    return out + dot(tip, 6, navy) + dot(tip, 4.8) + dot(tip, 2, white);
  }
  function diagram() {
    let d = detail ? guides : '',
      meshLines = ['', '', ''],
      legend = '',
      remark = '',
      caption = '',
      stroke = 0;
    let [a, b] = params;
    if (plate === 0) {
      let [p, q] = [
        [2, 3],
        [2, 5],
        [3, 4],
        [3, 7],
      ][a];
      const R = 150;
      function torus(u, v) {
        let rr = R + b * cos(v);
        return viewPoint(rr * cos(u), rr * sin(u), b * sin(v));
      }
      for (let i = 0; i < 50; i++) projected((t) => torus((tau * i) / 50, t), 44, meshLines);
      for (let i = 0; i < 22; i++) projected((t) => torus(t, (tau * i) / 22), 104, meshLines);
      d += mesh(meshLines) + ribbon((t) => torus(t * p, t * q), 540);
      if (detail) {
        let a1 = viewPoint(R * cos(yaw), -R * sin(yaw), 0),
          b1 = viewPoint((R + b) * cos(yaw), -(R + b) * sin(yaw), 0);
        d +=
          line('M0 0L' + XY(b1), green, 1.2) +
          dot([0, 0], 2.5) +
          dot(a1, 3) +
          dot(b1, 3) +
          label([a1[0] * 0.47, a1[1] * 0.47 - 7], 'R') +
          label([(b1[0] + a1[0]) / 2, (b1[1] + a1[1]) / 2 - 8], 'r');
      }
      legend = 'R = 150 &nbsp; r = ' + b;
      caption = 'T(' + p + ', ' + q + ')';
      remark = ['Trefoil knot', 'Cinquefoil knot', 'T(3, 4) torus knot', 'T(3, 7) torus knot'][a];
    } else if (plate === 1) {
      const f = [
          [1, 2, 3],
          [2, 3, 5],
          [3, 4, 7],
          [5, 7, 9],
        ][a],
        fn = (t) =>
          viewPoint(132 * sin(f[0] * t + (b * PI) / 180), 132 * sin(f[1] * t), 132 * cos(f[2] * t));
      if (detail)
        for (let i = 0; i < 3; i++) {
          const index = [0, 1, 2].filter((v) => v !== i);
          for (let sign of [-1, 1])
            for (let sign2 of [-1, 1]) {
              let p = [0, 0, 0];
              p[index[0]] = sign * 132;
              p[index[1]] = sign2 * 132;
              p[i] = -132;
              let x = viewPoint(...p);
              p[i] = 132;
              d += line('M' + XY(x) + 'L' + XY(viewPoint(...p)), ice, 0.8, 0.67, '4 3');
            }
        }
      for (let i = 0; i < 6; i++)
        d += line(
          trace(
            (t) =>
              viewPoint(
                132 * sin(f[0] * t + ((b - i * 4 - 4) * PI) / 180),
                132 * sin(f[1] * t),
                132 * cos(f[2] * t),
              ),
            480,
          ),
          white,
          0.95,
          0.68 - i * 0.085,
        );
      d += ribbon(fn, 660);
      legend = 'δ = ' + b + '°';
      caption = f.join(' ∶ ');
      remark = 'Harmonic projection';
    } else {
      const strip = (t, v) =>
        viewPoint(
          (150 + v * cos((a * t) / 2)) * cos(t),
          (150 + v * cos((a * t) / 2)) * sin(t),
          v * sin((a * t) / 2),
        );
      for (let i = 0; i < 80; i++) projected((v) => strip((i * tau) / 80, v), 8, meshLines, -b, b);
      for (let i = 1; i < 22; i++) projected((t) => strip(t, -b + (2 * b * i) / 22), 144, meshLines);
      d += mesh(meshLines) + ribbon((t) => strip(t, b), 576, 2 * tau);
      legend = '−' + b + ' ≤ v ≤ ' + b;
      caption = 'n = ' + a;
      remark = 'One continuous edge';
    }
    return { d, legend, caption, remark };
  }
  function imageSVG(d, download = false) {
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="-312 -250 624 500" ' +
      (download ? 'width="1872" height="1500"' : '') +
      '>' +
      (download ? '<rect x="-312" y="-250" width="624" height="500" fill="#123990"/>' : '') +
      '<g transform="scale(' +
      Math.min(1, 1.035 / projectionScale) +
      ')">' +
      d +
      '</g></svg>'
    );
  }

  const nums = ['01', '03', '04'],
    images = new Map(),
    states = new Map();
  function defaults(n) {
    return {
      params: plates[n].params.map((p) => p[4]),
      yaw: [0.45, 0.35, -0.74][n],
      pitch: [0.66, 0.44, 0.62][n],
      phase: 0.087,
      detail: true,
    };
  }
  function load(n, reset = false) {
    plate = n;
    let state = (!reset && states.get(n)) || defaults(n);
    ({ params, yaw, pitch, phase, detail } = state);
  }
  function preview(n) {
    if (!images.has(n)) {
      load(n, true);
      images.set(n, imageSVG(diagram().d));
    }
    return images.get(n);
  }
  function page(n) {
    load(n);
    const p = plates[n];
    return (
      '<section class="collection instrument"><div class="between">' +
      sectionBack('science', 'Science') +
      '<div class="row">' +
      key('figStep:-1', icon('l'), '', 'Previous figure') +
      '<span class="monoLine">Fig. ' +
      nums[n] +
      '</span>' +
      key('figStep:1', icon(), '', 'Next figure') +
      '</div></div><h2>' +
      p.title +
      '</h2><div class="toolSplit"><div class="plotBlue"><div id="figurePlot" role="img" tabindex="0" aria-label="' +
      p.title +
      '. Drag or use arrow keys to rotate."></div><div id="figMetric"></div></div><div class="params"><p>' +
      p.desc +
      '</p><div class="mathBlock">' +
      p.formula +
      '</div>' +
      fieldControls(p.params, params) +
      '<div class="toolBtns">' +
      key('figSpin', 'Play', 'figSpin') +
      key('figGrid', 'Guides', 'figGrid') +
      key('figReset', 'Reset') +
      key('figSave', 'SVG ↓', '', 'Save figure as SVG') +
      '</div><p class="fineNote">Drag the figure or use the arrow keys to rotate it.</p></div></div></section>'
    );
  }
  function draw() {
    const f = diagram();
    $('#figurePlot').innerHTML = imageSVG(f.d);
    $('#figMetric').innerHTML = '<span>' + f.caption + '</span><span>' + f.legend + '</span>';
    states.set(plate, { yaw, pitch, phase, detail, params: [...params] });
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
      phase = (phase + dt * 0.000088) % 1;
      yaw += dt * 0.0002;
      draw();
    }
    motionId = requestAnimationFrame(frame);
  }
  function mount() {
    const surface = $('#figurePlot'),
      p = plates[plate];
    let drag = null;
    params.forEach((v, k) => {
      const el = $('#param' + k);
      el.value = v;
      const update = () => {
        const s = !k && p.labels ? p.labels[params[k]] : params[k] + (plate === 1 && k ? '°' : '');
        $('#reading' + k).textContent = s;
        el.setAttribute('aria-valuetext', s);
      };
      update();
      el.oninput = (e) => {
        params[k] = +e.target.value;
        update();
        draw();
      };
    });
    surface.onpointerdown = (e) => {
      if (e.button > 0 || e.ctrlKey) return;
      stop();
      drag = [e.clientX, e.clientY, yaw, pitch];
      surface.setPointerCapture(e.pointerId);
    };
    surface.onpointermove = (e) => {
      if (!drag) return;
      let f = 4.1 / Math.max(200, surface.clientWidth);
      yaw = drag[2] + f * (e.clientX - drag[0]);
      pitch = drag[3] + f * (e.clientY - drag[1]);
      draw();
    };
    surface.onlostpointercapture = () => (drag = null);
    surface.onkeydown = (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      stop();
      yaw += 0.09 * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft'));
      pitch += 0.09 * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp'));
      draw();
    };
    $('.figGrid').setAttribute('aria-pressed', String(detail));
    draw();
  }
  function action(k, v) {
    if (k === 'figStep') {
      drawRoute('figure:' + ((plate + 3 + Number(v)) % 3), true);
      return;
    }
    if (k === 'figGrid') {
      detail = !detail;
      $('.figGrid').setAttribute('aria-pressed', String(detail));
      draw();
    }
    if (k === 'figReset') {
      stop();
      load(plate, true);
      mount();
    }
    if (k === 'figSave') saveSVG6(imageSVG(diagram().d, true), 'Kemple-Fig-' + nums[plate]);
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
  return { cards: plates, preview, page, mount, stop, action };
})();

/* Frame specifications and desktop markup */
const names = {
  hello: 'Read Me',
  photo: 'Photography',
  notes: 'Writing',
  music: 'Sound Lab',
  science: 'Science',
  library: 'Library',
  vinyl: 'Vinyl',
  labs: 'Labs',
  pages: 'Reader',
};
const win = (id, body) =>
  `<section id="${id}" class="win${extraIDs.includes(id) ? ' extra' : ''}" ${id === 'pages' ? '' : 'data-section="' + sections6[id] + '"'} aria-label="${names[id]}" ${id === 'pages' ? 'hidden' : ''}><div class="bar">${key('close:' + id, '×', 'cross', 'Close ' + names[id])}${id === 'pages' ? key('return', '←', 'back', 'Go back') : ''}<i></i>${id === 'pages' ? '<span>' + names[id] + '</span>' : linkSection(sections6[id], names[id], 'sectionTitle', 'Open ' + menus[sections6[id]])}<i></i>${key('min:' + id, '−', 'mini', 'Minimize ' + names[id])}${key('max:' + id, '□', 'max', 'Toggle window size')}</div><div class="${id === 'pages' ? 'content' : 'inside'}">${body}</div></section>`;
const small = () => matchMedia('(max-width:850px),(max-height:585px)').matches;
const catalogs = {
  File: [
    ['My story', 'about'],
    ['Writing', 'archive'],
    ['Photography', 'gallery'],
    ['Library', 'library'],
    ['Vinyl', 'vinyl'],
    ['Sound Lab', 'soundlab'],
    ['Science', 'science'],
    ['Labs', 'labs'],
    ['Research', 'research'],
    ['Effective DevRel', 'book'],
    ['Bookmarks', 'bookmarks'],
  ],
  View: [
    ['Sunset', 'theme:0'],
    ['Daylight', 'theme:1'],
    ['After dark', 'theme:2'],
    ['Show desktop', 'clear'],
    ['Reset layout', 'reset'],
  ],
  Window: Object.entries(names)
    .filter(([id]) => id !== 'pages')
    .map(([k, v]) => [v, 'open:' + k]),
  Help: [
    ['Using this site', 'help'],
    ['My story', 'about'],
    ['LinkedIn ↗', 'work'],
    ['Science & Mathematics ↗', 'scienceSite'],
  ],
};
catalogs.Menu = [
  ...catalogs.File,
  ['Change wallpaper', 'cycle'],
  ['Reset layout', 'reset'],
  ['Help', 'help'],
];
const preset = SOURCE.featured;
const buttons = [
  ['Writing', 'archive'],
  ['Photography', 'gallery'],
  ['Research', 'research'],
  ['My book', 'book'],
  ['Science', 'science'],
  ['Saved', 'bookmarks'],
];
artList.splice(
  4,
  0,
  art(
    '<path d="M4 3h21l3 3v24H4z" fill="#275bc4"/><path stroke="#98bdf8" stroke-width=".6" d="M6 8h20M6 13h20M6 18h20M6 23h20M10 5v22M16 5v22M22 5v22"/><g transform="rotate(-26 16 16)" stroke="#e7f5ff"><ellipse cx="16" cy="16" rx="10" ry="6"/><ellipse cx="16" cy="16" rx="5" ry="2.7"/><path d="M8 13q3 0 3 4M19 14q1-4 4-2M15 19v3M7 18l5-1" stroke-width=".85"/></g><path stroke="#c9ff7f" d="m17 27 10-14 2 2-10 13-3 1z" fill="#d2ff82"/>',
  ),
);
const modules7 = {
  archive: ['Writing', '#cbb9ff', artList[0], 11.8, 5.2, 72, 88],
  gallery: ['Photography', '#8fdac5', artList[1], 17.3, 4, 74, 89],
  library: ['Library', '#f8d287', newArt[0], 9.8, 7.2, 74.5, 88],
  vinyl: ['Vinyl', '#ffab80', newArt[1], 21, 8.4, 68, 87],
  soundlab: [
    'Sound Lab',
    '#f7afca',
    art(
      '<rect fill="#efadcd" x="2" y="4" width="28" height="24" rx="3"/><rect fill="#282744" x="5" y="7" width="22" height="14"/><path stroke="#95ebcb" d="M6 15h4l3-5 4 9 4-6 2 2h3"/><path d="M6 24h8m6 0h2m2 0h2"/>',
    ),
    25,
    12,
    63,
    78,
  ],
  science: ['Science', '#a4d0ff', artList[4], 14.8, 3, 75, 92],
  labs: ['Labs', '#ace8af', newArt[2], 12, 9.8, 70, 84],
  about: ['My story', '#ffb17f', mac, 20, 6, 61, 87],
  research: ['Research', '#f9da8b', artList[2], 18, 6, 62, 85],
  book: ['Effective DevRel', '#ffa07c', artList[3], 23, 9, 57, 83],
  help: ['Help', '#fbe58b', file, 27, 9, 52, 80],
};
const appIDs = Object.keys(modules7);
const appFor = (k) => (k === 'bookmarks' ? 'archive' : sectionsParent[k] || k);
const instance = (k) => document.getElementById('app-' + appFor(k.split(':')[0]));
const isApp = (w) => !!w?.classList.contains('appWindow');
function makeWindow(id) {
  const [name, color, glyph, x, y, width, height] = modules7[id],
    uid = 'app-' + id;
  return (
    '<section id="' +
    uid +
    '" class="win appWindow" aria-label="' +
    name +
    '" data-app="' +
    id +
    '" hidden style="--paint:' +
    color +
    ';--appX:' +
    x +
    '%;--appY:' +
    y +
    '%;--wide:' +
    width +
    '%;--high:' +
    height +
    '%"><div class="bar">' +
    key('close:' + uid, '×', 'cross', 'Close ' + name) +
    key('backApp:' + id, '←', 'back', 'Go back') +
    '<i></i><div class="appName">' +
    glyph +
    '<span>' +
    name +
    '</span></div><i></i>' +
    key('min:' + uid, '−', 'mini', 'Minimize ' + name) +
    key('max:' + uid, '□', 'max', 'Toggle window size') +
    '</div><div class="content" tabindex="-1"></div></section>'
  );
}
// The build runs this script once to lay out each page's desktop, and the page
// ships it in <main data-prerendered>; then it is adopted as it is.
if (!main.hasAttribute('data-prerendered'))
  main.innerHTML = `<header class="top"><div class="row">${key('open:hello', mac + 'Kurtis Kemple', 'brand')}${Object.keys(
  catalogs,
)
  .map((n) => key('menu:' + n, n, n === 'Menu' ? 'tiny' : 'extra'))
  .join(
    '',
  )}</div><div class="row">${key('find', svg('<circle cx="10" cy="10" r="6.6"/><path d="m15 15 6 6" stroke-width="2.2"/>'), 'mag', 'Search writing (/)')}${key('cycle', '☼', 'theme', 'Change wallpaper')}<time></time></div><nav class="pulldown" hidden></nav></header>
<section class="space"><nav aria-label="Folders" class="apps">${buttons.map(([l, a], i) => key(a, artList[i] + '<span>' + l + '</span>')).join('')}</nav>
<nav aria-label="Collections and labs" class="apps sideApps">${key('science', artList[4] + '<span>Science</span>', 'scienceShortcut')}${extraIDs.map((id, i) => key(sections6[id], newArt[i] + '<span>' + names[id] + '</span>')).join('')}</nav>
${win('hello', `<div class="greeting"><h1>Hey, I’m Kurt.</h1><p>I lead developer experience at Sentry. I’m also a street photographer, independent researcher, and advocate for second chances.</p><div class="row">${key('about', 'My story →', 'push')}${key('archive', 'Read my work', 'push alt')}</div></div>`)}
${win('science', Science.markup)}
${win('photo', `<div class="print"><button id="polaroid"></button><div class="caption">${key('snap:-1', icon('l'), '', 'Previous picture')}<span aria-live="polite"></span>${key('snap:1', icon(), '', 'Next picture')}</div></div>`)}
${win('notes', `<div class="favorites">${preset.map((i) => linkPost(i, file + '<span>' + P[i].title + '</span><time>' + P[i].min + ' min</time>')).join('')}<div class="between">${key('archive', 'All ' + P.length + ' essays →')}${key('bookmarks', '☆ Bookmarks')}</div></div>`)}
${win('music', `<div class="deck"><div class="tune"><div class="spk" aria-hidden="true"></div><div><small id="channel"></small><b id="track"></b><canvas id="wave" width="340" height="50" aria-label="Two synthesized harmonic voices"></canvas></div></div><div class="transport">${key('tone:-1', '◀◀', '', 'Previous track')}<button id="play" aria-label="Play sound" data-action="play">▶</button>${key('tone:1', '▶▶', '', 'Next track')}<input type="range" id="vol" value="32" min="0" max="100" aria-label="Music volume"></div></div>`)}
${win('library', shelfApp.pocket)}
${win('vinyl', recordPreview)}
${win('labs', labsMarkup)}
${appIDs.map(makeWindow).join('')}</section><footer class="dock"></footer>`;
const area = $('.space'),
  dropdown = $('.pulldown');
let mode = recall('sky', 0),
  shot = 0,
  menu = '',
  active = '',
  lastFocus = null;
// The wallpaper is painted at build time for each time of day; CSS shows the
// one named on <html data-sky>.
const applyTheme = () => {
  document.documentElement.dataset.sky = mode;
  $('.theme').textContent = ['◒', '☼', '☾'][mode];
  remember('sky', mode);
};
const refreshShot = () => {
  let id = film[shot];
  $('#polaroid').innerHTML = pic(id);
  $('#polaroid').dataset.action = 'gallery';
  $('#polaroid').setAttribute('aria-label', 'Open Photography · ' + T[id]);
  $('.print .caption>span').innerHTML =
    T[id] + ' <small class="filmnumber"> ' + pad(shot + 1) + '/' + pad(film.length) + '</small>';
};
const tick = () => {
  let d = new Date();
  $('time').innerHTML =
    '<span>' +
    d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) +
    '&nbsp; </span>' +
    d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

/* Window manager, focus and dock */
const windows = $$('.win'),
  apps = windows.filter(isApp);
const initialOrder = [
  ...apps.map((w) => w.id),
  'library',
  'photo',
  'vinyl',
  'notes',
  'labs',
  'music',
  'science',
  'hello',
];
const initialLayers = () => initialOrder.map((id) => document.getElementById(id));
let layers = initialLayers(),
  dragOwner = null,
  pageWin = null,
  beforeClear = null;
for (const w of apps) {
  w.session = { route: '', trail: [], origin: null };
  w.defaultStyle = w.getAttribute('style');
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
function dock() {
  const open = apps.filter((w) => !w.hidden || w.dataset.min === 'y');
  const shortcut = (w) =>
    key(
      'switch:' + w.id,
      '<i style="--paint:' + getComputedStyle(w).getPropertyValue('--paint') + '"></i>' + names[w.id],
      w.hidden ? 'sleep' : active === w.id ? 'on' : '',
    );
  const row = $('.dock'),
    pos = row.scrollLeft;
  const appButtons = open
    .map((w) => {
      const [label, , glyph] = modules7[w.dataset.app];
      return key(
        'switch:' + w.id,
        glyph + label,
        'appTab ' + (w.hidden ? 'sleep' : active === w.id ? 'on' : ''),
      );
    })
    .join('');
  const previews = windows.filter(
    (w) => !isApp(w) && (!w.hidden || w.dataset.min === 'y') && !open.includes(instance(w.dataset.section)),
  );
  row.innerHTML =
    appButtons +
    previews.map(shortcut).join('') +
    key(
      'clear',
      icon('grid') + (windows.some((w) => !w.hidden) ? ' Show desktop' : ' Restore windows'),
      'show',
    ) +
    key('reset', 'Reset layout', 'restore');
  row.scrollLeft = pos;
  const current = row.querySelector('.on');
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
  p.removeAttribute('style');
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
  clearTitle();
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
  clearTitle();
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
function releaseApp(w) {
  if (w.id === 'app-science') figures6.stop();
  const body = w.querySelector('.content');
  body.onscroll = null;
  body.innerHTML = '';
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
  else if (typeof location !== 'undefined' && here() !== '/' && !followingURL) {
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
  windows.forEach((w) => {
    if (isApp(w)) {
      releaseApp(w);
      w.setAttribute('style', w.defaultStyle);
    } else w.removeAttribute('style');
    w.classList.remove('enlarged', 'active', 'dragging');
    w.hidden = isApp(w);
    w.dataset.min = 'n';
  });
  layers = initialLayers();
  paintLayers();
  syncPathToTop();
  clearTitle();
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
function clearTitle() {
  const hello = $('#hello');
  if (
    small() ||
    hello.hidden ||
    hello.classList.contains('enlarged') ||
    hello.style.top ||
    hello.style.width
  )
    return;
  const limit = Math.min(area.clientHeight * 0.56, area.clientHeight - 219);
  area.style.setProperty(
    '--under',
    Math.max(0, Math.min(limit, hello.offsetTop + hello.offsetHeight + 11)) + 'px',
  );
}
const fit = new ResizeObserver((changes) => {
  if (changes.some((c) => c.target === area || c.target.id === 'hello')) clearTitle();
  for (const entry of changes) if (entry.target !== area) fitWindow(entry.target);
});
fit.observe(area);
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
function popup(n) {
  const running = apps
    .filter((w) => !w.hidden || w.dataset.min === 'y')
    .map((w) => ['Resume ' + modules7[w.dataset.app][0], 'switch:' + w.id]);
  catalogs.Window = [
    ...running,
    ...Object.entries(names)
      .filter(([id]) => id !== 'pages')
      .map(([k, v]) => [v, 'open:' + k]),
  ];
  catalogs.Menu = [
    ...running,
    ...catalogs.File.filter(
      ([, target]) =>
        !running.some((r) => r[1] === 'switch:app-' + appFor(target)) || target === 'bookmarks',
    ),
    ['Change wallpaper', 'cycle'],
    ['Reset layout', 'reset'],
  ];
  if (!running.some((r) => r[1] === 'switch:app-help')) catalogs.Menu.push(['Help', 'help']);
  let equal = menu === n;
  closeMenu();
  if (equal) return;
  menu = n;
  dropdown.scrollTop = 0;
  let src = $('[data-action="menu:' + n + '"]');
  src.setAttribute('aria-expanded', 'true');
  dropdown.style.left = src.offsetLeft + 'px';
  dropdown.innerHTML = catalogs[n]
    .map(([label, a]) =>
      a in menus
        ? linkSection(a, label)
        : URLs[a]
          ? ext(a, label)
          : key(a, label + (a === 'theme:' + mode ? ' ✓' : '')),
    )
    .join('');
  dropdown.hidden = false;
}
function pageVisible() {
  return !!pageWin && !pageWin.hidden;
}
let opening8 = false;
function openPage(k) {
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
const samples7 = SOURCE.presets;
function presets7(n) {
  return (
    '<div class="presetStrip" aria-label="Starting patterns">' +
    samples7[n]
      .map((a, i) =>
        key(
          'labPreset:' + i,
          plotLab(n, a, 38),
          'patternChoice',
          'Pattern ' + (i + 1) + ', ' + a.join(', '),
        ),
      )
      .join('') +
    '</div>'
  );
}
function side7(which) {
  $$('.waxFlip button').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.action === 'side:' + which)),
  );
  $$('.sideTracks').forEach((el, i) => (el.hidden = i !== +which));
  const label = $('.blackDisc');
  if (label) label.dataset.face = Number(which) ? 'B' : 'A';
}
function appAction(k, v) {
  if (k === 'backApp') {
    const w = instance(v);
    front(w);
    goBack();
  } else if (k === 'frame') drawRoute('picture:' + v, true);
  else if (k === 'side') side7(v);
  else if (k === 'topic' || k === 'allWriting') {
    if (k === 'allWriting') {
      category = 'All';
      query = '';
      $('#filter').value = '';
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
    openPage('archive');
    query = '';
    category = 'All';
    $('#filter').value = '';
    writingUpdate();
    holder.scrollTop = 0;
    $('#filter').focus({ preventScroll: true });
    return;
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
  if (k === 'play') playing ? stopSound() : startSound();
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
  bar.tabIndex = -1;
  bar.title = small() ? '' : 'Drag to move · Right-click to bring forward · Double-click to expand';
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
  let wave = drawn($('#wave')),
    ctx = wave.getContext('2d'),
    [, p, q] = tunes[track];
  ctx.fillStyle = '#24233e';
  ctx.fillRect(0, 0, 340, 50);
  [p, q].forEach((f, n) => {
    ctx.beginPath();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ['#affde0', '#ffb4a4'][n];
    for (let x = 0; x <= 340; x++) ctx.lineTo(x, 25 + 16 * Math.sin(f * (x * 0.01848 - t * 0.001)));
    ctx.stroke();
  });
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
dropdown.id = 'desktop-menu';
for (const el of $$('[data-action^="menu:"]')) {
  el.setAttribute('aria-controls', dropdown.id);
  el.setAttribute('aria-expanded', 'false');
}
document.addEventListener('focusin', (e) => {
  if (menu && !e.target.closest('.top')) closeMenu();
});
Science.init();
applyTheme();
refreshShot();
tick();
setInterval(tick, 15000);
updatePlayer();
paintLayers();
addEventListener('popstate', loadPath);
loadPath();

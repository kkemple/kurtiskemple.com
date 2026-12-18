import records from "../data/vinyl-records.json";

(function () {
  "use strict";
  var RECORDS = records;
  var SORTS = ["artist", "title"];
  var CLOTHS = [
    { bg: "#143c5d", ink: "#f6f3e7" },
    { bg: "#e9dfc6", ink: "#1d2433" },
    { bg: "#6e2b32", ink: "#f6ecd9" },
    { bg: "#2f4a3a", ink: "#f1ead6" },
    { bg: "#c9963f", ink: "#1d2433" },
    { bg: "#2b3358", ink: "#f6f3e7" },
    { bg: "#8a4a2b", ink: "#f8eedd" },
  ];
  var EXT =
    '<svg aria-hidden="true" focusable="false" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/></svg>';

  var $ = function (id) {
    return document.getElementById(id);
  };
  var grid = $("grid"),
    empty = $("empty"),
    countEl = $("count"),
    listH = $("list-h");
  var qEl = $("q"),
    qClear = $("q-clear"),
    sortEl = $("sort");
  var dlg = $("detail");
  var byId = {};
  RECORDS.forEach(function (r, i) {
    r._i = i;
    byId[r.id] = r;
  });

  function esc(s) {
    return String(s)
      .replace(/(\S)'/g, "$1’")
      .replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
  }
  function fold(s) {
    return String(s)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/\$/g, "s");
  }
  function hash(s) {
    var h = 0;
    for (var i = 0; i < s.length; i++) {
      h = (h * 31 + s.charCodeAt(i)) >>> 0;
    }
    return h;
  }
  function plural(n, w) {
    return n + " " + w + (n === 1 ? "" : "s");
  }

  function coverHTML(r, eager) {
    if (r.cover && r.cover.src) {
      return (
        '<span class="cover"><img src="' +
        esc(r.cover.src) +
        '" width="' +
        r.cover.w +
        '" height="' +
        r.cover.h +
        '" alt="" ' +
        (eager ? "" : 'loading="lazy" ') +
        'decoding="async"></span>'
      );
    }
    var c = CLOTHS[hash(String(r.id)) % CLOTHS.length];
    var len = r.title.length;
    var lc = len > 48 ? " xlong" : len > 24 ? " long" : "";
    return (
      '<span class="cover"><span class="typo" style="--cloth:' +
      c.bg +
      ";--ink:" +
      c.ink +
      '"><span class="a">' +
      esc(r.artist) +
      '</span><span class="t' +
      lc +
      '">' +
      esc(r.title) +
      "</span></span></span>"
    );
  }

  /* ---------- URL state ---------- */
  function readState() {
    var p = new URLSearchParams(location.hash.replace(/^#/, ""));
    var sort = p.get("sort");
    if (SORTS.indexOf(sort) < 0) sort = "artist";
    var rec = p.get("record");
    if (rec && !byId[rec]) rec = null;
    return { sort: sort, q: (p.get("q") || "").trim(), record: rec };
  }
  function toHash(st) {
    var p = new URLSearchParams();
    if (st.q) p.set("q", st.q);
    if (st.sort !== "artist") p.set("sort", st.sort);
    if (st.record) p.set("record", st.record);
    var s = p.toString();
    return s ? "#" + s : location.pathname + location.search;
  }
  var state = readState();
  function writeState(push) {
    var h = toHash(state);
    if (push) history.pushState(null, "", h);
    else history.replaceState(null, "", h);
  }

  /* ---------- filtering and sorting ---------- */
  function matches(r, q) {
    if (!q) return true;
    var hay = fold([r.artist, r.title, r.searchAlso || ""].join(" "));
    return fold(q)
      .split(/\s+/)
      .every(function (t) {
        return hay.indexOf(t) >= 0;
      });
  }
  /* plain code-point order on the folded name, leading symbols dropped: this matches the printout
     (A$AP before AFI, *NSYNC under N, numbers first). Intl.Collator would ignore "$" and "&". */
  var cmp = function (a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  };
  var sortName = function (s) {
    return String(s)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/^[^a-z0-9*]+/, "")
      .replace(/^\*+/, "");
  };
  var titleKey = function (r) {
    return sortName(r.title).replace(/^(the|a|an)\s+/, "");
  };
  function list() {
    var out = RECORDS.filter(function (r) {
      return matches(r, state.q);
    });
    out.sort(function (a, b) {
      var c = 0;
      if (state.sort === "artist") {
        c = cmp(sortName(a.artist), sortName(b.artist)) || a._i - b._i;
      } else {
        c =
          cmp(titleKey(a), titleKey(b)) ||
          cmp(sortName(a.artist), sortName(b.artist));
      }
      return c || a._i - b._i;
    });
    return out;
  }

  /* ---------- render ---------- */
  function recItem(r) {
    return (
      '<li class="rec"><a class="rec-link" href="' +
      esc(toHash({ sort: state.sort, q: state.q, record: r.id })) +
      '" data-record="' +
      esc(r.id) +
      '">' +
      coverHTML(r, false) +
      '<span class="rt">' +
      esc(r.title) +
      '</span><span class="ra">' +
      esc(r.artist) +
      "</span></a></li>"
    );
  }
  function render() {
    var items = list();
    countEl.textContent =
      state.q && items.length !== RECORDS.length
        ? plural(items.length, "record") + " found"
        : plural(items.length, "record");
    qClear.hidden = !qEl.value;
    if (sortEl.value !== state.sort) sortEl.value = state.sort;
    if (!items.length) {
      grid.innerHTML = "";
      grid.hidden = true;
      empty.hidden = false;
      $("empty-msg").textContent = state.q
        ? "No records match “" + state.q + "”."
        : "No records yet.";
    } else {
      empty.hidden = true;
      grid.hidden = false;
      grid.innerHTML = items.map(recItem).join("");
    }
    document.title =
      (state.q ? "“" + state.q + "” | Vinyl" : "Vinyl") + " | Kurtis Kemple";
    syncDialog(items);
  }

  /* ---------- detail ---------- */
  var lastTrigger = null,
    lastTriggerId = null,
    pushedRecord = false,
    currentItems = [];
  function fillDetail(r, items) {
    $("d-cover").innerHTML = coverHTML(r, true);
    $("d-title").textContent = r.title;
    $("d-by").textContent = r.artist;
    var facts = [];
    if (r.format) facts.push(["Format", r.format]);
    if (r.year) facts.push(["Released", String(r.year)]);
    $("d-facts").innerHTML = facts
      .map(function (f) {
        return "<dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd>";
      })
      .join("");
    var links = "";
    if (r.spotifyUrl)
      links +=
        '<a class="sp" href="' +
        esc(r.spotifyUrl) +
        '" target="_blank" rel="noopener">Listen on Spotify' +
        EXT +
        '<span class="sr-only"> (opens in a new tab)</span></a>';
    if (r.discogsUrl)
      links +=
        '<a class="dg" href="' +
        esc(r.discogsUrl) +
        '" target="_blank" rel="noopener">View on Discogs' +
        EXT +
        '<span class="sr-only"> (opens in a new tab)</span></a>';
    $("d-links").innerHTML = links;
    var idx = items.findIndex(function (x) {
      return x.id === r.id;
    });
    $("d-prev").disabled = idx <= 0;
    $("d-next").disabled = idx < 0 || idx >= items.length - 1;
    currentItems = items;
  }
  function syncDialog(items) {
    if (state.record) {
      var r = byId[state.record];
      var inList = items.some(function (x) {
        return x.id === r.id;
      });
      fillDetail(r, inList ? items : [r]);
      if (!dlg.open) {
        dlg.showModal();
        $("d-close").focus({ preventScroll: true });
      }
    } else if (dlg.open) {
      dlg.close();
    }
  }
  function openRecord(id, trigger) {
    lastTrigger = trigger || null;
    state.record = id;
    pushedRecord = true;
    writeState(true);
    render();
  }
  function closeRecord() {
    if (pushedRecord) {
      pushedRecord = false;
      history.back();
    } else {
      state.record = null;
      writeState(false);
      render();
    }
  }
  dlg.addEventListener("close", function () {
    if (state.record) {
      state.record = null;
      writeState(false);
      render();
    }
    var visible = function (el) {
      return el && document.contains(el) && el.getClientRects().length > 0;
    };
    var t = visible(lastTrigger) ? lastTrigger : null;
    if (!t && lastTriggerId) {
      t =
        Array.prototype.filter.call(
          document.querySelectorAll(
            '[data-record="' + CSS.escape(lastTriggerId) + '"]',
          ),
          visible,
        )[0] || null;
    }
    (t || listH).focus({ preventScroll: true });
  });
  dlg.addEventListener("cancel", function (e) {
    e.preventDefault();
    closeRecord();
  });
  dlg.addEventListener("click", function (e) {
    if (e.target === dlg) closeRecord();
  });
  $("d-close").addEventListener("click", closeRecord);
  function step(dir) {
    var idx = currentItems.findIndex(function (x) {
      return x.id === state.record;
    });
    var n = currentItems[idx + dir];
    if (!n) return;
    state.record = n.id;
    lastTriggerId = n.id;
    lastTrigger = null;
    writeState(false);
    render();
    $("d-close").focus({ preventScroll: true });
  }
  $("d-prev").addEventListener("click", function () {
    step(-1);
  });
  $("d-next").addEventListener("click", function () {
    step(1);
  });
  dlg.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      step(-1);
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      step(1);
    }
  });

  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[data-record]");
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
      e.preventDefault();
      lastTriggerId = a.getAttribute("data-record");
      openRecord(lastTriggerId, a);
    }
  });

  qEl.addEventListener("input", function () {
    state.q = qEl.value.trim();
    state.record = null;
    writeState(false);
    render();
  });
  qEl.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && qEl.value) {
      e.stopPropagation();
      qEl.value = "";
      state.q = "";
      writeState(false);
      render();
    }
    if (e.key === "Enter") {
      e.preventDefault();
      var first = grid.querySelector(".rec-link");
      if (first) first.focus();
    }
  });
  qClear.addEventListener("click", function () {
    qEl.value = "";
    state.q = "";
    writeState(false);
    render();
    qEl.focus();
  });
  sortEl.addEventListener("change", function () {
    state.sort = sortEl.value;
    writeState(true);
    render();
  });
  $("empty-reset").addEventListener("click", function () {
    state.q = "";
    qEl.value = "";
    writeState(true);
    render();
    qEl.focus();
  });

  window.addEventListener("popstate", function () {
    state = readState();
    if (!state.record) pushedRecord = false;
    if (qEl.value.trim() !== state.q) qEl.value = state.q;
    render();
  });
  window.addEventListener("hashchange", function () {
    var s = readState();
    if (JSON.stringify(s) !== JSON.stringify(state)) {
      state = s;
      if (qEl.value.trim() !== state.q) qEl.value = state.q;
      render();
    }
  });

  qEl.value = state.q;
  render();
})();

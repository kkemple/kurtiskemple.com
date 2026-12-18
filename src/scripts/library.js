import books from "../data/library-books.json";

(function () {
  "use strict";
  var BOOKS = books;
  var SHELVES = [
    {key:"all", label:"All"},
    {key:"currently-reading", label:"Currently reading"},
    {key:"read", label:"Read"},
    {key:"to-read", label:"To read"},
    {key:"did-not-finish", label:"Did not finish"}
  ];
  var STATUS = {"currently-reading":"Currently reading","read":"Read","to-read":"To read","did-not-finish":"Did not finish"};
  var SORTS = ["added","title","author","rating"];
  var CLOTHS = [
    {bg:"#143c5d", ink:"#f6f3e7"},
    {bg:"#e9dfc6", ink:"#1d2433"},
    {bg:"#6e2b32", ink:"#f6ecd9"},
    {bg:"#2f4a3a", ink:"#f1ead6"},
    {bg:"#c9963f", ink:"#1d2433"},
    {bg:"#2b3358", ink:"#f6f3e7"},
    {bg:"#8a4a2b", ink:"#f8eedd"}
  ];

  var $ = function(id){ return document.getElementById(id); };
  var shelvesEl=$("shelves"), grid=$("grid"), empty=$("empty"), countEl=$("count"), shelfH=$("shelf-h");
  var qEl=$("q"), qClear=$("q-clear"), sortEl=$("sort");
  var reading=$("reading"), readingList=$("reading-list");
  var dlg=$("detail");
  var byId = {};
  BOOKS.forEach(function(b,i){ b._i=i; byId[b.id]=b; });

  function esc(s){ return String(s).replace(/(\S)'/g,"$1’").replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
  function fold(s){ return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[’‘]/g,"'"); }
  function hash(s){ var h=0; for (var i=0;i<s.length;i++){ h=(h*31 + s.charCodeAt(i))>>>0; } return h; }
  function plural(n,w){ return n + " " + w + (n===1?"":"s"); }

  function coverHTML(b, eager){
    if (b.cover && b.cover.src){
      return '<span class="cover"><img src="'+esc(b.cover.src)+'" width="'+b.cover.w+'" height="'+b.cover.h+'" alt="" '+(eager?'':'loading="lazy" ')+'decoding="async"></span>';
    }
    var c = CLOTHS[hash(String(b.id)) % CLOTHS.length];
    var len=b.title.length; var lc = len>70 ? ' xlong' : len>38 ? ' long' : '';
    return '<span class="cover"><span class="typo" style="--cloth:'+c.bg+';--ink:'+c.ink+'"><span class="t'+lc+'">'+esc(b.title)+'</span><span class="a">'+esc(b.author)+'</span></span></span>';
  }
  function starsHTML(n){
    var s="";
    for (var i=1;i<=5;i++){ s += i<=n ? "★" : '<span class="off">★</span>'; }
    return '<span class="stars" aria-hidden="true">'+s+'</span><span class="sr-only">Rated '+n+' out of 5</span>';
  }

  /* ---------- URL state ---------- */
  function readState(){
    var p = new URLSearchParams(location.hash.replace(/^#/,""));
    var shelf = p.get("shelf"); if (!SHELVES.some(function(s){return s.key===shelf;})) shelf="all";
    var sort = p.get("sort"); if (SORTS.indexOf(sort)<0) sort="added";
    var book = p.get("book"); if (book && !byId[book]) book=null;
    return {shelf:shelf, sort:sort, q:(p.get("q")||"").trim(), book:book};
  }
  function toHash(st){
    var p = new URLSearchParams();
    if (st.shelf!=="all") p.set("shelf",st.shelf);
    if (st.q) p.set("q",st.q);
    if (st.sort!=="added") p.set("sort",st.sort);
    if (st.book) p.set("book",st.book);
    var s = p.toString();
    return s ? "#"+s : location.pathname + location.search;
  }
  var state = readState();
  function writeState(push){
    var h = toHash(state);
    if (push) history.pushState(null,"",h); else history.replaceState(null,"",h);
  }

  /* ---------- filtering and sorting ---------- */
  function matches(b,q){
    if (!q) return true;
    var hay = fold([b.title, b.titleOriginal||"", b.author, (b.additionalAuthors||[]).join(" ")].join(" "));
    return fold(q).split(/\s+/).every(function(t){ return hay.indexOf(t)>=0; });
  }
  var titleKey = function(b){ return fold(b.title).replace(/^(the|a|an)\s+/,""); };
  function list(){
    var out = BOOKS.filter(function(b){ return (state.shelf==="all" || b.shelf===state.shelf) && matches(b,state.q); });
    var byTitle = function(a,b){ return titleKey(a).localeCompare(titleKey(b)); };
    out.sort(function(a,b){
      var r=0;
      if (state.sort==="added") r = b.dateAdded.localeCompare(a.dateAdded);
      else if (state.sort==="title") r = byTitle(a,b);
      else if (state.sort==="author") { var ka=a.authorSort||a.author, kb=b.authorSort||b.author; r = (!ka)-( !kb) || fold(ka).localeCompare(fold(kb)); }
      else if (state.sort==="rating") r = (b.rating||0)-(a.rating||0);
      return r || byTitle(a,b) || a._i-b._i;
    });
    return out;
  }

  /* ---------- render ---------- */
  function shelfCounts(){
    var c={all:BOOKS.length};
    BOOKS.forEach(function(b){ c[b.shelf]=(c[b.shelf]||0)+1; });
    return c;
  }
  function renderShelves(){
    var c = shelfCounts();
    shelvesEl.innerHTML = SHELVES.filter(function(s){ return s.key==="all" || c[s.key]; }).map(function(s){
      var st = {shelf:s.key, sort:state.sort, q:state.q, book:null};
      return '<li><a href="'+esc(toHash(st))+'" data-shelf="'+s.key+'"'+(state.shelf===s.key?' aria-current="page"':'')+'>'+esc(s.label)+' <span class="n">'+(c[s.key]||0)+'</span></a></li>';
    }).join("");
  }
  function bookItem(b, showStatus){
    var meta = "";
    if (showStatus) meta += '<span class="st">'+esc(STATUS[b.shelf]||b.shelf)+'</span>';
    if (b.rating) meta += starsHTML(b.rating);
    if (b.review) meta += '<span class="rv">Review</span>';
    return '<li class="book"><a class="book-link" href="'+esc(toHash({shelf:state.shelf,sort:state.sort,q:state.q,book:b.id}))+'" data-book="'+esc(b.id)+'">'+
      '<span class="stand">'+coverHTML(b,false)+'</span>'+
      '<span class="bt">'+esc(b.title)+'</span>'+
      (b.author ? '<span class="ba">'+esc(b.author)+'</span>' : '')+
      (meta ? '<span class="bm">'+meta+'</span>' : '')+
      '</a></li>';
  }
  function renderReading(){
    var show = state.shelf==="all" && !state.q;
    var cur = BOOKS.filter(function(b){ return b.shelf==="currently-reading"; });
    if (!show || !cur.length){ reading.hidden=true; return; }
    reading.hidden=false;
    readingList.innerHTML = cur.map(function(b){
      return '<li><a class="reading-card" href="'+esc(toHash({shelf:"all",sort:state.sort,q:"",book:b.id}))+'" data-book="'+esc(b.id)+'">'+
        coverHTML(b,true)+
        '<span><h3>'+esc(b.title)+'</h3>'+(b.author ? '<p class="by">'+esc(b.author)+'</p>' : '')+'</span></a></li>';
    }).join("");
  }
  function render(){
    var items = list();
    renderShelves();
    renderReading();
    var label = SHELVES.filter(function(s){return s.key===state.shelf;})[0].label;
    shelfH.textContent = state.shelf==="all" ? "All books" : label;
    countEl.textContent = (state.q && items.length!==BOOKS.length) ? plural(items.length,"book")+" found" : plural(items.length,"book");
    qClear.hidden = !qEl.value;
    if (sortEl.value!==state.sort) sortEl.value = state.sort;

    if (!items.length){
      grid.innerHTML=""; grid.hidden=true; empty.hidden=false;
      var msg=$("empty-msg"), sub=$("empty-sub");
      if (state.q){
        msg.textContent = "No books match “"+state.q+"”" + (state.shelf!=="all" ? " in "+label : "") + ".";
        sub.hidden=true;
      } else {
        msg.textContent = "No books in "+label+" yet.";
        sub.hidden=true;
      }
      $("empty-reset").textContent = (state.q || state.shelf!=="all") ? "Show all books" : "Show all books";
    } else {
      empty.hidden=true; grid.hidden=false;
      var showStatus = state.shelf==="all";
      grid.innerHTML = items.map(function(b){ return bookItem(b, showStatus); }).join("");
    }
    document.title = (state.shelf==="all" ? "Library" : label+" | Library") + " | Kurtis Kemple";
    var act = shelvesEl.querySelector('[aria-current="page"]');
    if (act && shelvesEl.scrollWidth > shelvesEl.clientWidth){
      var ur = shelvesEl.getBoundingClientRect(), ar = act.getBoundingClientRect();
      var pr = parseFloat(getComputedStyle(shelvesEl).paddingRight) || 0;
      if (ar.right > ur.right - pr) shelvesEl.scrollLeft += ar.right - (ur.right - pr);
      else if (ar.left < ur.left) shelvesEl.scrollLeft -= ur.left - ar.left;
    }
    syncDialog(items);
  }

  /* ---------- detail ---------- */
  var lastTrigger = null, pushedBook = false, currentItems = [];
  function authorsLine(b){
    var all = [b.author].concat(b.additionalAuthors||[]).filter(Boolean);
    if (all.length<=1) return all[0] || "";
    return all.slice(0,-1).join(", ") + " and " + all[all.length-1];
  }
  function formatYear(y){ if (y==null) return null; return y<0 ? Math.abs(y)+" BCE" : String(y); }
  function fillDetail(b, items){
    $("d-cover").innerHTML = coverHTML(b,true);
    $("d-status").textContent = STATUS[b.shelf]||b.shelf;
    $("d-title").textContent = b.title;
    $("d-by").textContent = authorsLine(b);
    var rt=$("d-rating");
    if (b.rating){ rt.hidden=false; rt.innerHTML = starsHTML(b.rating); } else { rt.hidden=true; rt.innerHTML=""; }
    var rv=$("d-review");
    if (b.review){ rv.hidden=false; $("d-review-text").textContent = "“"+b.review+"”"; } else { rv.hidden=true; }
    var facts=[];
    if (b.pages) facts.push(["Pages", b.pages.toLocaleString("en-US")]);
    if (formatYear(b.year)) facts.push(["First published", formatYear(b.year)]);
    if (b.publisher) facts.push(["Publisher", b.publisher]);
    if (b.format) facts.push(["Format", b.format]);
    $("d-facts").innerHTML = facts.map(function(f){ return "<dt>"+esc(f[0])+"</dt><dd>"+esc(f[1])+"</dd>"; }).join("");
    var idx = items.findIndex(function(x){ return x.id===b.id; });
    $("d-prev").disabled = idx<=0;
    $("d-next").disabled = idx<0 || idx>=items.length-1;
    currentItems = items;
  }
  function syncDialog(items){
    if (state.book){
      var b = byId[state.book];
      var inList = items.some(function(x){ return x.id===b.id; });
      fillDetail(b, inList ? items : [b]);
      if (!dlg.open){
        dlg.showModal();
        $("d-close").focus({preventScroll:true});
      }
    } else if (dlg.open){
      dlg.close();
    }
  }
  function openBook(id, trigger){
    lastTrigger = trigger || null;
    state.book = id; pushedBook = true;
    writeState(true);
    render();
  }
  function closeBook(){
    if (pushedBook){ pushedBook=false; history.back(); }
    else { state.book=null; writeState(false); render(); }
  }
  dlg.addEventListener("close", function(){
    if (state.book){ state.book=null; writeState(false); render(); }
    var visible = function(el){ return el && document.contains(el) && el.getClientRects().length>0; };
    var t = visible(lastTrigger) ? lastTrigger : null;
    if (!t && lastTriggerId){ t = Array.prototype.filter.call(document.querySelectorAll('[data-book="'+CSS.escape(lastTriggerId)+'"]'), visible)[0] || null; }
    (t || shelfH).focus({preventScroll:true});
  });
  dlg.addEventListener("cancel", function(e){ e.preventDefault(); closeBook(); });
  dlg.addEventListener("click", function(e){ if (e.target===dlg) closeBook(); });
  $("d-close").addEventListener("click", closeBook);
  var lastTriggerId = null;
  function step(dir){
    var idx = currentItems.findIndex(function(x){ return x.id===state.book; });
    var n = currentItems[idx+dir];
    if (!n) return;
    state.book = n.id; lastTriggerId = n.id; lastTrigger = null; writeState(false); render();
    $("d-close").focus({preventScroll:true});
  }
  $("d-prev").addEventListener("click", function(){ step(-1); });
  $("d-next").addEventListener("click", function(){ step(1); });
  dlg.addEventListener("keydown", function(e){
    if (e.key==="ArrowLeft"){ e.preventDefault(); step(-1); }
    if (e.key==="ArrowRight"){ e.preventDefault(); step(1); }
  });

  document.addEventListener("click", function(e){
    var a = e.target.closest("a[data-book]");
    if (a && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button===0){
      e.preventDefault();
      lastTriggerId = a.getAttribute("data-book");
      openBook(lastTriggerId, a);
      return;
    }
    var s = e.target.closest("a[data-shelf]");
    if (s && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button===0){
      e.preventDefault();
      state.shelf = s.getAttribute("data-shelf"); state.book=null;
      writeState(true); render();
      var again = shelvesEl.querySelector('[data-shelf="'+state.shelf+'"]'); if (again) again.focus({preventScroll:true});
    }
  });

  qEl.addEventListener("input", function(){
    state.q = qEl.value.trim(); state.book=null;
    writeState(false); render();
  });
  qEl.addEventListener("keydown", function(e){
    if (e.key==="Escape" && qEl.value){ e.stopPropagation(); qEl.value=""; state.q=""; writeState(false); render(); }
    if (e.key==="Enter"){ e.preventDefault(); var first=grid.querySelector(".book-link"); if (first) first.focus(); }
  });
  qClear.addEventListener("click", function(){ qEl.value=""; state.q=""; writeState(false); render(); qEl.focus(); });
  sortEl.addEventListener("change", function(){ state.sort = sortEl.value; writeState(true); render(); });
  $("empty-reset").addEventListener("click", function(){
    state.shelf="all"; state.q=""; qEl.value=""; writeState(true); render();
    var a = shelvesEl.querySelector('[data-shelf="all"]'); if (a) a.focus();
  });

  window.addEventListener("popstate", function(){
    var had = dlg.open;
    state = readState();
    if (!state.book) pushedBook=false;
    if (qEl.value.trim()!==state.q) qEl.value = state.q;
    render();
  });
  window.addEventListener("hashchange", function(){
    var s = readState();
    if (JSON.stringify(s)!==JSON.stringify(state)){ state = s; if (qEl.value.trim()!==state.q) qEl.value=state.q; render(); }
  });

  qEl.value = state.q;
  render();
})();

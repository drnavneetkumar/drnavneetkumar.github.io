/* Shared behaviour: theme, menu, publication rendering, citations */
(function () {
  "use strict";
  var root = document.documentElement;

  /* ---------- Theme ---------- */
  function getStored() { try { return localStorage.getItem("nk-theme"); } catch (e) { return null; } }
  function setStored(v) { try { localStorage.setItem("nk-theme", v); } catch (e) {} }
  var stored = getStored();
  if (stored) root.setAttribute("data-theme", stored);
  function isDark() {
    var t = root.getAttribute("data-theme");
    if (t) return t === "dark";
    return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function syncIcon() {
    var b = document.getElementById("theme-toggle");
    if (b) b.innerHTML = isDark() ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
  }

  document.addEventListener("DOMContentLoaded", function () {
    syncIcon();
    var tb = document.getElementById("theme-toggle");
    if (tb) tb.addEventListener("click", function () {
      if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) return; // handled by animated switch below
      var next = isDark() ? "light" : "dark";
      root.setAttribute("data-theme", next); setStored(next); syncIcon();
    });
    var mb = document.getElementById("menu-btn"), nl = document.getElementById("nav-links");
    if (mb && nl) {
      mb.addEventListener("click", function () { nl.classList.toggle("open"); mb.setAttribute("aria-expanded", nl.classList.contains("open")); });
      nl.addEventListener("click", function (e) { if (e.target.tagName === "A") nl.classList.remove("open"); });
    }
    var y = document.getElementById("year"); if (y) y.textContent = new Date().getFullYear();

    // Reveal on scroll
    var els = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
      }, { rootMargin: "0px 0px -60px 0px" });
      els.forEach(function (el) { io.observe(el); });
    } else els.forEach(function (el) { el.classList.add("in"); });

    // Metrics placeholders: <span data-metric="citations">
    var M = window.SCHOLAR_METRICS || {};
    document.querySelectorAll("[data-metric]").forEach(function (el) {
      var k = el.getAttribute("data-metric");
      if (M[k] !== undefined) el.textContent = typeof M[k] === "number" ? M[k].toLocaleString("en-IN") : M[k];
    });
  });

  /* ---------- Publication helpers ---------- */
  var TYPE_LABEL = { journal: "Journal article", conference: "Conference paper", chapter: "Book chapter", book: "Book", patent: "Patent", report: "Report / strategy paper", popular: "Popular article" };
  var ME = /(Kumar, N\.|Kumar, Navneet|Navneet Kumar)/g;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function slug(p) {
    var first = p.a.split(",")[0].trim().toLowerCase().replace(/[^a-z]/g, "");
    var w = p.t.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(" ").filter(function (x) { return x.length > 3; })[0] || "work";
    return first + (p.y || "patent") + w;
  }
  function apa(p) {
    var s = p.a + " (" + (p.y || "granted") + "). " + p.t + ". " + p.v + ".";
    if (p.doi) s += " " + p.doi;
    return s;
  }
  function bibtex(p) {
    var kind = { journal: "article", conference: "inproceedings", chapter: "incollection", book: "book", patent: "misc", report: "techreport", popular: "misc" }[p.type] || "misc";
    var authors = p.a.replace(/\s*\(.*?\)\s*/g, "").replace(/ et al\./, "").split(/,\s*(?=[A-Z][A-Za-z\-' ]+,)/).map(function (x) { return x.trim().replace(/,$/, ""); }).join(" and ");
    var venueKey = { article: "journal", inproceedings: "booktitle", incollection: "booktitle", book: "publisher", techreport: "institution", misc: "howpublished" }[kind];
    var lines = ["@" + kind + "{" + (p._id || slug(p)) + ",", "  title = {" + p.t + "},", "  author = {" + authors + "},", "  " + venueKey + " = {" + p.v + "},", "  year = {" + (p.y || "") + "}"];
    if (p.doi) lines[lines.length - 1] += ",\n  url = {" + p.doi + "}";
    return lines.join("\n") + "\n}";
  }
  function scholarLink(p) { return "https://scholar.google.com/scholar?q=" + encodeURIComponent('"' + p.t + '"'); }

  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove("show"); }, 1800);
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { toast("Copied to clipboard"); }, fallback);
    else fallback();
    function fallback() {
      var ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast("Copied to clipboard"); } catch (e) { toast("Copy failed"); }
      document.body.removeChild(ta);
    }
  }

  function renderPub(p) {
    var id = p._id || slug(p);
    var li = document.createElement("li");
    li.className = "pub"; li.id = id;
    var cites = p.c ? '<div class="cites" title="Google Scholar citations"><b>' + p.c + '</b><span>citations</span></div>' : "";
    var chips = '<span class="chip type">' + TYPE_LABEL[p.type] + "</span>" + (p.y ? '<span class="chip">' + p.y + "</span>" : '<span class="chip">Granted</span>');
    if (p.naas) chips += '<span class="chip naas">' + esc(p.naas) + "</span>";
    if (p.award) chips += '<span class="chip award"><i class="fa-solid fa-award"></i> ' + esc(p.award) + "</span>";
    var acts = "";
    if (p.doi) acts += '<a href="' + esc(p.doi) + '" target="_blank" rel="noopener"><i class="fa-solid fa-arrow-up-right-from-square"></i> DOI</a>';
    if (p.type !== "popular" && p.type !== "report") acts += '<a href="' + scholarLink(p) + '" target="_blank" rel="noopener"><i class="fa-brands fa-google-scholar"></i> Scholar</a>';
    acts += '<button type="button" data-act="cite">Cite</button><button type="button" data-act="bib">BibTeX</button>';
    li.innerHTML =
      '<div><div class="t">' + esc(p.t) + '</div><div class="a">' + esc(p.a).replace(ME, "<b>$1</b>") + '</div><div class="v">' + esc(p.v) + "</div>" +
      (p.note ? '<div class="note">' + esc(p.note) + "</div>" : "") +
      '<div class="meta">' + chips + '<span style="flex:1"></span><span class="acts">' + acts + "</span></div></div>" +
      cites + "<pre></pre>";
    li.querySelector('[data-act="cite"]').addEventListener("click", function () { copy(apa(p)); });
    li.querySelector('[data-act="bib"]').addEventListener("click", function () {
      var pre = li.querySelector("pre");
      if (!pre.textContent) pre.textContent = bibtex(p);
      pre.classList.toggle("show");
      if (pre.classList.contains("show")) copy(pre.textContent);
    });
    return li;
  }

  // Assign stable, unique ids (used for #anchors and BibTeX keys)
  (function () {
    var seen = {};
    (window.PUBLICATIONS || []).forEach(function (p) {
      var base = p.id || slug(p), id = base, n = 1;
      while (seen[id]) id = base + String.fromCharCode(97 + n++);
      seen[id] = 1; p._id = id;
    });
  })();

  window.NK = { renderPub: renderPub, bibtex: bibtex, apa: apa, copy: copy, slug: slug, TYPE_LABEL: TYPE_LABEL, toast: toast };
})();

/* =========================================================
   Motion & interaction layer (all optional, respects reduced motion)
   ========================================================= */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && matchMedia("(pointer: fine)").matches;

  function onReady(fn) { document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", fn) : fn(); }

  /* ---------- Count-up numbers ---------- */
  function countUp(el) {
    if (el.dataset.counted) return; el.dataset.counted = "1";
    var txt = el.textContent.trim(), m = txt.match(/^([^\d]*)([\d,]+)(.*)$/);
    if (!m) return;
    var pre = m[1], target = parseInt(m[2].replace(/,/g, ""), 10), suf = m[3];
    if (reduce || !target) return;
    var dur = Math.min(1800, 700 + target * 2), t0 = null;
    function step(ts) {
      if (!t0) t0 = ts;
      var k = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      if (el._target !== undefined) target = el._target;
      el.textContent = pre + Math.round(target * e).toLocaleString("en-IN") + suf;
      if (k < 1) requestAnimationFrame(step);
    }
    el.textContent = pre + "0" + suf;
    requestAnimationFrame(step);
  }
  window.NKcountUp = countUp;

  onReady(function () {
    var header = document.querySelector(".site-header"), prog = document.getElementById("progress"), top = document.getElementById("to-top");

    /* Stagger reveals among siblings */
    var groups = new Map();
    document.querySelectorAll(".reveal").forEach(function (el) {
      var p = el.parentElement, arr = groups.get(p) || []; arr.push(el); groups.set(p, arr);
    });
    groups.forEach(function (arr) { arr.forEach(function (el, i) { el.style.setProperty("--d", Math.min(i * 0.09, 0.45) + "s"); }); });
    document.querySelectorAll(".two-col > .reveal:first-child, .two-col > .timeline:first-child").forEach(function (el) { el.classList.add("from-left"); });
    document.querySelectorAll(".two-col > .reveal:last-child, .two-col > .timeline:last-child").forEach(function (el) { el.classList.add("from-right"); });
    document.querySelectorAll(".metrics.reveal, .stat-strip.reveal, .table-wrap.reveal").forEach(function (el) { el.classList.add("zoom"); });

    /* Count-ups when visible */
    var counters = document.querySelectorAll(".metric .num, [data-count], .portrait .badge b > span");
    if ("IntersectionObserver" in window) {
      var cio = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) { if (en.isIntersecting) { countUp(en.target); cio.unobserve(en.target); } });
      }, { threshold: 0.6 });
      counters.forEach(function (c) { cio.observe(c); });
    }

    /* Rotating role words */
    var rot = document.querySelector(".rotator");
    if (rot && !reduce) {
      var words = rot.dataset.words.split("|"), i = 0, w = rot.querySelector(".rot-word");
      setInterval(function () {
        if (document.hidden) return;
        w.classList.add("out");
        setTimeout(function () {
          i = (i + 1) % words.length; w.textContent = words[i];
          w.classList.remove("out"); w.classList.add("in");
          requestAnimationFrame(function () { requestAnimationFrame(function () { w.classList.remove("in"); }); });
        }, 350);
      }, 2800);
    }

    /* Scroll-linked: progress bar, header shadow, back-to-top, timeline draw, scrollspy */
    var lines = Array.prototype.slice.call(document.querySelectorAll(".timeline"));
    var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a[href^="#"]'));
    var secs = links.map(function (a) { return document.querySelector(a.getAttribute("href")); });
    var ticking = false;
    function onScroll() {
      ticking = false;
      var y = window.scrollY, h = document.documentElement.scrollHeight - innerHeight;
      if (prog) prog.style.transform = "scaleX(" + (h > 0 ? y / h : 0) + ")";
      if (header) header.classList.toggle("scrolled", y > 8);
      if (top) top.classList.toggle("show", y > 700);
      lines.forEach(function (ol) {
        var r = ol.getBoundingClientRect(), p = Math.max(0, Math.min(1, (innerHeight * 0.75 - r.top) / r.height));
        ol.style.setProperty("--p", reduce ? 1 : p);
        ol.querySelectorAll("li").forEach(function (li) { li.classList.toggle("lit", li.getBoundingClientRect().top < innerHeight * 0.75 && !li.classList.contains("now")); });
      });
      var cur = -1;
      secs.forEach(function (s, k) { if (s && s.getBoundingClientRect().top < 120) cur = k; });
      links.forEach(function (a, k) { a.classList.toggle("active", k === cur); });
    }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    onScroll();
    if (top) top.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });

    /* Cursor spotlight on cards */
    if (fine) document.addEventListener("pointermove", function (e) {
      var c = e.target.closest && e.target.closest(".theme, .metric, .pub, .stat-strip div");
      if (!c) return;
      var r = c.getBoundingClientRect();
      c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px");
    }, { passive: true });

    /* Portrait tilt */
    var por = document.querySelector(".portrait"), frame = por && por.querySelector(".frame");
    if (por && fine && !reduce) {
      por.addEventListener("pointermove", function (e) {
        var r = por.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        frame.style.setProperty("--ry", (x * 10) + "deg"); frame.style.setProperty("--rx", (-y * 10) + "deg");
      });
      por.addEventListener("pointerleave", function () { frame.style.setProperty("--ry", "0deg"); frame.style.setProperty("--rx", "0deg"); });
    }

    /* Smooth circular theme switch (View Transitions API where supported) */
    var tb = document.getElementById("theme-toggle");
    if (tb && document.startViewTransition && !reduce) {
      tb.addEventListener("click", function (e) {
        e.stopImmediatePropagation();
        var root = document.documentElement, dark = root.getAttribute("data-theme") ? root.getAttribute("data-theme") === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
        var next = dark ? "light" : "dark", r = tb.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        var rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        var vt = document.startViewTransition(function () {
          root.setAttribute("data-theme", next);
          try { localStorage.setItem("nk-theme", next); } catch (err) {}
          tb.innerHTML = next === "dark" ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
        });
        vt.ready.then(function () {
          root.animate({ clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + rad + "px at " + x + "px " + y + "px)"] },
            { duration: 600, easing: "cubic-bezier(.22,1,.36,1)", pseudoElement: "::view-transition-new(root)" });
        });
      }, true);
    }
  });
})();

/* =========================================================
   Live Google Scholar numbers from scholar.json
   (refreshed daily by .github/workflows/update-scholar.yml).
   data.js stays the fallback when the file can't be loaded,
   e.g. when index.html is opened straight from disk.
   ========================================================= */
(function () {
  "use strict";
  function norm(s) { return String(s || "").toLowerCase().replace(/\/navneet k.*$/, "").replace(/…|\.\.\.$/g, "").replace(/[^a-z0-9]/g, ""); }
  function fmt(v) { return typeof v === "number" ? v.toLocaleString("en-IN") : v; }

  function matchCount(p, papers) {
    if (p.scholarMatch) {
      var re = new RegExp(p.scholarMatch, "i"), sum = 0, hit = false;
      papers.forEach(function (s) { if (re.test(s.title)) { sum += s.citations || 0; hit = true; } });
      return hit ? sum : null;
    }
    var key = norm(p.t), total = 0, found = false;
    papers.forEach(function (s) {
      var raw = String(s.title || ""), st = norm(raw), trunc = /…\s*$|\.\.\.\s*$/.test(raw);
      var ok = st === key ||
        (st.indexOf(key) === 0 && st.length - key.length <= 3) ||          // "Processing of Cereals 10"
        (trunc && st.length > 30 && (key.indexOf(st) === 0 || st.indexOf(key) === 0)) || // titles Scholar cut short
        (key.length > 30 && st.indexOf(key) === 0 && /\/navneet/i.test(raw));
      if (ok) { total += s.citations || 0; found = true; }
    });
    return found ? total : null;
  }

  function apply(j) {
    if (!j || typeof j.citations !== "number") return false;
    var M = window.SCHOLAR_METRICS = window.SCHOLAR_METRICS || {};
    M.citations = j.citations; M.hIndex = j.h_index; M.i10 = j.i10_index;
    if (j.recent) { M.citationsSince2021 = j.recent.citations; M.hIndexSince2021 = j.recent.h_index; M.i10Since2021 = j.recent.i10_index; }
    if (j.history && j.history.length) { var h = {}; j.history.forEach(function (r) { h[r.year] = r.citations; }); M.citationsPerYear = h; }
    if (j.updated) {
      var d = new Date(j.updated);
      if (!isNaN(d)) M.updated = d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    }
    var papers = j.papers || [];
    (window.PUBLICATIONS || []).forEach(function (p) {
      if (["popular", "report", "patent"].indexOf(p.type) > -1) return;
      var c = matchCount(p, papers);
      if (c !== null) p.c = c || undefined;
    });
    document.querySelectorAll("[data-metric]").forEach(function (el) {
      var k = el.getAttribute("data-metric");
      if (M[k] === undefined) return;
      if (typeof M[k] === "number") el._target = M[k];   // a count-up already running ends on the new value
      el.textContent = fmt(M[k]);
    });
    return true;
  }

  var ready = new Promise(function (resolve) {
    if (location.protocol === "file:" || !window.fetch) return resolve(false);
    var done = false, finish = function (v) { if (!done) { done = true; resolve(v); } };
    setTimeout(function () { finish(false); }, 2500);
    fetch("scholar.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        var go = function () { finish(apply(j)); };
        document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", go) : go();
      })
      .catch(function () { finish(false); });
  });
  if (window.NK) window.NK.scholarReady = ready;
})();

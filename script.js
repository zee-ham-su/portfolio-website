(function () {
  var root = document.documentElement;
  var toggle = document.getElementById("theme-toggle");
  var holder = document.getElementById("chart");
  var NS = "http://www.w3.org/2000/svg";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- theme ----------------------------------------------------------
  function applyTheme(t, save) {
    root.dataset.theme = t;
    toggle.textContent = t === "dark" ? "Light mode" : "Dark mode";
    toggle.setAttribute("aria-pressed", String(t === "dark"));
    if (save) { try { localStorage.setItem("theme", t); } catch (e) {} }
  }
  applyTheme(root.dataset.theme, false);
  toggle.addEventListener("click", function () {
    applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true);
  });

  // ---- hydrograph: invented river-stage data --------------------------
  var N = 97, MAX = 6, WATCH = 3.0, WARN = 4.5;
  var stage = [];
  for (var i = 0; i < N; i++) {
    var base = 1.1 + 0.15 * Math.sin(i / 7);
    var p1 = 2.6 * Math.exp(-Math.pow((i - 26) / 7, 2) * 0.5);
    var p2 = 3.9 * Math.exp(-Math.pow((i - 66) / 8.5, 2) * 0.5);
    stage.push(base + p1 + p2 + 0.05 * Math.sin(i * 1.9));
  }
  var peak = stage.indexOf(Math.max.apply(null, stage));

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function build() {
    holder.textContent = "";
    var w = holder.clientWidth, h = holder.clientHeight;
    if (!w || !h) return;
    var top = 40, bottom = 6;
    var X = function (i) { return (i / (N - 1)) * w; };
    var Y = function (v) { return top + (1 - v / MAX) * (h - top - bottom); };
    var svg = el("svg", { viewBox: "0 0 " + w + " " + h, "aria-hidden": "true" }, holder);

    var defs = el("defs", {}, svg);
    var clipAbove = el("clipPath", { id: "above" }, defs);
    el("rect", { x: 0, y: 0, width: w, height: Y(WARN) }, clipAbove);
    var clipBelow = el("clipPath", { id: "below" }, defs);
    el("rect", { x: 0, y: Y(WARN), width: w, height: h }, clipBelow);

    // threshold lines
    [[WATCH, "Watch 3.0 m"], [WARN, "Warning 4.5 m"]].forEach(function (t) {
      el("line", { x1: 0, x2: w, y1: Y(t[0]), y2: Y(t[0]), stroke: "#fff", "stroke-opacity": 0.5, "stroke-dasharray": "5 6", "stroke-width": 1.5 }, svg);
      var tx = el("text", { x: w - 4, y: Y(t[0]) - 6, "text-anchor": "end", fill: "#fff", "fill-opacity": 0.85, "font-size": 13, "font-family": "Hanken Grotesk, sans-serif", "font-weight": 600 }, svg);
      tx.textContent = t[1];
    });

    var d = "", a;
    for (var i = 0; i < N; i++) d += (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(stage[i]).toFixed(1);
    a = d + "L" + w + " " + h + "L0 " + h + "Z";
    var area = el("path", { d: a, fill: "#fff", "fill-opacity": 0.12 }, svg);

    var lineWhite = el("path", { d: d, fill: "none", stroke: "#fff", "stroke-width": 3.5, "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": "url(#below)" }, svg);
    var lineWarn = el("path", { d: d, fill: "none", stroke: "#ffd23f", "stroke-width": 4.5, "stroke-linejoin": "round", "stroke-linecap": "round", "clip-path": "url(#above)" }, svg);

    // peak marker
    var pk = el("g", {}, svg);
    el("circle", { cx: X(peak), cy: Y(stage[peak]), r: 6, fill: "#ffd23f" }, pk);
    var pt = el("text", { x: X(peak), y: Y(stage[peak]) - 14, "text-anchor": "middle", fill: "#ffd23f", "font-size": 15, "font-weight": 700, "font-family": "Hanken Grotesk, sans-serif" }, pk);
    pt.textContent = "Peak " + stage[peak].toFixed(1) + " m";

    // scrubber
    var scrub = el("g", { visibility: "hidden" }, svg);
    var sl = el("line", { y1: top - 6, y2: h, stroke: "#fff", "stroke-width": 1.5 }, scrub);
    var sd = el("circle", { r: 5, fill: "#fff" }, scrub);
    var st = el("text", { y: 12, fill: "#fff", "font-size": 14, "font-weight": 700, "font-family": "Hanken Grotesk, sans-serif" }, scrub);
    function move(clientX) {
      var r = holder.getBoundingClientRect();
      var i = Math.max(0, Math.min(N - 1, Math.round(((clientX - r.left) / r.width) * (N - 1))));
      var x = X(i);
      sl.setAttribute("x1", x); sl.setAttribute("x2", x);
      sd.setAttribute("cx", x); sd.setAttribute("cy", Y(stage[i]));
      var right = x > w - 150;
      st.setAttribute("x", right ? x - 8 : x + 8);
      st.setAttribute("text-anchor", right ? "end" : "start");
      st.textContent = "Hour " + i + ": " + stage[i].toFixed(1) + " m" + (stage[i] >= WARN ? " (warning)" : stage[i] >= WATCH ? " (watch)" : "");
      scrub.setAttribute("visibility", "visible");
    }
    holder.onpointermove = function (e) { move(e.clientX); };
    holder.onpointerleave = function () { scrub.setAttribute("visibility", "hidden"); };

    // one orchestrated moment: the line draws in once
    if (!reduce && !build.done) {
      build.done = true;
      var len = 0;
      [lineWhite, lineWarn].forEach(function (p) { len = Math.max(len, p.getTotalLength()); });
      [lineWhite, lineWarn].forEach(function (p) {
        p.style.strokeDasharray = len; p.style.strokeDashoffset = len;
        p.getBoundingClientRect();
        p.style.transition = "stroke-dashoffset 2.4s cubic-bezier(.4,.1,.2,1)";
        p.style.strokeDashoffset = 0;
      });
      area.style.opacity = 0; area.style.transition = "opacity 1.2s ease 1.4s";
      pk.style.opacity = 0; pk.style.transition = "opacity 0.5s ease 2.2s";
      requestAnimationFrame(function () { area.style.opacity = 1; pk.style.opacity = 1; });
    }
  }
  build();
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(build, 120); });
})();

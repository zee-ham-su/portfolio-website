(function () {
  var root = document.documentElement;
  var toggle = document.getElementById("theme-toggle");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- theme and date ------------------------------------------------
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
  var today = document.getElementById("today");
  if (today) today.textContent = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  // ---- Warren truss, solved by the method of joints -------------------
  // Joints 0-4 are the bottom chord, 5-8 the top chord. 1 panel = 2 m.
  var NS = "http://www.w3.org/2000/svg";
  var P = [[100, 270], [300, 270], [500, 270], [700, 270], [900, 270], [200, 97], [400, 97], [600, 97], [800, 97]];
  var NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];
  var M = [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [0, 5], [5, 1], [1, 6], [6, 2], [2, 7], [7, 3], [3, 8], [8, 4]];
  var holder = document.getElementById("truss");
  var slider = document.getElementById("load");
  var out = document.getElementById("load-out");
  var read = document.getElementById("truss-read");
  var load = parseFloat(slider.value), sel = 2, touched = false;

  function solve(p, joint) {
    var n = 18, A = [], b = [], i, j, k;
    for (i = 0; i < n; i++) { A.push(new Array(n).fill(0)); b.push(0); }
    M.forEach(function (m, k) {
      var a = m[0], c = m[1];
      var dx = P[c][0] - P[a][0], dy = P[a][1] - P[c][1], L = Math.hypot(dx, dy);
      var ux = dx / L, uy = dy / L;
      A[2 * a][k] += ux; A[2 * a + 1][k] += uy;
      A[2 * c][k] -= ux; A[2 * c + 1][k] -= uy;
    });
    A[0][15] = 1; A[1][16] = 1; A[9][17] = 1;      // pin at A, roller at E
    b[2 * joint + 1] = p;                           // downward load on a joint
    for (i = 0; i < n; i++) {
      var piv = i;
      for (j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[piv][i])) piv = j;
      var t = A[i]; A[i] = A[piv]; A[piv] = t; var tb = b[i]; b[i] = b[piv]; b[piv] = tb;
      for (j = i + 1; j < n; j++) {
        var f = A[j][i] / A[i][i];
        if (!f) continue;
        for (k = i; k < n; k++) A[j][k] -= f * A[i][k];
        b[j] -= f * b[i];
      }
    }
    var x = new Array(n).fill(0);
    for (i = n - 1; i >= 0; i--) {
      var s = b[i];
      for (j = i + 1; j < n; j++) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    return x.slice(0, 15);
  }

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function txt(parent, attrs, s) { var t = el("text", attrs, parent); t.textContent = s; return t; }

  function draw() {
    var F = solve(load, sel);
    var maxT = 0, maxC = 0, iT = -1, iC = -1;
    F.forEach(function (f, i) {
      if (f > maxT) { maxT = f; iT = i; }
      if (-f > maxC) { maxC = -f; iC = i; }
    });
    var maxAbs = Math.max(maxT, maxC, 1e-6);
    holder.textContent = "";
    var svg = el("svg", { viewBox: "0 0 1000 424", "aria-hidden": "false" }, holder);

    // supports
    var g = el("g", {}, svg);
    el("polygon", { points: "100,270 80,304 120,304", class: "ink", "stroke-width": 2.5 }, g);
    el("line", { x1: 66, x2: 134, y1: 304, y2: 304, class: "ink", "stroke-width": 2.5 }, g);
    for (var h = 0; h < 5; h++) el("line", { x1: 72 + h * 14, x2: 62 + h * 14, y1: 304, y2: 316, class: "ink", "stroke-width": 1.5 }, g);
    el("circle", { cx: 900, cy: 285, r: 14, class: "ink", "stroke-width": 2.5 }, g);
    el("line", { x1: 866, x2: 934, y1: 304, y2: 304, class: "ink", "stroke-width": 2.5 }, g);
    for (h = 0; h < 5; h++) el("line", { x1: 872 + h * 14, x2: 862 + h * 14, y1: 304, y2: 316, class: "ink", "stroke-width": 1.5 }, g);

    // members
    var mem = el("g", { "stroke-linecap": "butt" }, svg);
    var lab = el("g", {}, svg);
    M.forEach(function (m, i) {
      var a = P[m[0]], c = P[m[1]], f = F[i];
      var cls = Math.abs(f) < 0.05 ? "m-z" : (f > 0 ? "m-t" : "m-c");
      var w = 3 + 13 * Math.abs(f) / maxAbs;
      el("line", { x1: a[0], y1: a[1], x2: c[0], y2: c[1], class: cls, "stroke-width": w.toFixed(1) }, mem);
      if (Math.abs(f) >= 0.5) {
        var mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2;
        var dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy);
        var nx = -dy / L, ny = dx / L;
        if (ny > 0) { nx = -nx; ny = -ny; }                 // keep labels on the upper side
        var inside = m[0] >= 5 && m[1] >= 5 ? 1 : 0;       // top chord: label above
        var off = (w / 2) + 14;
        if (!inside && m[0] < 5 && m[1] < 5) { nx = -nx; ny = -ny; } // bottom chord: label below
        txt(lab, { x: mx + nx * off, y: my + ny * off + 5, "text-anchor": "middle", class: "flabel" }, (f > 0 ? "+" : "") + f.toFixed(0));
      }
    });

    // load arrow
    var jp = P[sel], top = sel >= 5, len = 30 + load * 0.45;
    var tail = top ? jp[1] - 22 - len : jp[1] + 22;
    var head = top ? jp[1] - 22 : jp[1] + 22 + len;
    if (load > 0) {
      el("line", { x1: jp[0], x2: jp[0], y1: tail, y2: head - 8, class: "ink", "stroke-width": 3 }, svg);
      el("polygon", { points: (jp[0] - 8) + "," + (head - 14) + " " + (jp[0] + 8) + "," + (head - 14) + " " + jp[0] + "," + head, class: "inkfill" }, svg);
      txt(svg, { x: jp[0] + 14, y: (tail + head) / 2 + 6, class: "loadtxt" }, load + " kN");
    }

    // joints (focusable)
    P.forEach(function (p, i) {
      el("circle", { cx: p[0], cy: p[1], r: 8, class: "joint" + (i === sel ? " sel" : "") }, svg);
      var hit = el("circle", { cx: p[0], cy: p[1], r: 22, class: "hit", tabindex: 0, role: "button", "aria-label": "Place the load at joint " + NAMES[i] + (i === sel ? " (current)" : "") }, svg);
      hit.addEventListener("click", function () { place(i); });
      hit.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); place(i); } });
      var lx = i === 4 ? p[0] + 24 : p[0] - 20, ly = i >= 5 ? p[1] - 14 : (i === 0 || i === 4 ? p[1] - 14 : p[1] + 32);
      txt(svg, { x: lx, y: ly, "text-anchor": "middle", class: "dimtxt" }, NAMES[i]);
    });

    // dimension lines
    var d = el("g", {}, svg);
    el("line", { x1: 100, x2: 900, y1: 408, y2: 408, class: "ink", "stroke-width": 1.5 }, d);
    [100, 300, 500, 700, 900].forEach(function (x) { el("line", { x1: x, x2: x, y1: 400, y2: 416, class: "ink", "stroke-width": 1.5 }, d); });
    txt(d, { x: 500, y: 399, "text-anchor": "middle", class: "dimtxt" }, "4 panels at 2.0 m = 8.0 m");
    el("line", { x1: 40, x2: 40, y1: 97, y2: 270, class: "ink", "stroke-width": 1.5 }, d);
    el("line", { x1: 32, x2: 48, y1: 97, y2: 97, class: "ink", "stroke-width": 1.5 }, d);
    el("line", { x1: 32, x2: 48, y1: 270, y2: 270, class: "ink", "stroke-width": 1.5 }, d);
    var vt = txt(d, { x: 28, y: 184, "text-anchor": "middle", class: "dimtxt", transform: "rotate(-90 28 184)" }, "1.73 m");

    out.textContent = load + " kN";
    var mname = function (i) { return NAMES[M[i][0]] + NAMES[M[i][1]]; };
    read.textContent = load === 0 ? "No load. Forces in kN, thickness shows size." :
      "Load " + load + " kN at joint " + NAMES[sel] + ". Most tension +" + maxT.toFixed(0) + " (" + mname(iT) + "), most compression -" + maxC.toFixed(0) + " (" + mname(iC) + ").";
  }

  function place(i) { touched = true; sel = i; draw(); }
  slider.addEventListener("input", function () { touched = true; load = parseFloat(slider.value); draw(); });

  // one orchestrated moment: the load comes on once at page load
  var target = load;
  if (!reduce) {
    var start = null, dur = 1800;
    load = 0; slider.value = 0; draw();
    (function step(ts) {
      if (touched) return;
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / dur), e = 1 - Math.pow(1 - p, 3);
      load = Math.round(target * e); slider.value = load; draw();
      if (p < 1) requestAnimationFrame(step);
    })(performance.now());
  } else { draw(); }
})();

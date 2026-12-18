(function () {
  var root = document.documentElement;
  var toggle = document.getElementById("theme-toggle");
  var canvas = document.getElementById("terrain");
  var slider = document.getElementById("level");
  var out = document.getElementById("level-out");
  var W = 960, H = 640, heights, colors = {}, level = parseFloat(slider.value);

  // ---- terrain: invented heightfield with a river valley -------------
  function hash(x, y) {
    var n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y) {
    var s = 0, amp = 0.5, f = 1;
    for (var i = 0; i < 5; i++) { s += amp * vnoise(x * f, y * f); amp *= 0.5; f *= 2; }
    return s;
  }
  function buildTerrain() {
    heights = new Float32Array(W * H);
    for (var y = 0; y < H; y++) {
      var cx = W * (0.36 + 0.17 * Math.sin(y / H * 5.2 + 0.6) + 0.05 * Math.sin(y / H * 13));
      for (var x = 0; x < W; x++) {
        var d = (x - cx) / W;
        var h = 2.2 + 11 * fbm(x / W * 3.6 + 7.3, y / W * 3.6 + 2.1) - 6.5 * Math.exp(-(d * d) / 0.006);
        heights[y * W + x] = h < 0 ? 0 : h;
      }
    }
  }

  // ---- drawing -------------------------------------------------------
  function hex(v) {
    v = v.trim();
    return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
  }
  function pack(c) { return (255 << 24) | (c[2] << 16) | (c[1] << 8) | c[0]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t | 0, a[1] + (b[1] - a[1]) * t | 0, a[2] + (b[2] - a[2]) * t | 0]; }
  function readColors() {
    var cs = getComputedStyle(root);
    ["land", "line", "index", "water", "deep", "shore"].forEach(function (k) {
      colors[k] = hex(cs.getPropertyValue("--map-" + k));
    });
  }
  var ctx, image, buf;
  function draw() {
    if (!ctx) return;
    var land = pack(colors.land), line = pack(colors.line), idx = pack(colors.index), shore = pack(colors.shore);
    var ramp = [];
    for (var i = 0; i <= 32; i++) ramp.push(pack(mix(colors.water, colors.deep, i / 32)));
    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var i0 = y * W + x, h = heights[i0];
        var hr = x < W - 1 ? heights[i0 + 1] : h, hd = y < H - 1 ? heights[i0 + W] : h;
        var wet = h < level;
        if (wet) {
          if (hr >= level || hd >= level) { buf[i0] = shore; }
          else { buf[i0] = ramp[Math.min(32, ((level - h) / 6 * 32) | 0)]; }
        } else if ((hr < level) || (hd < level)) {
          buf[i0] = shore;
        } else {
          var b = Math.floor(h), br = Math.floor(hr), bd = Math.floor(hd);
          if (b !== br || b !== bd) {
            var top = Math.max(b, br, bd);
            buf[i0] = top % 5 === 0 ? idx : line;
          } else { buf[i0] = land; }
        }
      }
    }
    ctx.putImageData(image, 0, 0);
  }
  function setLevel(v) {
    level = v;
    out.textContent = "+" + v.toFixed(1) + " m";
    draw();
  }

  // ---- theme ---------------------------------------------------------
  function applyTheme(t, save) {
    root.dataset.theme = t;
    toggle.textContent = t === "dark" ? "Light mode" : "Dark mode";
    toggle.setAttribute("aria-pressed", String(t === "dark"));
    if (save) { try { localStorage.setItem("theme", t); } catch (e) {} }
    readColors();
    draw();
  }
  toggle.addEventListener("click", function () {
    applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true);
  });

  // ---- init ----------------------------------------------------------
  if (canvas.getContext) {
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext("2d");
    image = ctx.createImageData(W, H);
    buf = new Uint32Array(image.data.buffer);
    buildTerrain();
  }
  applyTheme(root.dataset.theme, false);

  var target = parseFloat(slider.value), touched = false;
  slider.addEventListener("input", function () { touched = true; setLevel(parseFloat(slider.value)); });

  // one orchestrated moment: the water rises once on load
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!reduce && ctx) {
    var start = null, dur = 2600;
    setLevel(0);
    slider.value = 0;
    (function step(ts) {
      if (touched) return;
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / dur), e = 1 - Math.pow(1 - p, 3);
      var v = Math.round(target * e * 10) / 10;
      slider.value = v; setLevel(v);
      if (p < 1) requestAnimationFrame(step);
    })(performance.now());
    requestAnimationFrame(function () {});
  }
})();

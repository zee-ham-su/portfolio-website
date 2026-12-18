(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---- theme ----------------------------------------------------------
  var toggle = $("#theme-toggle");
  function applyTheme(t, save) {
    root.dataset.theme = t;
    toggle.textContent = t === "dark" ? "Light mode" : "Dark mode";
    toggle.setAttribute("aria-pressed", String(t === "dark"));
    if (save) { try { localStorage.setItem("theme", t); } catch (e) {} }
  }
  applyTheme(root.dataset.theme, false);
  toggle.addEventListener("click", function () { applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true); });

  // ---- sidebar highlights the section in view -------------------------
  var links = $$(".side nav a");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id); });
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    $$("main section[id]").forEach(function (s) { io.observe(s); });
  }

  // ---- data, read from the page so there is one source of truth -------
  function text(el) { return el.textContent.replace(/\s+/g, " ").trim(); }
  function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""); }

  function projectJSON(li) {
    var o = { slug: li.dataset.slug, name: text($("h3", li)), description: text($(".desc", li)) };
    if (li.dataset.stack) o.stack = li.dataset.stack.split(",");
    if (li.dataset.note) o.note = li.dataset.note;
    var a = $$(".links a", li);
    if (a.length) { o.links = {}; a.forEach(function (x) { o.links[slug(text(x))] = x.href; }); }
    return o;
  }
  var projects = $$(".proj").map(projectJSON);
  var skills = {};
  $$("#skilltab tbody tr").forEach(function (tr) { skills[tr.dataset.key] = $$("li", tr).map(text); });
  var training = $$("#traintab tbody tr").map(function (tr) {
    var c = $$("th, td", tr), o = { course: text(c[0]), issued_by: text(c[1]) };
    if (text(c[2])) o.when = text(c[2]);
    var a = $("a", c[3]); if (a) o.certificate = a.href;
    return o;
  });
  var posts = $$("#posts li").map(function (li) { var a = $("a", li); return { title: text(a), url: a.href, summary: text($("span", li)) }; });
  var cvHref = $(".actions .btn-solid").href;
  var engineer = {
    name: "Sufian Hamza",
    role: "Backend engineer",
    location: "Accra, Ghana",
    currently: [
      { organisation: "Forj Online", role: "Backend developer (part-time)", since: "2025-12", stack: ["NestJS", "TypeORM", "PostgreSQL", "Redis", "WebSockets"] },
      { organisation: "NADMO, Hydrometeorological Department", role: "Data and GIS", since: "2025-02", tools: ["QGIS", "KoboToolbox", "HEC-HMS", "HEC-RAS 2D"] }
    ],
    education: [{ school: "KNUST", degree: "BSc Construction Technology and Management", years: "2012 to 2016" }],
    contact: { email: ["hamzasufian2014@gmail.com", "hsufiian@yahoo.com"], github: "https://github.com/zee-ham-su", linkedin: "https://www.linkedin.com/in/hamza-sufian-4b1200106/" },
    endpoints: ["/projects", "/skills", "/training", "/posts", "/cv"]
  };
  var routes = {
    "/": { service: "sufian-hamza", description: "Portfolio of a backend engineer who also works on flood data.", endpoints: ["/engineer", "/projects", "/skills", "/training", "/posts", "/cv"] },
    "/engineer": engineer,
    "/projects": projects,
    "/skills": skills,
    "/training": training,
    "/posts": posts,
    "/cv": { download: cvHref, format: "pdf" }
  };

  // ---- console --------------------------------------------------------
  var form = $("#req"), input = $("#path"), statusEl = $("#status"), bodyEl = $("#body"), code = $("code", bodyEl);
  var timer = null;
  function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function hl(line) {
    return esc(line).replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\b\d+(?:\.\d+)?\b)/g, function (m, str, colon, bool, num) {
      if (str) return colon ? '<span class="k">' + str + "</span>" + colon : '<span class="s">' + str + "</span>";
      if (bool) return '<span class="b">' + bool + "</span>";
      return '<span class="n">' + num + "</span>";
    });
  }
  function norm(p) {
    p = p.trim().split("?")[0].split("#")[0];
    if (!p) return "/";
    if (p.charAt(0) !== "/") p = "/" + p;
    if (p.length > 1) p = p.replace(/\/+$/, "");
    return p.toLowerCase();
  }
  function send(path, animate) {
    path = norm(path);
    input.value = path;
    clearInterval(timer);
    var ok = Object.prototype.hasOwnProperty.call(routes, path);
    var payload = ok ? routes[path] : { error: "Not Found", path: path, try: Object.keys(routes) };
    var json = JSON.stringify(payload, null, 2), lines = json.split("\n");
    var size = new Blob([json]).size;
    statusEl.innerHTML = ok ? '<b class="ok">200 OK</b>application/json, ' + (size / 1024).toFixed(1) + " KB"
                            : '<b class="warn">404 Not Found</b>application/json, ' + (size / 1024).toFixed(1) + " KB";
    bodyEl.scrollTop = 0;
    if (!animate || reduce) { code.innerHTML = lines.map(hl).join("\n"); return; }
    code.innerHTML = "";
    var i = 0, step = Math.max(1, Math.ceil(lines.length / 70));
    bodyEl.setAttribute("aria-busy", "true");
    timer = setInterval(function () {
      i = Math.min(lines.length, i + step);
      code.innerHTML = lines.slice(0, i).map(hl).join("\n");
      if (i >= lines.length) { clearInterval(timer); bodyEl.removeAttribute("aria-busy"); }
    }, 28);
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); send(input.value, false); });
  $$(".chips button").forEach(function (b) { b.addEventListener("click", function () { send(b.dataset.p, false); }); });
  send("/engineer", true);   // one orchestrated moment: the response streams in once

  // ---- per-project JSON toggles ---------------------------------------
  $$(".proj").forEach(function (li, i) {
    var btn = $(".jbtn", li), pre = null;
    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") === "true";
      if (!pre) { pre = document.createElement("pre"); pre.className = "pj"; pre.tabIndex = 0; pre.setAttribute("aria-label", "JSON for " + projects[i].name); pre.innerHTML = JSON.stringify(projects[i], null, 2).split("\n").map(hl).join("\n").replace(/<span class="k">/g, '<span class="k">'); li.appendChild(pre); }
      pre.hidden = open;
      btn.setAttribute("aria-expanded", String(!open));
      btn.textContent = open ? "View JSON" : "Hide JSON";
    });
  });

  // ---- contact form: a real POST ---------------------------------------
  var cf = $("#contact-form"), fs = $("#form-status");
  cf.addEventListener("submit", function (e) {
    if (!window.fetch || !window.FormData) return;
    e.preventDefault();
    var btn = $(".btn", cf);
    btn.disabled = true; fs.innerHTML = '<b class="warn">Sending</b>POST /contact';
    fetch(cf.action, { method: "POST", body: new FormData(cf), headers: { Accept: "application/json" } })
      .then(function (r) {
        if (r.ok) { fs.innerHTML = '<b class="ok">' + r.status + " OK</b>Message sent. I will reply by email."; cf.reset(); }
        else { fs.innerHTML = '<b class="err">' + r.status + " Error</b>Could not send. Email me instead."; }
      })
      .catch(function () { fs.innerHTML = '<b class="err">Network error</b>Could not send. Email me instead.'; })
      .then(function () { btn.disabled = false; });
  });
})();

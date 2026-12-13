/* Atlas of Robots — 交互层
   约束：无第三方依赖；所有动效尊重 prefers-reduced-motion；
   索引表在无 JS 时不会渲染，因此 HTML 里保留了 noscript 摘要。 */

(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var domMap = {};
  (window.DOMAINS || []).forEach(function (d) { domMap[d.k] = d; });

  /* ---------------- 滚动进度 + 导航收起 ---------------- */
  var bar = $("#progress");
  var nav = $("#nav");
  var lastY = window.scrollY;
  var ticking = false;

  function onScroll() {
    var y = window.scrollY;
    var h = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.style.transform = "scaleX(" + (h > 0 ? Math.min(y / h, 1) : 0) + ")";
    if (nav) {
      var dy = y - lastY;
      // 小幅下滑才收起；锚点跳转（dy 很大）保持可见
      if (y > 420 && dy > 6 && dy < 220) nav.dataset.hidden = "true";
      else if (dy < -6 || dy > 220 || y < 80) nav.dataset.hidden = "false";
    }
    lastY = y;
    ticking = false;
  }
  window.addEventListener("scroll", function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () { spy(); onScroll(); });
    }
  }, { passive: true });
  onScroll();

  /* ---------------- 导航定位 ---------------- */
  var navLinks = $$(".nav-links a");
  var linkFor = {};
  navLinks.forEach(function (a) {
    var id = (a.getAttribute("href") || "").replace("#", "");
    var el = id && document.getElementById(id);
    if (el) linkFor[id] = a;
  });
  var sectionIds = Object.keys(linkFor);
  var sectionEls = sectionIds.map(function (id) { return document.getElementById(id); });

  function spy() {
    if (!sectionIds.length) return;
    var mark = window.scrollY + window.innerHeight * 0.32;
    var active = null;
    sectionEls.forEach(function (el, i) {
      if (el && el.offsetTop <= mark) active = sectionIds[i];
    });
    navLinks.forEach(function (a) {
      var on = active && a === linkFor[active];
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }
  spy();

  /* ---------------- 入场 ---------------- */
  if (reduce || !("IntersectionObserver" in window)) {
    $$(".reveal").forEach(function (el) { el.classList.add("in"); });
  } else {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); ro.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
    $$(".reveal").forEach(function (el) { ro.observe(el); });
  }

  /* ---------------- 场景矩阵 ---------------- */
  var mSvg = $("#matrixSvg");
  if (mSvg) {
    var NS = "http://www.w3.org/2000/svg";
    var g = $("#matrixNodes");
    var legend = $("#matrixLegend");
    window.DOMAINS.forEach(function (d, idx) {
      var cx = 86 + d.x * 452;
      var cy = 248 - d.y * 196;
      var no = String(idx + 1).padStart(2, "0");

      var node = document.createElementNS(NS, "g");
      node.setAttribute("class", "matrix-node");
      node.setAttribute("tabindex", "0");
      node.setAttribute("role", "link");
      node.setAttribute("aria-label", no + " " + d.name + "：" + d.en);
      var halo = document.createElementNS(NS, "circle");
      halo.setAttribute("cx", cx); halo.setAttribute("cy", cy); halo.setAttribute("r", 12);
      halo.setAttribute("fill", d.color); halo.setAttribute("fill-opacity", "0.16");
      var dot = document.createElementNS(NS, "circle");
      dot.setAttribute("cx", cx); dot.setAttribute("cy", cy); dot.setAttribute("r", 7.5);
      dot.setAttribute("fill", d.color);
      var t = document.createElementNS(NS, "text");
      t.setAttribute("x", cx); t.setAttribute("y", cy + 2.9);
      t.setAttribute("text-anchor", "middle");
      t.setAttribute("class", "matrix-no");
      t.textContent = no;
      node.appendChild(halo); node.appendChild(dot); node.appendChild(t);

      function go() {
        var sec = document.getElementById("d-" + d.k);
        if (sec) sec.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      }
      node.addEventListener("click", go);
      node.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); go(); }
      });
      g.appendChild(node);

      if (legend) {
        var item = document.createElement("button");
        item.className = "legend-item";
        item.type = "button";
        item.innerHTML = '<i style="background:' + d.color + '"></i><b>' + no + '</b><span>' + d.name + '</span>';
        item.addEventListener("click", go);
        legend.appendChild(item);
      }
    });
  }

  /* ---------------- 索引表 ---------------- */
  var tbody = $("#idxBody");
  var countEl = $("#idxCount");
  var searchEl = $("#idxSearch");
  var state = { dom: "all", region: "all", q: "" };

  function regionOf(c) {
    if (/中国|台湾/.test(c)) return "中国";
    if (/美国|加拿大/.test(c)) return "北美";
    if (/日本|韩国/.test(c)) return "日韩";
    if (/英国|德国|法国|瑞士|瑞典|意大利|丹麦|挪威|西班牙|荷兰|爱沙尼亚|澳大利亚/.test(c)) return "欧洲及其他";
    return "其他";
  }

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }

  function render() {
    if (!tbody) return;
    var list = (window.COMPANIES || []).filter(function (c) {
      if (state.dom !== "all" && c.d !== state.dom) return false;
      if (state.region !== "all" && regionOf(c) !== state.region) return false;
      if (state.q) {
        var hay = [c.n, c.zh, c.c, c.pick, c.note, c.form].join(" ").toLowerCase();
        if (hay.indexOf(state.q) === -1) return false;
      }
      return true;
    });

    tbody.innerHTML = "";
    if (!list.length) {
      var tr = el("tr");
      var td = el("td", "empty", "没有匹配的公司。清空搜索或换一个筛选条件。");
      td.colSpan = 8;
      tr.appendChild(td); tbody.appendChild(tr);
    } else {
      var frag = document.createDocumentFragment();
      list.forEach(function (c) {
        var d = domMap[c.d] || { name: c.d, color: "#999" };
        var tr = el("tr");

        var td1 = el("td", "c-name");
        td1.appendChild(document.createTextNode(c.n));
        var s = el("small", null, c.zh + " · " + c.c + " · " + c.f);
        td1.appendChild(s);
        tr.appendChild(td1);

        var td2 = el("td", "c-dom");
        var i = el("i");
        i.style.setProperty("--dc", d.color);
        i.style.background = d.color;
        td2.appendChild(i);
        td2.appendChild(document.createTextNode(d.name));
        tr.appendChild(td2);

        tr.appendChild(el("td", "c-model", c.pick));
        var td4 = el("td", "c-note", c.note);
        tr.appendChild(td4);
        tr.appendChild(el("td", "c-st", c.st));
        tr.appendChild(el("td", "c-ev", c.ev));

        var td7 = el("td", "c-url");
        var a = el("a", null, "官网");
        a.href = c.url; a.target = "_blank"; a.rel = "noopener noreferrer";
        td7.appendChild(a);
        tr.appendChild(td7);

        frag.appendChild(tr);
      });
      tbody.appendChild(frag);
    }
    if (countEl) {
      countEl.textContent = "显示 " + list.length + " / " + (window.COMPANIES || []).length + " 家";
    }
  }

  $$(".chip[data-dom]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      state.dom = chip.dataset.dom;
      $$(".chip[data-dom]").forEach(function (c) {
        c.setAttribute("aria-pressed", String(c === chip));
      });
      render();
    });
  });
  $$(".chip[data-region]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      state.region = chip.dataset.region;
      $$(".chip[data-region]").forEach(function (c) {
        c.setAttribute("aria-pressed", String(c === chip));
      });
      render();
    });
  });
  if (searchEl) {
    searchEl.addEventListener("input", function () {
      state.q = searchEl.value.trim().toLowerCase();
      render();
    });
  }
  render();

  /* ---------------- 解剖：步骤 ↔ 热区 ---------------- */
  var steps = $$(".step");
  if (steps.length && "IntersectionObserver" in window) {
    var so = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = e.target.dataset.step;
        steps.forEach(function (s) { s.classList.toggle("is-on", s === e.target); });
        $$(".hotspot").forEach(function (h) {
          h.classList.toggle("is-on", h.dataset.step === id);
        });
        $$(".part-glow").forEach(function (p) {
          p.classList.toggle("is-on", p.dataset.step === id);
        });
      });
    }, { rootMargin: "-28% 0px -34% 0px", threshold: 0 });
    steps.forEach(function (s) { so.observe(s); });
  } else {
    steps.forEach(function (s) { s.classList.add("is-on"); });
  }

  /* ---------------- 任务闭环：三条路径 ---------------- */
  var loopSvg = $("#loopSvg");
  var logEl = $("#loopLog");
  var loopBtns = $$("[data-path]");
  var running = false;
  var timers = [];

  var NODES = {
    dispatch:  { x: 70,  y: 60,  label: "派发" },
    execute:   { x: 200, y: 60,  label: "执行" },
    check:     { x: 330, y: 60,  label: "自检" },
    review:    { x: 460, y: 60,  label: "审查" },
    retry:     { x: 200, y: 175, label: "重试 ×1" },
    human:     { x: 330, y: 175, label: "人工接管" },
    archive:   { x: 460, y: 175, label: "归档" }
  };

  function setNode(id, cls) {
    var n = $('[data-node="' + id + '"]', loopSvg);
    if (!n) return;
    n.classList.remove("on", "fail");
    if (cls) n.classList.add(cls);
  }
  function setEdge(id, cls) {
    var e = $('[data-edge="' + id + '"]', loopSvg);
    if (!e) return;
    e.classList.remove("on", "fail");
    if (cls) e.classList.add(cls);
  }
  function resetLoop() {
    timers.forEach(clearTimeout); timers = [];
    $$(".node-box", loopSvg).forEach(function (b) { b.classList.remove("on", "fail"); });
    $$(".node-t", loopSvg).forEach(function (t) { t.classList.remove("on"); });
    $$(".edge", loopSvg).forEach(function (e) { e.classList.remove("on", "fail"); });
    if (logEl) logEl.innerHTML = "";
  }
  function log(text, kind) {
    if (!logEl) return;
    var t = new Date();
    var hh = String(t.getHours()).padStart(2, "0");
    var mm = String(t.getMinutes()).padStart(2, "0");
    var ss = String(t.getSeconds()).padStart(2, "0");
    var line = document.createElement("span");
    line.className = "ln";
    line.innerHTML = '<span class="t">' + hh + ":" + mm + ":" + ss + "</span>  " +
      (kind ? '<span class="' + kind + '">' + text + "</span>" : text);
    logEl.appendChild(line);
    logEl.scrollTop = logEl.scrollHeight;
  }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  function runPath(kind) {
    if (running || !loopSvg) return;
    running = true;
    loopBtns.forEach(function (b) { b.disabled = true; });
    resetLoop();
    var step = 380;
    var at = 0;
    function schedule(fn) { at += step; later(fn, at); }

    if (kind === "normal") {
      schedule(function () { setNode("dispatch", "on"); log("任务 T-0417 入队  ·  载荷 12 kg  ·  目标位 3 号料架"); });
      schedule(function () { setEdge("e-ab", "on"); setNode("execute", "on"); log("模型选择：本地 Qwen-VL（延迟 210 ms）  ·  开始执行"); });
      schedule(function () { setEdge("e-bc", "on"); setNode("check", "on"); log("自检：抓取力 / 位姿偏差 / 碰撞区  →  3 项通过", "ok"); });
      schedule(function () { setEdge("e-cd", "on"); setNode("review", "on"); log("审查：置信度 0.94 ＞ 阈值 0.85  ·  免人工"); });
      schedule(function () { setEdge("e-de", "on"); setNode("archive", "on"); log("产物已落盘  artifacts/T-0417/  ·  幂等键写入  ·  完成", "ok"); });
      schedule(function () { finish(); });
    }

    if (kind === "timeout") {
      schedule(function () { setNode("dispatch", "on"); log("任务 T-0418 入队  ·  远程模型 claude-sonnet  ·  超时 8 s"); });
      schedule(function () { setEdge("e-ab", "on"); setNode("execute", "on"); log("执行中  ·  首次调用无响应"); });
      schedule(function () {
        setNode("execute", "fail");
        log("超时触发  ·  已产生的中间产物保留在 tmp/T-0418/", "wa");
      });
      schedule(function () { setEdge("e-br", "on"); setNode("retry", "on"); log("重试 1/1  ·  切换本地模型  ·  只重跑未完成分片"); });
      schedule(function () { setEdge("e-rb", "on"); setNode("execute", "on"); log("第二次执行  ·  复用分片 1–3  ·  从分片 4 继续"); });
      schedule(function () { setEdge("e-bc", "on"); setNode("check", "on"); log("自检通过  ·  无重复执行  ·  幂等键一致", "ok"); });
      schedule(function () { setEdge("e-cd", "on"); setNode("review", "on"); setEdge("e-de", "on"); setNode("archive", "on"); log("审查通过  ·  归档  ·  完成（总耗时 +9.4 s）", "ok"); });
      schedule(function () { finish(); });
    }

    if (kind === "reject") {
      schedule(function () { setNode("dispatch", "on"); log("任务 T-0419 入队  ·  首件检验  ·  人工复核已开启"); });
      schedule(function () { setEdge("e-ab", "on"); setNode("execute", "on"); log("执行完成  ·  产物 4 件  ·  进入自检"); });
      schedule(function () { setEdge("e-bc", "on"); setNode("check", "on"); setEdge("e-cd", "on"); setNode("review", "on"); log("审查：第 2 件孔位偏 0.3 mm ＞ 公差 0.2 mm"); });
      schedule(function () { setNode("review", "fail"); setEdge("e-dh", "fail"); setNode("human", "fail"); log("人工退回  ·  原因：孔位超差  ·  已锁定现场", "er"); });
      schedule(function () { setEdge("e-hb", "fail"); setNode("execute", "on"); log("返工：仅重做第 2 件  ·  其余 3 件不重跑", "wa"); });
      schedule(function () { setEdge("e-bc", "on"); setNode("check", "on"); setEdge("e-cd", "on"); setNode("review", "on"); log("复检通过  ·  偏差 0.08 mm", "ok"); });
      schedule(function () { setEdge("e-de", "on"); setNode("archive", "on"); log("归档  ·  保留退回记录与两版产物  ·  完成", "ok"); });
      schedule(function () { finish(); });
    }

    function finish() {
      running = false;
      loopBtns.forEach(function (b) { b.disabled = false; });
    }
  }

  loopBtns.forEach(function (b) {
    b.addEventListener("click", function () { runPath(b.dataset.path); });
  });

  /* ---------------- 实机 / 机理 切换 ---------------- */
  $$(".figure-card").forEach(function (fig) {
    var tabs = $$(".fig-tab", fig);
    function select(pane) {
      tabs.forEach(function (t) {
        t.setAttribute("aria-selected", String(t.dataset.pane === pane));
      });
      $$(".fig-pane", fig).forEach(function (p) {
        p.hidden = p.dataset.pane !== pane;
      });
      $$("[data-cap]", fig).forEach(function (c) {
        c.hidden = c.dataset.cap !== pane;
      });
    }
    tabs.forEach(function (t) {
      t.addEventListener("click", function () { select(t.dataset.pane); });
    });
  });

  /* ---------------- 视频：点击播放 / 移出暂停 ---------------- */
  var vids = $$("[data-video]");
  vids.forEach(function (card) {
    var v = $("video", card);
    if (!v) return;
    card.addEventListener("click", function (e) {
      e.preventDefault();
      if (v.paused) {
        var p = v.play();
        if (p && p.catch) p.catch(function () {});
      } else {
        v.pause();
      }
    });
    v.addEventListener("play", function () { card.classList.add("is-playing"); });
    v.addEventListener("pause", function () { card.classList.remove("is-playing"); });
  });
  if (vids.length && "IntersectionObserver" in window) {
    var vio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = $("video", e.target);
        if (!v) return;
        if (!e.isIntersecting && !v.paused) v.pause();
      });
    }, { threshold: 0.25 });
    vids.forEach(function (c) { vio.observe(c); });
  }

  /* ---------------- 年份 ---------------- */
  var yr = $("#year");
  if (yr) yr.textContent = new Date().getFullYear();
})();

// Ядро: роутер, иконки, синтез звуков-заглушек, карта, иллюстрации-заглушки, окна.
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches
const fmt = s => Math.floor((s || 0) / 60) + ":" + String(Math.floor((s || 0) % 60)).padStart(2, "0")
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296 }
const pick = (r, a) => a[Math.floor(r() * a.length)]

const IC = {
  play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  dice: '<svg class="icon" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1"/><circle cx="15.5" cy="15.5" r="1"/><circle cx="15.5" cy="8.5" r="1"/><circle cx="8.5" cy="15.5" r="1"/></svg>',
  x: '<svg class="icon" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>', plus: '<svg class="icon" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>', minus: '<svg class="icon" viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
  fit: '<svg class="icon" viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>', search: '<svg class="icon" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>',
  prev: '<svg class="icon" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>', next: '<svg class="icon" viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
  menu: '<svg class="icon" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>', vol: '<svg class="icon" viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  pin: '<svg class="icon" viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>', quote: '<svg class="icon" viewBox="0 0 24 24"><path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6"/></svg>',
  grid: '<svg class="icon" viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7"/><rect x="13" y="4" width="7" height="7"/><rect x="4" y="13" width="7" height="7"/><rect x="13" y="13" width="7" height="7"/></svg>', list: '<svg class="icon" viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/></svg>',
  logo: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M2 26 11 10l5 8 4-6 10 14z" fill="#3E6B4A"/><circle cx="23" cy="8" r="4" fill="#B23A2E"/><path d="M2 26h28" stroke="#1F2D25" stroke-width="2"/></svg>',
}

// ---------- разделы ----------
const ROUTES = [
  ["", "Главная"], ["story", "История"], ["audio", "Аудиокарта"], ["geo", "Географические изменения"], ["walks", "Маршруты"], ["tree", "Дерево событий"],
  ["talks", "Интервью"], ["surfaces", "Поверхности"], ["tastes", "Вкусы"], ["near", "Рядом"], ["terrain", "Рельеф"], ["layers", "Слои"], ["archive", "Архив"], ["random", "Случайное"],
]
const PAGES = {}
document.body.insertAdjacentHTML("afterbegin", `<a class="skip" href="#view">К содержанию</a>
<header class="nav"><a class="logo" href="#/">Горный Гигант</a></header>
<main id="view" class="page" tabindex="-1"></main><div id="toast" role="status" aria-live="polite"></div>
<dialog class="sheet" id="sheet" aria-labelledby="sheet-t"><button class="ib x" aria-label="Закрыть">${IC.x}</button><div class="body" id="sheet-b"></div></dialog>`)
let cleanup = []
const onLeave = f => cleanup.push(f)
function route() {
  const k = location.hash.replace(/^#\/?/, "").split("?")[0]
  if (!(k in PAGES)) return location.replace("#/")
  cleanup.forEach(f => { try { f() } catch (e) {} }); cleanup = []
  SND.stopAll()
  document.body.classList.toggle("is-home", k === "")
  if ($("#sheet").open) $("#sheet").close()
  const v = $("#view"); v.innerHTML = ""; v.className = "page page-" + (k || "home"); scrollTo(0, 0)
  PAGES[k](v)
  document.title = k ? (ROUTES.find(r => r[0] === k) || [k, "Обзор"])[1] + " · Горный Гигант" : "Горный Гигант · цифровой архив района"
  if (k) v.focus({ preventScroll: true })
  observeReveal(v)
}
addEventListener("hashchange", route)
function head(label, title, lede, side = "") { return `<div class="phead"><div><h1>${title}</h1></div><div>${side}</div></div>` }
// подсказка «как пользоваться»: всплывает при наведении или фокусе, не занимает место в интерфейсе
function help(text, side = "") { return `<span class="help ${side}"><button class="hq" type="button" aria-label="Как пользоваться" aria-describedby="h${++help.n}">?</button><span class="pop" role="tooltip" id="h${help.n}">${text}</span></span>` }
help.n = 0
function toast(t) { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove("on"), 3200) }
function observeReveal(root) {
  const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target) } }), { rootMargin: "0px 0px -8% 0px" })
  $$(".reveal", root).forEach((e, i) => { e.style.transitionDelay = (i % 6) * 45 + "ms"; io.observe(e) })
}

// ---------- боковая карточка ----------
const sheet = $("#sheet")
$(".x", sheet).onclick = () => sheet.close()
sheet.addEventListener("click", e => { if (e.target === sheet) sheet.close() })
sheet.addEventListener("close", () => SND.stop("sheet"))
function openSheet(html, after) { $("#sheet-b").innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; after && after($("#sheet-b")) }

// ---------- иллюстрации-заглушки (вместо фото) ----------
const PAL = ["#3E6B4A", "#B23A2E", "#3F6F8A", "#B7832B", "#8A5A3B", "#6E7F5B"]
// настоящий файл: путь с расширением (media/x.webp, media/x.jpg)
const isFile = k => typeof k === "string" && /\.(webp|jpe?g|png|mp3|mp4|m4a)(#|$)/i.test(k)
function art(kind, seed = 1, label = "") {
  if (isFile(kind)) return `<img src="${kind}" alt="${esc(label)}" loading="lazy" decoding="async">`
  const r = rng(seed * 7919), c1 = pick(r, PAL), c2 = pick(r, PAL), sky = ["#E6E4D2", "#DCE4DA", "#E9DCC6", "#D9E1E4"][seed % 4]
  let g = ""
  if (kind === "house") { const x = 30 + r() * 40; g = `<rect width="200" height="150" fill="${sky}"/><path d="M0 120h200v30H0z" fill="#CFC4A6"/><rect x="${x}" y="62" width="${70 + r() * 30}" height="58" fill="${c1}" opacity=".85"/><path d="M${x - 8} 64 ${x + 45} 30 ${x + 110} 64z" fill="${c2}"/><rect x="${x + 14}" y="78" width="14" height="16" fill="${sky}"/><rect x="${x + 44}" y="78" width="14" height="16" fill="${sky}"/><circle cx="${160 + r() * 20}" cy="${80 + r() * 20}" r="${22 + r() * 10}" fill="#5D7F55"/><rect x="${166}" y="100" width="4" height="22" fill="#6b4b33"/>` }
  else if (kind === "street") { g = `<rect width="200" height="150" fill="${sky}"/><path d="M0 105 L200 90 V150 H0z" fill="#BDB49B"/><path d="M80 150 L110 92 L118 92 L150 150z" fill="#D8D0B8"/>${[...Array(6)].map((_, i) => `<circle cx="${10 + i * 38}" cy="${70 + (i % 2) * 8}" r="${16 + r() * 8}" fill="${i % 2 ? "#5D7F55" : "#6E8F5F"}"/>`).join("")}<rect x="${120 + r() * 50}" y="58" width="34" height="40" fill="${c1}" opacity=".8"/>` }
  else if (kind === "portrait") { g = `<rect width="200" height="150" fill="${sky}"/><circle cx="100" cy="62" r="26" fill="${c1}" opacity=".85"/><path d="M50 150c4-34 26-50 50-50s46 16 50 50z" fill="${c2}" opacity=".85"/>` }
  else if (kind === "doc") { g = `<rect width="200" height="150" fill="#D8CDB2"/><g transform="rotate(${-4 + r() * 8} 100 75)"><rect x="46" y="14" width="108" height="124" fill="#FBF8EF"/>${[...Array(9)].map((_, i) => `<rect x="58" y="${30 + i * 11}" width="${50 + r() * 34}" height="4" fill="#BDB39A"/>`).join("")}<rect x="104" y="96" width="38" height="30" fill="${c1}" opacity=".5"/></g>` }
  else if (kind === "sound") { g = `<rect width="200" height="150" fill="${sky}"/>${[...Array(40)].map((_, i) => { const h = 8 + Math.abs(Math.sin(i * .6 + seed)) * 60 * (.4 + r() * .6); return `<rect x="${8 + i * 4.6}" y="${75 - h / 2}" width="3" height="${h}" rx="1.5" fill="${c1}"/>` }).join("")}` }
  else if (kind === "garden") { g = `<rect width="200" height="150" fill="${sky}"/><path d="M0 110h200v40H0z" fill="#9DB07E"/>${[...Array(5)].map((_, i) => `<rect x="${18 + i * 40}" y="82" width="4" height="30" fill="#6b4b33"/><circle cx="${20 + i * 40}" cy="${70 + r() * 8}" r="${20 + r() * 6}" fill="#5D7F55"/><circle cx="${14 + i * 40 + r() * 12}" cy="${66 + r() * 12}" r="4" fill="#B23A2E"/>`).join("")}` }
  else { g = `<rect width="200" height="150" fill="${sky}"/><path d="M0 100 60 50 100 90 140 60 200 100V150H0z" fill="${c1}" opacity=".7"/><circle cx="160" cy="36" r="14" fill="${c2}" opacity=".8"/>` }
  return `<svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(label || "Заглушка изображения")}">${g}</svg>`
}

// ---------- звуки-заглушки: синтез в браузере ----------
const SND = (() => {
  let ctx = null, master, an
  const live = new Map()
  const init = () => { if (ctx) return; ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = .7; an = ctx.createAnalyser(); an.fftSize = 512; master.connect(an); an.connect(ctx.destination) }
  const noise = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = (l + .02 * w) / 1.02; d[i] = w * .5 + l * 3 } const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; return s }
  const KINDS = {
    birds(out, stop) { const tick = () => { if (stop.v) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime, f = 2600 + Math.random() * 2600; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (1.2 + Math.random() * .6), t + .08); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .12); o.connect(g); g.connect(out); o.start(t); o.stop(t + .15); setTimeout(tick, 80 + Math.random() * (Math.random() < .2 ? 900 : 160)) }; tick() },
    traffic(out, stop) { const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "lowpass"; f.frequency.value = 380; g.gain.value = .5; n.connect(f); f.connect(g); g.connect(out); n.start(); const swell = () => { if (stop.v) return n.stop(); const t = ctx.currentTime; g.gain.linearRampToValueAtTime(.25 + Math.random() * .7, t + 1.5 + Math.random() * 2); setTimeout(swell, 1800 + Math.random() * 1500) }; swell() },
    steps(out, stop) { let k = 0; const tick = () => { if (stop.v) return; const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; f.type = "bandpass"; f.frequency.value = 900 + (k++ % 2) * 300; g.gain.setValueAtTime(.7, t); g.gain.exponentialRampToValueAtTime(.001, t + .09); n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + .1); setTimeout(tick, 480 + Math.random() * 60) }; tick() },
    wind(out, stop) { const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); f.type = "bandpass"; f.frequency.value = 500; f.Q.value = .7; l.frequency.value = .18; lg.gain.value = 300; l.connect(lg); lg.connect(f.frequency); g.gain.value = .55; n.connect(f); f.connect(g); g.connect(out); n.start(); l.start(); const w = () => { if (stop.v) { n.stop(); l.stop() } else setTimeout(w, 300) }; w() },
    voices(out, stop) { const tick = () => { if (stop.v) return; const o = ctx.createOscillator(), f1 = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime, d = .08 + Math.random() * .16; o.type = "sawtooth"; o.frequency.setValueAtTime(110 + Math.random() * 90, t); f1.type = "bandpass"; f1.frequency.value = 500 + Math.random() * 900; f1.Q.value = 6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .02); g.gain.linearRampToValueAtTime(0, t + d); o.connect(f1); f1.connect(g); g.connect(out); o.start(t); o.stop(t + d + .02); setTimeout(tick, (d * 1000) + (Math.random() < .15 ? 500 : 30)) }; tick() },
    dog(out, stop) { const tick = () => { if (stop.v) return; for (let i = 0; i < 2; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .22; o.type = "square"; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(260, t + .12); g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .14); o.connect(g); g.connect(out); o.start(t); o.stop(t + .15) } setTimeout(tick, 1400 + Math.random() * 1800) }; tick() },
    work(out, stop) { const tick = () => { if (stop.v) return; const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; f.type = "highpass"; f.frequency.value = 2500; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .15); g.gain.linearRampToValueAtTime(0, t + .35); n.connect(f); f.connect(g); g.connect(out); n.start(t); n.stop(t + .4); setTimeout(tick, 650 + Math.random() * 200) }; tick() },
    bells(out, stop) { const tick = () => { if (stop.v) return; const t = ctx.currentTime; [1, 2.4, 3.9].forEach((m, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 520 * m; g.gain.setValueAtTime(.12 / (i + 1), t); g.gain.exponentialRampToValueAtTime(.001, t + 1.6); o.connect(g); g.connect(out); o.start(t); o.stop(t + 1.7) }); setTimeout(tick, 1900) }; tick() },
  }
  return {
    get ctx() { return ctx }, get analyser() { init(); return an },
    play(id, kind, vol = 1, from) { init(); ctx.resume(); this.stop(id); const g = ctx.createGain(), stop = { v: false }; g.gain.value = 0; g.gain.linearRampToValueAtTime(vol, ctx.currentTime + .4); g.connect(master)
      if (isFile(kind)) { // настоящая запись: kind = "media/файл.mp3#t=начало,конец"
        const [src, fr] = kind.split("#t="), [a0, a1] = (fr || "").split(",").map(Number), a = new Audio(); a.preload = "auto"; a.src = src
        const s0 = a0 || 0, s1 = a1 || Infinity; a.currentTime = from ?? s0
        try { ctx.createMediaElementSource(a).connect(g) } catch (e) { a.volume = vol }
        const rec = { g, stop, kind, a, s0, s1, from: from ?? s0 }; live.set(id, rec)
        a.ontimeupdate = () => { if (a.currentTime >= s1) { a.pause(); this.stop(id) } }; a.onended = () => this.stop(id)
        a.addEventListener("loadedmetadata", () => { a.currentTime = rec.from }, { once: true })
        a.play().catch(() => this.stop(id)); return rec }
      (KINDS[kind] || KINDS.wind)(g, stop); live.set(id, { g, stop, kind }) },
    audio(id) { return live.get(id)?.a },
    vol(id, v) { const s = live.get(id); if (s) s.g.gain.linearRampToValueAtTime(v, ctx.currentTime + .1) },
    stop(id) { const s = live.get(id); if (!s) return; live.delete(id); s.g.gain.linearRampToValueAtTime(0, ctx.currentTime + .25); setTimeout(() => { s.stop.v = true; if (s.a) { s.a.pause(); s.a.removeAttribute("src"); s.a.load() } s.g.disconnect() }, 300); s.onstop && s.onstop() },
    stopAll() { [...live.keys()].forEach(k => this.stop(k)) }, playing(id) { return live.has(id) }, get count() { return live.size },
  }
})()
// осциллограф: рисует то, что сейчас звучит
function viz(cv, color = "#1F2D25") {
  let raf = 0; const c = cv.getContext("2d"), buf = new Uint8Array(256)
  const draw = () => { const w = cv.clientWidth, h = cv.clientHeight, d = devicePixelRatio || 1; if (cv.width !== w * d) { cv.width = w * d; cv.height = h * d } c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h)
    const on = SND.ctx && SND.count; if (on) SND.analyser.getByteFrequencyData(buf); const n = 48, bw = w / n
    for (let i = 0; i < n; i++) { const v = on ? buf[Math.floor(i * 3.2) + 2] / 255 : .05 + .03 * Math.sin(i * .7 + performance.now() / 700); const bh = Math.max(2, v * h * .95); c.fillStyle = color; c.globalAlpha = .35 + v * .65; c.fillRect(i * bw + 1, (h - bh) / 2, bw - 3, bh) }
    raf = requestAnimationFrame(draw) }
  draw(); return () => cancelAnimationFrame(raf)
}

// ---------- карта района ----------
const NS = "http://www.w3.org/2000/svg"
const el = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.append(e); return e }
const pathOf = a => { let s = ""; for (let i = 0; i < a.length; i += 2) s += (i ? "L" : "M") + a[i] + " " + a[i + 1]; return s }
const lineOf = pts => "M" + pts.map(p => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L")
const STREETS = [0, 1, 2].map(c => GEO.roads.filter(r => r[0] === c).map(r => pathOf(r[1])).join(""))
const STREAMS = GEO.streams.map(pathOf).join("")
let HOUSES = ""; for (let i = 0; i < GEO.b.length; i += 4) HOUSES += `M${GEO.b[i]} ${GEO.b[i + 1]}h${GEO.b[i + 2]}v${GEO.b[i + 3]}h${-GEO.b[i + 2]}z`

function makeMap(box, o = {}) {
  box.classList.add("mapbox")
  box.insertAdjacentHTML("beforeend", `<svg class="map" role="group" aria-label="${esc(o.label || "Карта района")}"></svg><div class="mapctl"><button aria-label="Приблизить">${IC.plus}</button><button aria-label="Отдалить">${IC.minus}</button><button aria-label="Показать весь район">${IC.fit}</button></div><div class="tip"></div><p class="attr">© OpenStreetMap</p>`)
  const svg = $("svg", box), tip = $(".tip", box)
  const base = el("g", {}, svg)
  el("rect", { x: -500, y: -500, width: 2000, height: 2020, fill: o.bg || "#E9E2CE" }, base)
  el("path", { d: STREAMS, fill: "none", stroke: "#A8C3C7", "stroke-width": 3.5 }, base)
  if (o.houses !== false) el("path", { d: HOUSES, fill: o.houseFill || "#D9CFB5" }, base)
  if (o.streets !== false) [[2, 1.8, "#D3C7A6"], [1, 3.2, "#C6B68E"], [0, 6.5, "#B49E74"]].forEach(([c, w, col]) => el("path", { d: STREETS[c], fill: "none", stroke: col, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" }, base))
  const under = el("g", {}, svg), top = el("g", {}, svg)
  let vb = (o.view || [0, 0, 1000, 1018]).slice(), raf = 0, moved = false
  const apply = () => { if (!box.clientWidth || !box.clientHeight) return; const r = box.clientWidth / box.clientHeight, W = Math.max(vb[2], vb[3] * r), H = W / r; svg.setAttribute("viewBox", [vb[0] + (vb[2] - W) / 2, vb[1] + (vb[3] - H) / 2, W, H].join(" ")) }
  const api = {
    svg, under, top, box,
    get vb() { return vb }, get moved() { return moved },
    fly(to, ms = 900) { cancelAnimationFrame(raf); const from = vb.slice(), t0 = performance.now(); if (calm()) ms = 1; const st = n => { let k = clamp((n - t0) / ms, 0, 1); k = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; vb = from.map((v, i) => lerp(v, to[i], k)); apply(); if (k < 1) raf = requestAnimationFrame(st) }; raf = requestAnimationFrame(st) },
    fit(pts, pad = 80, ms) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x = Math.min(...xs) - pad, y = Math.min(...ys) - pad; api.fly([x, y, Math.max(...xs) - x + pad, Math.max(...ys) - y + pad], ms) },
    center(p, w, ms) { w = w || vb[2]; api.fly([p[0] - w / 2, p[1] - w * vb[3] / vb[2] / 2, w, w * vb[3] / vb[2]], ms) },
    zoom(k, cx, cy) { const r = svg.getBoundingClientRect(), V = svg.viewBox.baseVal; cx ??= r.width / 2; cy ??= r.height / 2; const mx = V.x + cx / r.width * V.width, my = V.y + cy / r.height * V.height, w = clamp(vb[2] / k, 110, 1700), h = vb[3] * w / vb[2]; vb = [mx - (mx - vb[0]) * w / vb[2], my - (my - vb[1]) * h / vb[3], w, h]; apply() },
    toScreen(p) { const r = svg.getBoundingClientRect(), b = box.getBoundingClientRect(), V = svg.viewBox.baseVal; return [(p[0] - V.x) / V.width * r.width + r.left - b.left, (p[1] - V.y) / V.height * r.height + r.top - b.top] },
    tip(p, text) { if (!text) return tip.classList.remove("on"); const [x, y] = api.toScreen(p); tip.textContent = text; tip.style.left = x + "px"; tip.style.top = y + "px"; tip.classList.add("on") },
    pin(at, a = {}) {
      const g = el("g", { class: "pin", transform: `translate(${at[0]} ${at[1]})`, tabindex: a.click ? 0 : -1, role: a.click ? "button" : "img", "aria-label": a.label || "" }, a.layer || top)
      const s = a.size || 10
      if (a.shape === "sq") el("rect", { x: -s, y: -s, width: 2 * s, height: 2 * s, rx: 3, fill: a.color || "#3E6B4A", stroke: "#fff", "stroke-width": 2.5, class: "ring" }, g)
      else if (a.shape === "tri") el("path", { d: `M0 ${-s * 1.2}L${s * 1.1} ${s * .8}H${-s * 1.1}z`, fill: a.color, stroke: "#fff", "stroke-width": 2.5, class: "ring", "stroke-linejoin": "round" }, g)
      else if (a.shape === "dia") el("path", { d: `M0 ${-s * 1.2}L${s * 1.2} 0L0 ${s * 1.2}L${-s * 1.2} 0z`, fill: a.color, stroke: "#fff", "stroke-width": 2.5, class: "ring" }, g)
      else el("circle", { r: s, fill: a.color || "#3E6B4A", stroke: "#fff", "stroke-width": 2.5, class: "ring" }, g)
      if (a.text) { const t = el("text", { y: s + 16, "text-anchor": "middle", "font-size": a.fs || 14, fill: "#1F2D25", stroke: "#F3EEDF", "stroke-width": 4, "paint-order": "stroke", "font-family": "Golos Text, sans-serif", "pointer-events": "none" }, g); t.textContent = a.text }
      if (a.click) { g.onclick = e => { if (!moved) a.click(e) }; g.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); a.click(e) } } }
      if (a.hover) { g.onpointerenter = () => api.tip(at, a.hover); g.onpointerleave = () => api.tip(); g.onfocus = () => api.tip(at, a.hover); g.onblur = () => api.tip() }
      return g
    },
  }
  const P = new Map(); let pd = 0
  svg.addEventListener("pointerdown", e => { P.set(e.pointerId, [e.clientX, e.clientY]); moved = false; pd = 0 })
  svg.addEventListener("pointermove", e => {
    if (!P.has(e.pointerId)) return
    const [x0, y0] = P.get(e.pointerId), r = svg.getBoundingClientRect(), V = svg.viewBox.baseVal
    if (P.size === 2) { P.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) api.zoom(d / pd, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); pd = d; moved = true; return }
    const dx = e.clientX - x0, dy = e.clientY - y0; if (!moved && Math.hypot(dx, dy) < 5) return
    if (!moved) svg.setPointerCapture(e.pointerId); moved = true; svg.classList.add("drag"); cancelAnimationFrame(raf); api.tip()
    vb[0] -= dx * V.width / r.width; vb[1] -= dy * V.height / r.height; apply(); P.set(e.pointerId, [e.clientX, e.clientY]); o.onMove && o.onMove()
  })
  const up = e => { P.delete(e.pointerId); pd = 0; svg.classList.remove("drag"); setTimeout(() => moved = false) }
  svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up)
  svg.addEventListener("wheel", e => { e.preventDefault(); const r = svg.getBoundingClientRect(); api.zoom(Math.exp(-e.deltaY * .0016), e.clientX - r.left, e.clientY - r.top) }, { passive: false })
  const zb = $$(".mapctl button", box); zb[0].onclick = () => api.zoom(1.4); zb[1].onclick = () => api.zoom(1 / 1.4); zb[2].onclick = () => api.fly(o.view || [0, 0, 1000, 1018])
  new ResizeObserver(apply).observe(box); apply()
  return api
}
// точки и пути
const PJ = (lon, lat) => [(lon - 76.9323) / 0.0414 * 1000, (43.2302 - lat) / 0.0309 * 1018]
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
function along(path, f) { const L = []; let T = 0; for (let i = 1; i < path.length; i++) { const d = dist(path[i - 1], path[i]); L.push(d); T += d } let d = clamp(f, 0, 1) * T; for (let i = 0; i < L.length; i++) { if (d <= L[i]) { const k = L[i] ? d / L[i] : 0; return [lerp(path[i][0], path[i + 1][0], k), lerp(path[i][1], path[i + 1][1], k)] } d -= L[i] } return path[path.length - 1] }
const lenOf = p => p.reduce((s, q, i) => i ? s + dist(p[i - 1], q) : 0, 0)
const KM = 3.36 / 1000 // 1 единица карты ≈ 3,36 м
function upto(path, f, n = 240) { const a = []; for (let i = 0; i <= n; i++) a.push(along(path, f * i / n)); return a }

// граф улиц: маршруты идут по настоящим улицам
const GRAPH = (() => {
  const key = (x, y) => Math.round(x / 4) + ":" + Math.round(y / 4), N = new Map(), xy = new Map()
  for (const [, a] of GEO.roads) for (let i = 0; i < a.length - 2; i += 2) {
    const k1 = key(a[i], a[i + 1]), k2 = key(a[i + 2], a[i + 3]); if (k1 === k2) continue
    xy.set(k1, [a[i], a[i + 1]]); xy.set(k2, [a[i + 2], a[i + 3]])
    const d = Math.hypot(a[i] - a[i + 2], a[i + 1] - a[i + 3]);
    (N.get(k1) || N.set(k1, []).get(k1)).push([k2, d]); (N.get(k2) || N.set(k2, []).get(k2)).push([k1, d])
  }
  const nearest = p => { let b = null, bd = 1e9; for (const [k, q] of xy) { const d = dist(p, q); if (d < bd) { bd = d; b = k } } return b }
  function path(a, b) {
    const s = nearest(a), t = nearest(b), D = new Map([[s, 0]]), prev = new Map(), open = [[0, s]], done = new Set()
    while (open.length) { open.sort((x, y) => x[0] - y[0]); const [d, u] = open.shift(); if (done.has(u)) continue; done.add(u); if (u === t) break
      for (const [v, w] of N.get(u) || []) { const nd = d + w; if (nd < (D.get(v) ?? 1e9)) { D.set(v, nd); prev.set(v, u); open.push([nd, v]) } } }
    const out = []; let u = t; while (u) { out.unshift(xy.get(u)); u = prev.get(u) } return out.length > 1 ? out : [a, b]
  }
  return { route(pts) { let all = []; for (let i = 1; i < pts.length; i++) { const p = path(pts[i - 1], pts[i]); all = all.concat(i > 1 ? p.slice(1) : p) } return all } }
})()

// маленький плеер-заглушка (без файла): время идёт, звучит синтез
function fakeTrack(id, kind, dur, onTick) {
  if (isFile(kind)) return fileTrack(id, kind, dur, onTick)
  let t = 0, on = false, last = 0, raf = 0
  const loop = n => { if (on) { t = Math.min(dur, t + (n - last) / 1000); if (t >= dur) { api.pause(); t = dur } } last = n; onTick && onTick(t, on); raf = requestAnimationFrame(loop) }
  const api = { get t() { return t }, get on() { return on }, dur,
    play() { if (t >= dur) t = 0; on = true; SND.play(id, kind, .8) }, pause() { on = false; SND.stop(id) }, toggle() { on ? api.pause() : api.play() }, seek(x) { t = clamp(x, 0, dur) }, kill() { cancelAnimationFrame(raf); SND.stop(id) } }
  raf = requestAnimationFrame(loop); return api
}

// плеер настоящей записи: тот же интерфейс, что у заглушки
function fileTrack(id, src, dur, onTick) {
  let t = 0, raf = 0, rec = null, dead = false
  const [, fr] = src.split("#t="), s0 = +(fr || "0").split(",")[0] || 0
  const on = () => !!rec && SND.playing(id) && SND.audio(id) === rec.a
  const loop = () => { if (dead) return; if (on()) { t = rec.a.currentTime - s0; if (isFinite(rec.a.duration) && !api.fixed) api.dur = Math.max(1, Math.min(dur || 1e9, rec.a.duration - s0)) } onTick && onTick(clamp(t, 0, api.dur), on()); if (!dead) raf = requestAnimationFrame(loop) }
  const api = { get t() { return t }, get on() { return on() }, dur,
    play() { if (t >= api.dur - .2) t = 0; rec = SND.play(id, src, 1, s0 + t) }, pause() { SND.stop(id) }, toggle() { on() ? api.pause() : api.play() },
    seek(x) { t = clamp(x, 0, api.dur); if (on()) { rec.from = s0 + t; rec.a.currentTime = s0 + t } }, kill() { dead = true; cancelAnimationFrame(raf); SND.stop(id) } }
  raf = requestAnimationFrame(loop); return api
}


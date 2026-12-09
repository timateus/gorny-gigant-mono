// «Слои»: все данные архива слоями на одной карте района.
// Плоский вид: слои лежат друг на друге. Разнесённый (explode): те же слои плавно разъезжаются
// вверх в изометрии, под каждым лежит бледная тень-проекция. Канвас 2D, без библиотек.
PAGES.layers = v => {
  const Q = new URLSearchParams(location.hash.split("?")[1] || "")
  v.innerHTML = `<div class="lay"><h1 class="sr">Слои</h1>
    <canvas class="lay-cv" tabindex="0" role="group" aria-label="Слои карты района. Стрелки влево и вправо: объекты, вверх и вниз: слои, Enter: открыть, E: разнести или собрать"></canvas>
    <ul class="lay-list" id="lay-list"></ul>
    <div class="lay-card" id="lay-card" hidden></div>
    <div class="lay-bar"><div class="lay-modes" role="group" aria-label="Вид"><button data-m="0" aria-pressed="true">плоско</button><button data-m="1" aria-pressed="false">разнесено</button></div><div class="lay-eras" id="lay-eras" role="group" aria-label="Период"></div></div>
    <div class="sr" id="lay-live" aria-live="polite"></div></div>`
  const box = $(".lay", v), cv = $(".lay-cv", v), c = cv.getContext("2d"), list = $("#lay-list", v), card = $("#lay-card", v), live = $("#lay-live", v)
  const BAR = 58, MAPW = 1000, MAPH = 1018, CU = 500, CV = 590, EXT = 1200 // область: карта плюс полоса снизу для объектов без места

  // ---------- данные ----------
  const DEF = [["base", "основа"], ["eras", "эпохи"], ["routes", "маршруты"], ["sounds", "звуки"], ["photos", "фото и видео"], ["stories", "рассказы"], ["voices", "голоса"], ["tastes", "вкусы"], ["surf", "поверхности"]]
  const LY = DEF.map(([id, name], i) => ({ id, name, i, items: [] }))
  const BY = Object.fromEntries(LY.map(l => [l.id, l]))
  const add = (l, o) => { o.l = l; l.items.push(o); return o }
  const ring = (n, i, r) => { const a = i / n * Math.PI * 2 - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r] }
  const arch = it => "#/archive?item=" + it.id

  PLACES.filter(p => p.id !== "all").forEach(p => add(BY.base, { at: p.at, title: p.name, meta: p.kind, href: "#/archive?place=" + p.id, g: "place" }))
  GROUPS.forEach(g => g.stops.filter(s => s.ll).forEach(s => add(BY.routes, { at: s.at, title: s.title, meta: g.name, href: "#/walks", thumb: isFile(s.kind) ? s.kind : null, g: "stop", gi: g.id - 1 })))
  SOUNDS.forEach(s => add(BY.sounds, { at: s.at, title: s.title, meta: CATS[s.cat].t + (s.rough ? ", место условное" : ""), href: s.archId != null ? "#/archive?item=" + s.archId : "#/audio", g: "sound", pale: !!s.rough }))
  const covered = new Set(SOUNDS.map(s => s.archId).filter(x => x != null))
  const grp = {}
  ARCH.forEach(it => {
    if (covered.has(it.id)) return
    const media = it.type === "photo" || it.type === "video"
    if (media) add(BY.photos, { at: it.shot ? PJ(...it.shot) : null, title: it.title, meta: TYPES[it.type] + " · " + it.era, href: arch(it), thumb: it.thumb, g: it.type === "video" ? "video" : "photo" })
    else { const pid = it.about[0], o = add(BY.stories, { at: null, title: it.title, meta: TYPES[it.type] + " · " + it.era, href: arch(it), g: "story", pid }); if (pid !== "all") (grp[pid] ||= []).push(o); else o.unk = "район целиком" }
  })
  Object.entries(grp).forEach(([pid, a]) => a.forEach((o, i) => { const p = placeById(pid).at, r = 16 + 7 * Math.sqrt(i), ang = i * 2.39996; o.at = [p[0] + Math.cos(ang) * r, p[1] + Math.sin(ang) * r] }))
  const vg = {}
  PEOPLE.forEach(p => p.parts.forEach((q, k) => {
    const pl = q[3] && q[3] !== "all" ? placeById(q[3]) : null
    const o = add(BY.voices, { at: null, title: q[1], meta: p.name, href: "#/talks?p=" + p.id + "&t=" + q[0], thumb: p.face, g: "voice", pid: pl && pl.id })
    if (pl) (vg[pl.id] ||= []).push(o); else o.unk = q[3] === "all" ? "район целиком" : null
  }))
  Object.entries(vg).forEach(([pid, a]) => a.forEach((o, i) => { const p = placeById(pid).at, r = a.length > 1 ? 22 : 0, d = ring(a.length, i, r); o.at = [p[0] + d[0], p[1] + d[1]] }))
  DISHES.forEach(d => add(BY.tastes, { at: d.at, title: d.name, meta: d.who, href: "#/tastes", thumb: isFile(d.kind) ? d.kind : null, g: "taste" }))
  MATERIALS.forEach(m => add(BY.surf, { at: PJ(...m[5]), title: m[1], meta: m[2], href: "#/surfaces", thumb: M(m[3] + "_s.webp"), g: "surf" }))
  // без места: по нижнему краю, бледнее; у каждого слоя свой ряд, чтобы в плоском виде не слипались
  LY.forEach(l => {
    const u = l.items.filter(o => !o.at); if (!u.length) return
    const step = Math.min(26, 900 / u.length), per = Math.floor(900 / step)
    u.forEach((o, k) => { o.unk = o.unk || "место неизвестно"; o.pale = true; o.at = [50 + (k % per) * step, MAPH + 36 + l.i * 16 + Math.floor(k / per) * 8] })
  })
  LY.forEach(l => { l.n = l.items.length })

  // ---------- геометрия ----------
  const P_ST = [0, 1, 2].map(i => new Path2D(STREETS[i])), P_WATER = new Path2D(STREAMS)
  const NB = 24, HB = Array.from({ length: NB }, () => new Path2D())
  for (let i = 0, k = 0; i < GEO.b.length; i += 4, k++) HB[Math.min(NB - 1, Math.floor(BIRTH[k] * NB))].rect(GEO.b[i], GEO.b[i + 1], GEO.b[i + 2], GEO.b[i + 3])
  const P_HOUSES = new Path2D(HOUSES)
  const NR = 10, RB = Array.from({ length: NR }, () => [new Path2D(), new Path2D(), new Path2D()])
  { const r = rng(31); GEO.roads.forEach(rd => { const k = Math.min(NR - 1, Math.floor((rd[0] === 0 ? r() * .6 : r()) * NR)); RB[k][rd[0]].addPath(new Path2D(pathOf(rd[1]))) }) }
  // сады: пятна точек там, где мало домов
  const GARD = []; { const r = rng(77), cell = new Map(); for (let i = 0; i < GEO.b.length; i += 4) { const k = Math.floor(GEO.b[i] / 40) + "," + Math.floor(GEO.b[i + 1] / 40); cell.set(k, (cell.get(k) || 0) + 1) }
    for (let n = 0; n < 5000 && GARD.length < 1400; n++) { const x = r() * MAPW, y = r() * MAPH; if ((cell.get(Math.floor(x / 40) + "," + Math.floor(y / 40)) || 0) < 3 && r() < .85) GARD.push(x, y) } }
  const hatch = (() => { const k = document.createElement("canvas"); k.width = k.height = 14; const g = k.getContext("2d"); g.strokeStyle = "#000"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 14); g.lineTo(14, 0); g.moveTo(-2, 2); g.lineTo(2, -2); g.moveTo(12, 16); g.lineTo(16, 12); g.stroke(); return c.createPattern(k, "repeat") })()
  const DASH = [[], [11, 5], [2, 5], [14, 4, 2, 4]]
  const RPATH = GROUPS.map(g => new Path2D(lineOf(g.path)))

  const IMG = new Map()
  const img = src => { let i = IMG.get(src); if (!i) { i = new Image(); i.onload = () => need(); i.src = src; IMG.set(src, i) } return i }

  // ---------- состояние и анимация ----------
  let eraI = ERAS.length - 1
  const st = { t: 0, vk: 1, vx: 0, vy: 0, bF: ERAS[eraI].built, gF: ERAS[eraI].gardens, rF: ERAS[eraI].roads, f: 0 }
  let tTarget = 0, tp = 0, sel = -1, hover = null, pinned = null, kidx = -1
  const vis = LY.map(() => 1), visT = LY.map(() => 1), dim = LY.map(() => 1), dimT = LY.map(() => 1)
  let raf = 0, last = 0, W = 0, H = 0, D = 1, mats = [], hits = []
  const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
  const DUR = .95
  function setMode(m, instant) { tTarget = m; $$(".lay-modes button", box).forEach(b => b.setAttribute("aria-pressed", +b.dataset.m === m)); if (instant || calm()) { tp = m; st.t = m } box.classList.toggle("x", !!m); need() }
  function need() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
  function step(dt) {
    let busy = false
    const sn = calm()
    if (tp !== tTarget) { tp = sn ? tTarget : tTarget > tp ? Math.min(tTarget, tp + dt / DUR) : Math.max(tTarget, tp - dt / DUR); busy = busy || tp !== tTarget }
    st.t = ease(tp)
    const kk = sn ? 1 : 1 - Math.exp(-dt / .16)
    const tw = (o, key, g) => { const d = g - o[key]; if (Math.abs(d) < .0015) { o[key] = g } else { o[key] += d * kk; busy = true } }
    LY.forEach((_, i) => { const a = { v: vis[i] }, b = { v: dim[i] }; tw(a, "v", visT[i]); tw(b, "v", dimT[i]); vis[i] = a.v; dim[i] = b.v })
    tw(st, "bF", ERAS[eraI].built); tw(st, "gF", ERAS[eraI].gardens); tw(st, "rF", ERAS[eraI].roads)
    tw(st, "f", sel >= 0 ? 1 : 0)
    return busy
  }
  function frame(now) {
    raf = 0
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now
    const busy = step(dt)
    draw()
    if (busy) raf = requestAnimationFrame(frame)
  }

  // ---------- проекция ----------
  function layout() {
    const t = st.t, nv = Math.max(1, vis.reduce((a, b) => a + b, 0))
    const s0 = Math.min(W * .92 / MAPW, (H - BAR) * .92 / EXT)
    const avail = (H - BAR) * .84, K = (MAPW + EXT) * .7071 * .5
    const s1 = Math.min(W * .84 / ((MAPW + EXT) * .7071), (H - BAR) * .5 / K, avail / (K * (1 + (nv - 1) * .22 + .8 * st.f)))
    const Hp1 = K * s1
    const lift = sel >= 0 ? .8 * Hp1 : 0
    const gap = clamp((avail - Hp1 - lift * st.f) / Math.max(nv - 1, 1), .22 * Hp1, .9 * Hp1)
    const s = lerp(s0, s1, t), a = t * Math.PI / 4, k = lerp(1, .5, t)
    const rise = t * ((nv - 1) * gap + lift * st.f)
    const ybot = (H - BAR) / 2 + 6 + rise / 2
    const ca = Math.cos(a), sa = Math.sin(a)
    let rank = 0
    mats = LY.map((l, i) => {
      const z = t * (rank * gap + (sel >= 0 && i > sel ? lift * st.f : 0)); rank += vis[i]
      const a11 = s * ca, a21 = s * sa * k, a12 = -s * sa, a22 = s * ca * k
      const tx0 = W / 2 - CU * a11 - CV * a12, ty0 = ybot - z - CU * a21 - CV * a22
      const vk = st.vk
      return { a: a11 * vk, b: a21 * vk, c: a12 * vk, d: a22 * vk, e: (tx0 - W / 2) * vk + W / 2 + st.vx, f: (ty0 - H / 2) * vk + H / 2 + st.vy, z, S: s * vk, gap }
    })
  }
  const pr = (m, x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]
  const unpr = (m, X, Y) => { const det = m.a * m.d - m.b * m.c; X -= m.e; Y -= m.f; return [(m.d * X - m.c * Y) / det, (-m.b * X + m.a * Y) / det] }

  // ---------- рисование ----------
  const glyph = (g, x, y, r, S, pale) => {
    c.lineWidth = 1.4 / S; c.lineCap = "round"; c.lineJoin = "round"; c.setLineDash([])
    c.beginPath()
    if (g === "sound") { c.arc(x, y, r * .4, 0, 7); c.fill(); c.beginPath(); if (pale) c.setLineDash([3 / S, 3 / S]); c.arc(x, y, r, 0, 7); c.moveTo(x + r * 1.7, y); c.arc(x, y, r * 1.7, 0, 7); c.stroke() }
    else if (g === "photo") { c.rect(x - r * .8, y - r * .8, r * 1.6, r * 1.6); c.fill() }
    else if (g === "video") { c.moveTo(x - r * .8, y - r); c.lineTo(x + r, y); c.lineTo(x - r * .8, y + r); c.closePath(); c.fill() }
    else if (g === "story") { for (const d of [-.7, 0, .7]) { c.moveTo(x - r, y + d * r); c.lineTo(x + r, y + d * r) } c.stroke() }
    else if (g === "voice") { c.arc(x, y, r, .72 * Math.PI, 1.28 * Math.PI); c.moveTo(x + r * Math.cos(-.28 * Math.PI), y + r * Math.sin(-.28 * Math.PI)); c.arc(x, y, r, -.28 * Math.PI, .28 * Math.PI); c.stroke(); c.beginPath(); c.arc(x, y, r * .28, 0, 7); c.fill() }
    else if (g === "taste") { c.arc(x, y, r, 0, 7); c.moveTo(x - r * .55, y); c.lineTo(x + r * .55, y); c.moveTo(x, y - r * .55); c.lineTo(x, y + r * .55); c.stroke() }
    else if (g === "surf") { c.rect(x - r * .9, y - r * .9, r * 1.8, r * 1.8); c.moveTo(x - r * .9, y); c.lineTo(x, y - r * .9); c.moveTo(x - r * .9, y + r * .9); c.lineTo(x + r * .9, y - r * .9); c.moveTo(x, y + r * .9); c.lineTo(x + r * .9, y); c.stroke() }
    else if (g === "place") { c.arc(x, y, r * .9, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, r * .25, 0, 7); c.fill() }
    else { c.arc(x, y, r * .6, 0, 7); c.fill() } // остановка маршрута
  }
  const setM = m => c.setTransform(m.a * D, m.b * D, m.c * D, m.d * D, m.e * D, m.f * D)
  function content(l, m, A, geom) {
    const S = m.S, px = n => n / S, id = l.id
    c.globalAlpha = A; c.fillStyle = "#000"; c.strokeStyle = "#000"
    if (geom && id === "base") {
      c.fillStyle = "#dedede"; c.fill(P_HOUSES)
      c.lineCap = "round"; c.lineJoin = "round"
      ;[[2, 1.1, "#c8c8c8"], [1, 1.9, "#b4b4b4"], [0, 3.4, "#9c9c9c"]].forEach(([k, w, col]) => { c.strokeStyle = col; c.lineWidth = px(w); c.stroke(P_ST[k]) })
      c.strokeStyle = "#8a8a8a"; c.lineWidth = px(2.4); c.setLineDash([px(9), px(4)]); c.stroke(P_WATER); c.setLineDash([])
    } else if (geom && id === "eras") {
      c.fillStyle = hatch; const lim = st.bF * NB + 1
      for (let i = 0; i < NB; i++) if (i < lim) c.fill(HB[i])
      c.fillStyle = "#000"; const n = Math.round(GARD.length / 2 * st.gF), r = px(1.4)
      c.globalAlpha = A * .75; c.beginPath(); for (let i = 0; i < n; i++) c.rect(GARD[i * 2] - r, GARD[i * 2 + 1] - r, r * 2, r * 2); c.fill()
      c.globalAlpha = A; c.strokeStyle = "#000"; c.lineCap = "round"
      const rl = st.rF * NR
      for (let i = 0; i < NR; i++) if (i < rl) { [[0, 1.9], [1, 1.2], [2, .7]].forEach(([k, w]) => { c.lineWidth = px(w); c.stroke(RB[i][k]) }) }
    } else if (geom && id === "routes") {
      GROUPS.forEach((g, i) => { c.strokeStyle = "#000"; c.lineWidth = px(i === 1 ? 2.6 : 2.2); c.lineCap = i === 2 ? "round" : "butt"; c.setLineDash(DASH[i].map(d => px(d * (i === 2 ? .35 : 1)))); c.stroke(RPATH[i]) }); c.setLineDash([])
    }
    if (geom) return
    const r = px(id === "base" ? 4.5 : 5)
    for (const o of l.items) { c.globalAlpha = A * (o.pale ? .42 : 1); glyph(o.g, o.at[0], o.at[1], r, S, o.pale) }
    c.globalAlpha = 1; c.setLineDash([])
  }
  function draw() {
    const w = cv.clientWidth, h = cv.clientHeight; D = devicePixelRatio || 1
    if (cv.width !== Math.round(w * D) || cv.height !== Math.round(h * D)) { cv.width = Math.round(w * D); cv.height = Math.round(h * D) }
    W = w; H = h; layout()
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height)
    hits = []
    const t = st.t
    LY.forEach((l, i) => {
      const A = vis[i] * dim[i]; if (A < .01) return
      const m = mats[i]
      // тень-проекция под слоем
      if (t > .02) {
        const sm = { ...m, f: m.f + Math.min(m.gap * .62, 40) }; setM(sm)
        c.globalAlpha = A * t * .32; c.lineCap = "round"; c.lineJoin = "round"
        c.strokeStyle = "#d4d4d4"; c.lineWidth = 1.6 / m.S; c.stroke(P_ST[0]); c.lineWidth = 1 / m.S; c.stroke(P_ST[1])
        c.strokeStyle = "#e2e2e2"; c.stroke(P_WATER)
        c.fillStyle = "#bdbdbd"; const r = 2 / m.S; c.beginPath(); for (const o of l.items) c.rect(o.at[0] - r, o.at[1] - r, 2 * r, 2 * r); c.fill()
      }
      setM(m)
      if (i === 0) { c.globalAlpha = A; c.fillStyle = "#f5f5f5"; c.fillRect(0, 0, MAPW, MAPH) }
      else if (t > .02) { c.globalAlpha = A * t * .9; c.strokeStyle = "#cfcfcf"; c.lineWidth = 1 / m.S; c.strokeRect(0, 0, MAPW, MAPH); c.globalAlpha = A * t * .5; c.strokeStyle = "#e0e0e0"; c.stroke(P_WATER) }
      c.save(); c.beginPath(); c.rect(-6, -6, MAPW + 12, MAPH + 12); c.clip() // геометрия не выходит за плиту; объекты без места лежат ниже, их рисуем без обрезки
      content(l, m, A, true); c.restore(); setM(m); content(l, m, A, false)
      c.setTransform(D, 0, 0, D, 0, 0); c.globalAlpha = 1
      // тихое название справа от слоя
      if (t > .05) {
        const cs = [[0, 0], [MAPW, 0], [0, MAPH], [MAPW, MAPH]].map(([x, y]) => pr(m, x, y)), mx = Math.max(...cs.map(p => p[0])), cy = pr(m, 500, 300)[1]
        c.font = '12px "Golos Text", system-ui, sans-serif'; c.textBaseline = "middle"; c.fillStyle = i === sel ? "#000" : "#777"; c.globalAlpha = A * t * (i === sel ? 1 : .8)
        c.fillText(l.name, Math.min(mx + 10, W - c.measureText(l.name).width - 8), cy); c.globalAlpha = 1
      }
      // подпись полосы без места
      const un = l.items.filter(o => o.unk); if (un.length && A > .4 && (sel < 0 || sel === i)) {
        const [X, Y] = pr(m, 500, MAPH + 36 + l.i * 16 - 10); c.font = '11px "Golos Text", system-ui, sans-serif'; c.fillStyle = "#999"; c.globalAlpha = A * .9; c.textAlign = "center"; c.textBaseline = "alphabetic"
        if (m.S > .3 || sel === i) c.fillText("место неизвестно", X, Y); c.textAlign = "start"; c.globalAlpha = 1
      }
      // объекты: экранные позиции для наведения и миниатюры (цвет только у них)
      const activeLayer = sel < 0 || sel === i
      l.items.forEach(o => {
        const [X, Y] = pr(m, o.at[0], o.at[1]); o.sx = X; o.sy = Y
        if (A > .35 && activeLayer) hits.push(o)
        if (o.thumb && A > .5 && (t > .5 || sel === i) && (l.id === "photos" || sel === i)) { const im = img(o.thumb); if (im.complete && im.naturalWidth) { const q = 22; c.globalAlpha = A * (o.pale ? .5 : 1); c.drawImage(im, X - q / 2, Y - q - 5, q, q); c.globalAlpha = 1 } }
      })
    })
    c.setTransform(D, 0, 0, D, 0, 0)
    // выделенный объект: кольцо поверх
    const hi = pinned || hover
    if (hi && hi.sx != null && hits.includes(hi)) { c.strokeStyle = "#000"; c.lineWidth = 1.5; c.beginPath(); c.arc(hi.sx, hi.sy, 11, 0, 7); c.stroke(); placeCard(hi) }
    else if (hi) { card.hidden = true }
  }

  // ---------- карточка ----------
  let cardFor = null
  function placeCard(o) {
    if (cardFor !== o) {
      cardFor = o
      card.innerHTML = `${o.thumb ? `<img src="${esc(o.thumb)}" alt="" decoding="async">` : ""}<b>${esc(o.title)}</b><span>${esc(o.meta || "")}${o.unk ? (o.meta ? ", " : "") + esc(o.unk) : ""}</span><a href="${esc(o.href)}">открыть</a>`
      card.classList.toggle("pin", pinned === o)
    }
    card.hidden = false
    const cw = card.offsetWidth, ch = card.offsetHeight
    let x = o.sx + 16, y = o.sy - ch / 2; if (x + cw > W - 8) x = o.sx - cw - 16
    card.style.transform = `translate(${Math.round(Math.max(8, x))}px,${Math.round(clamp(y, 8, H - BAR - ch))}px)`
  }
  function clearCard() { hover = null; pinned = null; cardFor = null; card.hidden = true }

  // ---------- ввод ----------
  const near = (X, Y, rad = 14) => { let b = null, bd = rad * rad; for (const o of hits) { const d = (o.sx - X) ** 2 + (o.sy - Y) ** 2; if (d <= bd) { bd = d; b = o } } return b }
  function plateAt(X, Y) { for (let i = LY.length - 1; i >= 0; i--) { if (vis[i] < .5) continue; const [x, y] = unpr(mats[i], X, Y); if (x >= 0 && x <= MAPW && y >= 0 && y <= MAPH) return i } return -1 }
  const P = new Map(); let moved = false, pd = 0, down = null
  const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  cv.addEventListener("pointerdown", e => { P.set(e.pointerId, loc(e)); moved = false; pd = 0; down = loc(e) })
  cv.addEventListener("pointermove", e => {
    const p = loc(e)
    if (!P.has(e.pointerId)) { if (e.pointerType === "mouse") { const o = near(...p); if (o !== hover && !pinned) { hover = o; if (!o) { card.hidden = true; cardFor = null } need() } cv.style.cursor = o ? "pointer" : "" } return }
    const [x0, y0] = P.get(e.pointerId)
    if (P.size === 2) { P.set(e.pointerId, p); const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) zoomAt(d / pd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pd = d; moved = true; return }
    if (!moved && Math.hypot(p[0] - down[0], p[1] - down[1]) < 6) return
    if (!moved) { cv.setPointerCapture(e.pointerId); hover = null; card.hidden = true; cardFor = null }
    moved = true; st.vx += p[0] - x0; st.vy += p[1] - y0; P.set(e.pointerId, p); need()
  })
  const up = e => {
    const had = P.has(e.pointerId); P.delete(e.pointerId); pd = 0
    if (!had || moved || e.type === "pointercancel") return
    const p = loc(e), o = near(...p, e.pointerType === "mouse" ? 14 : 22)
    if (o) {
      if (e.pointerType === "mouse") { location.hash = o.href; return }
      if (pinned === o) { location.hash = o.href; return }
      pinned = o; cardFor = null; need(); return
    }
    pinned = null; cardFor = null
    if (st.t > .5) { const i = plateAt(...p); if (i >= 0) focusLayer(i === sel ? -1 : i) }
    need()
  }
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up)
  cv.addEventListener("pointerleave", () => { if (!pinned && hover) { hover = null; card.hidden = true; cardFor = null; need() } })
  function zoomAt(k, X, Y) { const nk = clamp(st.vk * k, .5, 4), f = nk / st.vk; st.vx = (st.vx + W / 2 - X) * f + X - W / 2; st.vy = (st.vy + H / 2 - Y) * f + Y - H / 2; st.vk = nk; need() }
  cv.addEventListener("wheel", e => { e.preventDefault(); const [X, Y] = loc(e); zoomAt(Math.exp(-e.deltaY * .0015), X, Y) }, { passive: false })
  card.addEventListener("click", e => { if (e.target.closest("a")) return })

  function focusLayer(i) {
    sel = i
    LY.forEach((_, k) => dimT[k] = i < 0 || k === i ? 1 : .14)
    $$(".lay-list li", box).forEach((li, k) => { li.classList.toggle("sel", k === i); $(".nm", li).setAttribute("aria-pressed", k === i) })
    if (i >= 0) live.textContent = LY[i].name + ", " + (LY[i].n ? LY[i].n + " объектов" : "слой"); kidx = -1
    clearCard(); need()
  }
  function showLayer(i, on) { visT[i] = on ? 1 : 0; if (!on && sel === i) focusLayer(-1); const k = $$(".lay-list input", box)[i]; if (k) k.checked = on; if (calm()) { vis[i] = visT[i] } need() }

  // список слоёв: флажок включает, название выделяет
  list.innerHTML = LY.map(l => `<li><label class="chk"><input type="checkbox" checked aria-label="Показать слой: ${l.name}"><span></span></label><button class="nm" type="button" aria-pressed="false">${l.name}${l.n ? `<i>${l.n}</i>` : ""}</button></li>`).join("")
  $$(".lay-list li", box).forEach((li, i) => { $("input", li).onchange = e => showLayer(i, e.target.checked); $(".nm", li).onclick = () => { if (vis[i] < .5) showLayer(i, true); focusLayer(sel === i ? -1 : i) } })
  $$(".lay-modes button", box).forEach(b => b.onclick = () => setMode(+b.dataset.m))
  const eb = $("#lay-eras", v); eb.innerHTML = ERAS.map((e, i) => `<button type="button" data-i="${i}" aria-pressed="${i === eraI}">${e.y}</button>`).join("")
  $$("button", eb).forEach(b => b.onclick = () => { eraI = +b.dataset.i; $$("button", eb).forEach(x => x.setAttribute("aria-pressed", x === b)); if (calm()) { st.bF = ERAS[eraI].built; st.gF = ERAS[eraI].gardens; st.rF = ERAS[eraI].roads } need() })

  // клавиатура: стрелки влево/вправо обходят объекты, вверх/вниз слои, Enter открывает
  cv.addEventListener("keydown", e => {
    const k = e.key
    if (k === "e" || k === "E" || k === "у" || k === "У") { setMode(tTarget ? 0 : 1); e.preventDefault() }
    else if (k === "Escape") { if (pinned || hover || sel >= 0) { clearCard(); focusLayer(-1) } }
    else if (k === "ArrowUp" || k === "ArrowDown") { e.preventDefault(); const n = LY.length, d = k === "ArrowUp" ? 1 : -1; let i = sel < 0 ? (d > 0 ? 0 : n - 1) : sel + d; i = clamp(i, 0, n - 1); if (vis[i] < .5) showLayer(i, true); focusLayer(i) }
    else if (k === "ArrowLeft" || k === "ArrowRight") {
      e.preventDefault(); const pool = LY.filter(l => vis[l.i] > .5 && (sel < 0 || sel === l.i)).flatMap(l => l.items); if (!pool.length) return
      kidx = (kidx + (k === "ArrowRight" ? 1 : -1) + pool.length) % pool.length; pinned = pool[kidx]; cardFor = null
      live.textContent = pinned.title + ". " + (pinned.meta || "") + (pinned.unk ? ", " + pinned.unk : ""); need()
    }
    else if (k === "Enter" && (pinned || hover)) location.hash = (pinned || hover).href
  })
  card.addEventListener("keydown", e => { if (e.key === "Escape") { clearCard(); cv.focus(); need() } })

  const ro = new ResizeObserver(() => need()); ro.observe(box)
  onLeave(() => { ro.disconnect(); cancelAnimationFrame(raf); raf = 0 })
  setMode(Q.get("m") === "x" ? 1 : 0, true)
  if (document.fonts?.ready) document.fonts.ready.then(() => need())
  need()
}

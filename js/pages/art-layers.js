// «Слои» для прототипа #/art: те же плиты и разнос в изометрии, что в layers.js, но слои — карта региона и типы мероприятий.
function artLayers(v) {
  v.innerHTML = `<div class="lay"><h1 class="sr">Слои</h1>
    <canvas class="lay-cv" tabindex="0" role="group" aria-label="Слои карты региона. Стрелки: объекты и слои, E: разнести или собрать."></canvas>
    <ul class="lay-list"></ul><div class="lay-card" hidden></div>
    <div class="lay-bar"><div class="lay-modes" role="group" aria-label="Вид"><button data-m="0" aria-pressed="true">плоско</button><button data-m="1" aria-pressed="false">разнесено</button></div></div>
    <div class="sr" aria-live="polite"></div></div>`
  const box = $(".lay", v), cv = $(".lay-cv", v), c = cv.getContext("2d"), list = $(".lay-list", v), card = $(".lay-card", v), live = $(".sr", v)
  const G = ART_GEO, BAR = 58, MAPW = (88 - G.LON0) * G.KX, MAPH = (G.LAT0 - 36) * G.KY, CU = MAPW / 2, CV = MAPH / 2
  const proj = ll => [(ll[0] - G.LON0) * G.KX, (G.LAT0 - ll[1]) * G.KY]
  const DEF = [["base", "карта"], ["ex", "выставки"], ["edu", "образование"], ["perf", "перформансы"], ["fest", "фестивали и биеннале"], ["oth", "прочее"]]
  const KIND = { exhibition: 1, "educational-program": 2, lecture: 2, residency: 2, performance: 3, festival: 4, biennale: 4, fair: 4 }
  const LY = DEF.map(([id, name], i) => ({ id, name, i, items: [] }))
  const per = e => KIND[e.k] || 5
  const byCity = {}
  Object.entries(ART_CITY).forEach(([n, ll]) => { if (ART.some(e => e.c === n)) LY[0].items.push({ at: proj(ll), title: n, meta: "город", g: "place", l: LY[0] }) })
  ART.forEach(e => { const k = e.c + per(e); const i = byCity[k] = (byCity[k] ?? -1) + 1, p = proj(ART_CITY[e.c]), a = i * 2.39996, r = 34 * Math.sqrt(i + (i ? 0 : -.6))
    const o = { at: [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r], title: e.t, meta: e.d + " · " + e.c + " · " + e.v, thumb: e.th, g: "photo", l: LY[per(e)] }; o.l.items.push(o) })
  LY.forEach(l => l.n = l.items.length)
  const P_LAND = new Path2D(G.land), P_LAKE = new Path2D(G.lakes), P_RIV = new Path2D(G.rivers)
  const IMG = new Map()
  const img = src => { let i = IMG.get(src); if (!i) { i = new Image(); i.onload = () => need(); i.src = src; IMG.set(src, i) } return i }

  const st = { t: 0, vk: 1, vx: 0, vy: 0, f: 0 }
  let tTarget = 0, tp = 0, sel = -1, hover = null, pinned = null, kidx = -1
  const vis = LY.map(() => 1), visT = LY.map(() => 1), dim = LY.map(() => 1), dimT = LY.map(() => 1)
  let raf = 0, last = 0, W = 0, H = 0, D = 1, mats = [], hits = []
  const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
  function setMode(m, instant) { tTarget = m; $$(".lay-modes button", box).forEach(b => b.setAttribute("aria-pressed", +b.dataset.m === m)); if (instant || calm()) { tp = m; st.t = m } need() }
  function need() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }
  function step(dt) {
    let busy = false; const sn = calm()
    if (tp !== tTarget) { tp = sn ? tTarget : tTarget > tp ? Math.min(tTarget, tp + dt / .95) : Math.max(tTarget, tp - dt / .95); busy = busy || tp !== tTarget }
    st.t = ease(tp)
    const kk = sn ? 1 : 1 - Math.exp(-dt / .16)
    const tw = (o, key, g) => { const d = g - o[key]; if (Math.abs(d) < .0015) o[key] = g; else { o[key] += d * kk; busy = true } }
    LY.forEach((_, i) => { const a = { v: vis[i] }, b = { v: dim[i] }; tw(a, "v", visT[i]); tw(b, "v", dimT[i]); vis[i] = a.v; dim[i] = b.v })
    tw(st, "f", sel >= 0 ? 1 : 0)
    return busy
  }
  function frame(now) { raf = 0; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; const busy = step(dt); draw(); if (busy) raf = requestAnimationFrame(frame) }

  function layout() {
    const t = st.t, nv = Math.max(1, vis.reduce((a, b) => a + b, 0)), diag = (MAPW + MAPH) * .7071
    const s0 = Math.min(W * .92 / MAPW, (H - BAR) * .92 / MAPH), avail = (H - BAR) * .84, K = diag * .5
    const s1 = Math.min(W * .84 / diag, (H - BAR) * .5 / K, avail / (K * (1 + (nv - 1) * .22 + .8 * st.f)))
    const Hp1 = K * s1, lift = sel >= 0 ? .8 * Hp1 : 0
    const gap = clamp((avail - Hp1 - lift * st.f) / Math.max(nv - 1, 1), .22 * Hp1, .9 * Hp1)
    const s = lerp(s0, s1, t), a = t * Math.PI / 4, k = lerp(1, .5, t)
    const rise = t * ((nv - 1) * gap + lift * st.f), ybot = (H - BAR) / 2 + 6 + rise / 2, ca = Math.cos(a), sa = Math.sin(a)
    let rank = 0
    mats = LY.map((l, i) => {
      const z = t * (rank * gap + (sel >= 0 && i > sel ? lift * st.f : 0)); rank += vis[i]
      const a11 = s * ca, a21 = s * sa * k, a12 = -s * sa, a22 = s * ca * k
      const tx0 = W / 2 - CU * a11 - CV * a12, ty0 = ybot - z - CU * a21 - CV * a22, vk = st.vk
      return { a: a11 * vk, b: a21 * vk, c: a12 * vk, d: a22 * vk, e: (tx0 - W / 2) * vk + W / 2 + st.vx, f: (ty0 - H / 2) * vk + H / 2 + st.vy, z, S: s * vk, gap }
    })
  }
  const pr = (m, x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]
  const unpr = (m, X, Y) => { const det = m.a * m.d - m.b * m.c; X -= m.e; Y -= m.f; return [(m.d * X - m.c * Y) / det, (-m.b * X + m.a * Y) / det] }
  const setM = m => c.setTransform(m.a * D, m.b * D, m.c * D, m.d * D, m.e * D, m.f * D)

  function content(l, m, A, geom) {
    const S = m.S, px = n => n / S
    c.globalAlpha = A; c.fillStyle = "#000"; c.strokeStyle = "#000"
    if (geom) {
      if (l.id !== "base") return
      c.lineCap = "round"; c.lineJoin = "round"
      c.fillStyle = "#dedede"; c.fill(P_LAND); c.strokeStyle = "#b4b4b4"; c.lineWidth = px(1.4); c.stroke(P_LAND)
      c.fillStyle = "#f5f5f5"; c.fill(P_LAKE); c.strokeStyle = "#9c9c9c"; c.lineWidth = px(1); c.stroke(P_LAKE)
      c.strokeStyle = "#8a8a8a"; c.lineWidth = px(1.6); c.setLineDash([px(9), px(4)]); c.stroke(P_RIV); c.setLineDash([])
      return
    }
    const r = px(5)
    c.lineWidth = 1.4 / S
    for (const o of l.items) {
      c.globalAlpha = A; c.beginPath()
      if (o.g === "place") { c.arc(o.at[0], o.at[1], r * 1.6, 0, 7); c.stroke(); c.beginPath(); c.arc(o.at[0], o.at[1], r * .4, 0, 7); c.fill() }
      else { c.rect(o.at[0] - r * .8, o.at[1] - r * .8, r * 1.6, r * 1.6); c.fill() }
    }
    c.globalAlpha = 1
  }
  function draw() {
    const w = cv.clientWidth, h = cv.clientHeight; D = devicePixelRatio || 1
    if (cv.width !== Math.round(w * D) || cv.height !== Math.round(h * D)) { cv.width = Math.round(w * D); cv.height = Math.round(h * D) }
    W = w; H = h; layout(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); hits = []
    const t = st.t
    LY.forEach((l, i) => {
      const A = vis[i] * dim[i]; if (A < .01) return
      const m = mats[i]
      if (t > .02) { // тень-проекция под слоем
        setM({ ...m, f: m.f + Math.min(m.gap * .62, 40) }); c.globalAlpha = A * t * .32; c.lineCap = "round"; c.lineJoin = "round"
        c.save(); c.beginPath(); c.rect(0, 0, MAPW, MAPH); c.clip(); c.strokeStyle = "#d4d4d4"; c.lineWidth = 1.4 / m.S; c.stroke(P_LAND); c.restore()
        c.fillStyle = "#bdbdbd"; const r = 2 / m.S; c.beginPath(); for (const o of l.items) c.rect(o.at[0] - r, o.at[1] - r, 2 * r, 2 * r); c.fill()
      }
      setM(m)
      if (i === 0) { c.globalAlpha = A; c.fillStyle = "#f5f5f5"; c.fillRect(0, 0, MAPW, MAPH) }
      else if (t > .02) { c.globalAlpha = A * t * .9; c.strokeStyle = "#cfcfcf"; c.lineWidth = 1 / m.S; c.strokeRect(0, 0, MAPW, MAPH); c.save(); c.beginPath(); c.rect(0, 0, MAPW, MAPH); c.clip(); c.globalAlpha = A * t * .5; c.strokeStyle = "#e0e0e0"; c.stroke(P_LAND); c.restore() }
      c.save(); c.beginPath(); c.rect(-6, -6, MAPW + 12, MAPH + 12); c.clip(); content(l, m, A, true); c.restore(); setM(m); content(l, m, A, false)
      c.setTransform(D, 0, 0, D, 0, 0); c.globalAlpha = 1
      if (t > .05) { // тихое название справа от слоя
        const cs = [[0, 0], [MAPW, 0], [0, MAPH], [MAPW, MAPH]].map(([x, y]) => pr(m, x, y)), mx = Math.max(...cs.map(p => p[0])), cy = pr(m, CU, CV * .6)[1]
        c.font = '12px "Golos Text", system-ui, sans-serif'; c.textBaseline = "middle"; c.fillStyle = i === sel ? "#000" : "#777"; c.globalAlpha = A * t * (i === sel ? 1 : .8)
        c.fillText(l.name, Math.min(mx + 10, W - c.measureText(l.name).width - 8), cy); c.globalAlpha = 1
      }
      const activeLayer = sel < 0 || sel === i
      l.items.forEach(o => {
        const [X, Y] = pr(m, o.at[0], o.at[1]); o.sx = X; o.sy = Y
        if (A > .35 && activeLayer) hits.push(o)
        if (o.g === "place" && A > .4 && (t < .5 || i === sel || sel < 0)) { c.font = '12px "Golos Text", system-ui, sans-serif'; c.fillStyle = "#333"; c.globalAlpha = A; c.textBaseline = "middle"; c.fillText(o.title, X + 12, Y); c.globalAlpha = 1 }
        if (o.thumb && A > .5 && (t > .5 || sel === i)) { const im = img(o.thumb); if (im.complete && im.naturalWidth) { const q = 22, qw = q * im.naturalWidth / im.naturalHeight; c.globalAlpha = A; c.drawImage(im, X - qw / 2, Y - q - 5, qw, q); c.globalAlpha = 1 } }
      })
    })
    c.setTransform(D, 0, 0, D, 0, 0)
    const hi = pinned || hover
    if (hi && hi.sx != null && hits.includes(hi)) { c.strokeStyle = "#000"; c.lineWidth = 1.5; c.beginPath(); c.arc(hi.sx, hi.sy, 11, 0, 7); c.stroke(); placeCard(hi) } else if (hi) card.hidden = true
  }

  let cardFor = null
  function placeCard(o) {
    if (cardFor !== o) { cardFor = o; card.innerHTML = `${o.thumb ? `<img src="${esc(o.thumb)}" alt="" decoding="async">` : ""}<b>${esc(o.title)}</b><span>${esc(o.meta || "")}</span>` }
    card.hidden = false
    const cw = card.offsetWidth, ch = card.offsetHeight; let x = o.sx + 16, y = o.sy - ch / 2; if (x + cw > W - 8) x = o.sx - cw - 16
    card.style.transform = `translate(${Math.round(Math.max(8, x))}px,${Math.round(clamp(y, 8, H - BAR - ch))}px)`
  }
  function clearCard() { hover = null; pinned = null; cardFor = null; card.hidden = true }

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
    if (o) { pinned = pinned === o ? null : o; cardFor = null; need(); return }
    pinned = null; cardFor = null
    if (st.t > .5) { const i = plateAt(...p); if (i >= 0) focusLayer(i === sel ? -1 : i) }
    need()
  }
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up)
  cv.addEventListener("pointerleave", () => { if (!pinned && hover) { hover = null; card.hidden = true; cardFor = null; need() } })
  function zoomAt(k, X, Y) { const nk = clamp(st.vk * k, .5, 4), f = nk / st.vk; st.vx = (st.vx + W / 2 - X) * f + X - W / 2; st.vy = (st.vy + H / 2 - Y) * f + Y - H / 2; st.vk = nk; need() }
  cv.addEventListener("wheel", e => { e.preventDefault(); const [X, Y] = loc(e); zoomAt(Math.exp(-e.deltaY * .0015), X, Y) }, { passive: false })

  function focusLayer(i) {
    sel = i; LY.forEach((_, k) => dimT[k] = i < 0 || k === i ? 1 : .14)
    $$(".lay-list li", box).forEach((li, k) => { li.classList.toggle("sel", k === i); $(".nm", li).setAttribute("aria-pressed", k === i) })
    if (i >= 0) live.textContent = LY[i].name + ", " + LY[i].n + " объектов"; kidx = -1; clearCard(); need()
  }
  function showLayer(i, on) { visT[i] = on ? 1 : 0; if (!on && sel === i) focusLayer(-1); const k = $$(".lay-list input", box)[i]; if (k) k.checked = on; if (calm()) vis[i] = visT[i]; need() }
  list.innerHTML = LY.map(l => `<li><label class="chk"><input type="checkbox" checked aria-label="Показать слой: ${l.name}"><span></span></label><button class="nm" type="button" aria-pressed="false">${l.name}<i>${l.n}</i></button></li>`).join("")
  $$(".lay-list li", box).forEach((li, i) => { $("input", li).onchange = e => showLayer(i, e.target.checked); $(".nm", li).onclick = () => { if (vis[i] < .5) showLayer(i, true); focusLayer(sel === i ? -1 : i) } })
  $$(".lay-modes button", box).forEach(b => b.onclick = () => setMode(+b.dataset.m))
  cv.addEventListener("keydown", e => {
    const k = e.key
    if (k === "e" || k === "E" || k === "у" || k === "У") { setMode(tTarget ? 0 : 1); e.preventDefault() }
    else if (k === "Escape") { clearCard(); focusLayer(-1) }
    else if (k === "ArrowUp" || k === "ArrowDown") { e.preventDefault(); const n = LY.length, d = k === "ArrowUp" ? 1 : -1; let i = sel < 0 ? (d > 0 ? 0 : n - 1) : sel + d; i = clamp(i, 0, n - 1); if (vis[i] < .5) showLayer(i, true); focusLayer(i) }
    else if (k === "ArrowLeft" || k === "ArrowRight") { e.preventDefault(); const pool = LY.filter(l => vis[l.i] > .5 && (sel < 0 || sel === l.i)).flatMap(l => l.items); if (!pool.length) return; kidx = (kidx + (k === "ArrowRight" ? 1 : -1) + pool.length) % pool.length; pinned = pool[kidx]; cardFor = null; live.textContent = pinned.title; need() }
  })
  const ro = new ResizeObserver(() => need()); ro.observe(box)
  setMode(1, true); need()
  return () => { ro.disconnect(); cancelAnimationFrame(raf); raf = 0 }
}

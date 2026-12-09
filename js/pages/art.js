// Прототип #/art: интерфейс «Рядом» (js/pages/near.js) на данных архива современного искусства.
// Раскладки: карта / связи / время / цвет; на карте кнопка «слои» (разнос в изометрии).
PAGES.art = v => {
  v.classList.add("page-near")
  const CELL = 84, S = 78, GE = ART_GEO
  const proj = ll => [(ll[0] - GE.LON0) * GE.KX, (GE.LAT0 - ll[1]) * GE.KY]
  // ---------- узлы ----------
  const vc = {}, ac = {}
  ART.forEach(e => { vc[e.v] = (vc[e.v] || 0) + 1; e.a.forEach(a => ac[a] = (ac[a] || 0) + 1) })
  const N = ART.map((e, i) => {
    const about = []; if (vc[e.v] >= 2) about.push("v:" + e.v); e.a.forEach(a => ac[a] >= 2 && about.push("a:" + a)); if (!about.length) about.push("o:")
    const n = { key: e.id, title: e.t, date: e.d, y: String(e.y), city: e.c, venue: e.v, artists: e.a, thumb: e.th, a: e.ar, about, seed: i + 1, pos: {}, r: null }
    n.img = new Image(); n.img.onload = () => { sign(n); if (mode === "color") { relayout(); move(0) } draw() }; n.img.src = e.th
    return n
  })
  const HUBN = id => id === "o:" ? "прочее" : id.slice(2).replace(/\s*\(.*\)$/, "").replace(/^Государственный музей искусств РК им\. А\. Кастеева$/, "Музей Кастеева").replace(/^Ұлттық музей Республики Казахстан$/, "Нац. музей РК").replace(/^Целинный.*$/, "Целинный")
  function sign(n) {
    const c = document.createElement("canvas"); c.width = c.height = 4
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(n.img, 0, 0, 4, 4)
    const d = g.getImageData(0, 0, 4, 4).data, sig = []; let R = 0, G = 0, B = 0
    for (let i = 0; i < d.length; i += 4) { sig.push(d[i], d[i + 1], d[i + 2]); R += d[i] / 16; G += d[i + 1] / 16; B += d[i + 2] / 16 }
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B), C = mx - mn
    const h = !C ? 0 : mx === R ? ((G - B) / C + 6) % 6 : mx === G ? (B - R) / C + 2 : (R - G) / C + 4
    n.sig = sig; n.avg = [R, G, B]; n.hue = h * 60; n.chroma = C; n.light = (mx + mn) / 2
  }
  function score(f, n) {
    const hub = n.about.filter(p => p !== "o:" && f.about.includes(p)).length, yr = Math.abs(+n.y - +f.y) <= 1 ? 1 : 0, city = n.city === f.city ? 1 : 0
    let s = 200 - hub * 60 - yr * 8 - city * 12
    if (f.sig && n.sig) { let q = 0; for (let i = 0; i < 48; i++) q += (f.sig[i] - n.sig[i]) ** 2; s = Math.sqrt(q / 48) + Math.hypot(...f.avg.map((x, i) => x - n.avg[i])) * .35 + s - 200 + 100 }
    return s
  }

  const MODES = [["map", "карта"], ["links", "связи"], ["time", "время"], ["color", "цвет"]]
  const Q = new URLSearchParams(location.hash.split("?")[1] || "")
  let mode = MODES.some(m => m[0] === Q.get("m")) ? Q.get("m") : "map", layersOn = false
  v.innerHTML = `<div class="near">
    <canvas tabindex="0" role="application" aria-label="Выставки на одном полотне. Стрелки выбирают, Enter открывает, плюс и минус меняют масштаб, Escape закрывает."></canvas>
    <div class="near-card" hidden></div>
    <div class="near-modes" role="group" aria-label="Раскладка">${MODES.map(([k, t]) => `<button data-m="${k}">${t}</button>`).join("")}</div>
    <div class="near-side"><button class="lbtn" aria-pressed="false" aria-label="Слои: разнести карту на слои">слои</button></div>
    <p class="sr" aria-live="polite"></p></div>`
  const box = $(".near", v), cv = $("canvas", box), g = cv.getContext("2d"), card = $(".near-card", box), live = $("p.sr", box)
  let W = 0, H = 0, dpr = 1, cam = { x: 0, y: 0, k: 1 }, fitK = 1, bounds = null
  let focus = null, near = [], slots = new Map(), frect = null, cursor = null, hover = null, hubOn = null
  let t0 = 0, dur = 0, raf = 0, dead = false, hubs = [], titles = [], geo = null, shapes = null

  // ---------- раскладки ----------
  function layoutLinks() {
    const cnt = {}; N.forEach(n => cnt[n.about[0]] = (cnt[n.about[0]] || 0) + 1)
    const ids = Object.keys(cnt).sort((a, b) => a === "o:" ? 1 : b === "o:" ? -1 : cnt[b] - cnt[a])
    const group = ids.map(id => N.filter(n => n.about[0] === id).sort((a, b) => a.y.localeCompare(b.y)))
    const w = group.map(a => Math.max(a.length, 4) + 1.2), sum = w.reduce((s, x) => s + x, 0)
    let a0 = -Math.PI / 2, R = 0
    hubs = ids.map((id, i) => {
      const span = w[i] / sum * Math.PI * 2, mid = a0 + span / 2, items = group[i]
      for (let k = 0, row = 0; k < items.length; row++) {
        const r = 330 + row * CELL * 1.02, cap = Math.max(1, Math.floor(span * r / (CELL * 1.04))), n = Math.min(cap, items.length - k)
        for (let j = 0; j < n; j++) { const a = mid + (j - (n - 1) / 2) * Math.min(span / cap, CELL * 1.35 / r) + (n === 1 && row % 2 ? span * .12 : 0); items[k++].pos.links = [Math.cos(a) * r, Math.sin(a) * r] }
        R = Math.max(R, r)
      }
      a0 += span
      return { id, a: mid, x: Math.cos(mid) * 230, y: Math.sin(mid) * 230, n: items.length, name: HUBN(id) }
    })
    return [-R - S, -R - S, R + S, R + S]
  }
  function blocks() {
    const eras = [...new Set(N.map(n => n.y))].sort().map(y => ({ y, items: N.filter(n => n.y === y) }))
    eras.forEach(b => { b.cols = Math.max(3, Math.ceil(Math.sqrt(b.items.length))); b.w = b.cols * CELL; b.h = Math.ceil(b.items.length / b.cols) * CELL + 46 })
    const area = eras.reduce((s, b) => s + (b.w + 70) * (b.h + 60), 0), maxW = Math.max(Math.max(...eras.map(b => b.w)), Math.sqrt(area * (W / H || 1.4)) * 1.1)
    let x = 0, y = 0, rowH = 0, X = 0; titles = []
    eras.forEach(b => {
      if (x && x + b.w > maxW) { x = 0; y += rowH + 60; rowH = 0 }
      titles.push({ x, y: y + 18, t: b.y })
      b.items.forEach((n, i) => n.pos.time = [x + (i % b.cols + .5) * CELL, y + 46 + (Math.floor(i / b.cols) + .5) * CELL])
      x += b.w + 70; rowH = Math.max(rowH, b.h); X = Math.max(X, x - 70)
    })
    return [0, 0, X, y + rowH]
  }
  function layoutColor() {
    const key = n => n.sig ? (n.chroma < 18 ? n.light - 1000 : (n.hue + 30) % 360) : 1500
    const a = [...N].sort((p, q) => key(p) - key(q))
    const rows = Math.max(4, Math.round(Math.sqrt(a.length / (W / H || 1.4)))), cols = Math.ceil(a.length / rows)
    for (let c = 0; c < cols; c++) a.slice(c * rows, (c + 1) * rows).sort((p, q) => (q.light ?? -1) - (p.light ?? -1)).forEach((n, r) => n.pos.color = [(c + .5) * CELL, (r + .5) * CELL])
    return [0, 0, cols * CELL, rows * CELL]
  }
  // карта: города стоят там, где они на самом деле; их выставки собираются вокруг; тесные кучки раздвигаются, пунктир ведёт к настоящему месту
  function layoutMap() {
    const G = 1, names = [...new Set(N.map(n => n.city))].filter(c => ART_CITY[c]), list = names.map(c => ({ id: c, at: proj(ART_CITY[c]) }))
    const o = [list.reduce((s, p) => s + p.at[0], 0) / list.length, list.reduce((s, p) => s + p.at[1], 0) / list.length], step = CELL * 1.06
    const cl = list.map(p => {
      const items = N.filter(n => n.city === p.id).sort((a, b) => a.y.localeCompare(b.y)), rings = []; let r = 92, k = 0
      while (k < items.length) { const cap = Math.max(1, Math.floor(Math.PI * 2 * r / step)), n = Math.min(cap, items.length - k); rings.push({ r, items: items.slice(k, k + n) }); k += n; r += step * .98 }
      const t = [(p.at[0] - o[0]) * G, (p.at[1] - o[1]) * G]
      return { id: p.id, rings, R: (rings.length ? rings[rings.length - 1].r : 40) + S / 2, t, x: t[0], y: t[1], n: items.length }
    })
    for (let it = 0; it < 500; it++) {
      for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) {
        const a = cl[i], b = cl[j]; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || .01, need = a.R + b.R + 36
        if (d < need) { const m = (need - d) / 2 / d; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m }
      }
      cl.forEach(c => { c.x += (c.t[0] - c.x) * .01; c.y += (c.t[1] - c.y) * .01 })
    }
    cl.forEach(c => c.rings.forEach(({ r, items }) => items.forEach((n, j) => { const a = -Math.PI / 2 + j / items.length * Math.PI * 2 + (r * .013); n.pos.map = [c.x + Math.cos(a) * r, c.y + Math.sin(a) * r] })))
    hubs = cl.map(c => ({ id: c.id, name: c.id, x: c.x, y: c.y, tx: c.t[0], ty: c.t[1], n: c.n, a: 0 }))
    geo = { G, o }
    const x0 = Math.min(...cl.map(c => c.x - c.R)), x1 = Math.max(...cl.map(c => c.x + c.R)), y0 = Math.min(...cl.map(c => c.y - c.R)), y1 = Math.max(...cl.map(c => c.y + c.R))
    return [x0, y0, x1, y1]
  }
  const relayout = () => { bounds = mode === "links" ? layoutLinks() : mode === "time" ? blocks() : mode === "color" ? layoutColor() : layoutMap() }

  // ---------- камера ----------
  const sx = x => (x - cam.x) * cam.k + W / 2, sy = y => (y - cam.y) * cam.k + H / 2
  const wx = x => (x - W / 2) / cam.k + cam.x, wy = y => (y - H / 2) / cam.k + cam.y
  function fit() { const [x0, y0, x1, y1] = bounds; fitK = Math.min((W - 24) / (x1 - x0), (H - 76) / (y1 - y0)); cam = { k: fitK, x: (x0 + x1) / 2, y: (y0 + y1) / 2 + 20 / fitK } }
  function zoom(f, px = W / 2, py = H / 2) { const x = wx(px), y = wy(py); cam.k = clamp(cam.k * f, fitK * .6, Math.max(6, fitK * 12)); cam.x = x - (px - W / 2) / cam.k; cam.y = y - (py - H / 2) / cam.k; dur = 0; draw() }
  const clampCam = () => { const [x0, y0, x1, y1] = bounds; cam.x = clamp(cam.x, x0, x1); cam.y = clamp(cam.y, y0, y1) }

  // ---------- где каждому быть на экране: [x, y, w, h, прозрачность] ----------
  const sized = (n, s) => n.a >= 1 ? [s, s / n.a] : [s * n.a, s]
  function target(n) {
    if (focus) { if (n === focus) return [frect.x, frect.y, frect.w, frect.h, 1]; const s = slots.get(n); if (s) return [s[0], s[1], ...sized(n, s[2]), 1] }
    const p = n.pos[mode], [w, h] = sized(n, S * cam.k)
    return [sx(p[0]), sy(p[1]), w, h, focus ? .07 : hubOn && !(mode === "map" ? n.city === hubOn : n.about.includes(hubOn)) ? .1 : 1]
  }
  function move(ms = 650) { N.forEach(n => n.from = n.r ? n.r.slice() : target(n)); t0 = performance.now(); dur = calm() ? 0 : ms; draw() }
  const draw = () => { if (!raf && !dead) raf = requestAnimationFrame(paint) }

  function paint(now) {
    raf = 0
    if (!bounds || !W) return
    let k = dur ? clamp((now - t0) / dur, 0, 1) : 1
    if (k >= 1) dur = 0
    k = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
    N.forEach(n => { const t = target(n); n.r = k < 1 && n.from ? t.map((x, i) => lerp(n.from[i], x, k)) : t })
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.fillStyle = "#fff"; g.fillRect(0, 0, W, H)
    if (mode === "links" && !focus) lines(k)
    if (mode === "map") mapUnder(k)
    if (mode === "time" && !focus) { const fs = clamp(30 * cam.k, 11, 30); g.fillStyle = "#000"; g.globalAlpha = k; g.font = `600 ${fs}px "Golos Text",system-ui,sans-serif`; g.textAlign = "left"; g.textBaseline = "alphabetic"; titles.forEach(t => g.fillText(t.t, sx(t.x), sy(t.y))) }
    const top = new Set(focus ? [focus, ...near] : [])
    N.forEach(n => { if (!top.has(n) && n !== hover) tile(n) })
    if (focus) {
      g.globalAlpha = .45 * k; g.strokeStyle = "#000"; g.lineWidth = 1; g.setLineDash([3, 5]); g.beginPath()
      near.forEach(n => { g.moveTo(focus.r[0], focus.r[1]); g.lineTo(n.r[0], n.r[1]) }); g.stroke(); g.setLineDash([])
      near.forEach(n => { if (n !== hover) tile(n) })
      if (!card.classList.contains("on")) tile(focus)
      if (k >= 1) card.classList.add("on")
    }
    if (mode === "map") mapNames(k)
    const h = hover || cursor
    if (h && h !== focus) {
      tile(h, 1.12); const [x, y, , hh] = h.r
      g.globalAlpha = 1; g.font = `14px "Golos Text",system-ui,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"
      const tw = g.measureText(h.title).width + 12, tx = clamp(x, tw / 2 + 4, W - tw / 2 - 4), ty = clamp(y + hh * .56 + 15, 12, H - 12)
      g.fillStyle = "#000"; g.fillRect(tx - tw / 2, ty - 11, tw, 22); g.fillStyle = "#fff"; g.fillText(h.title, tx, ty)
    }
    if (dur) draw()
  }
  // подложка: страны, озёра, реки — в тех же единицах, что и точки городов
  function mapUnder(k) {
    if (!geo) return
    const { G, o } = geo, m = cam.k * G, tx = (-o[0] * G - cam.x) * cam.k + W / 2, ty = (-o[1] * G - cam.y) * cam.k + H / 2
    shapes ??= { land: new Path2D(GE.land), lakes: new Path2D(GE.lakes), riv: new Path2D(GE.rivers) }
    g.save(); g.setTransform(dpr * m, 0, 0, dpr * m, dpr * tx, dpr * ty); g.lineCap = "round"; g.lineJoin = "round"
    g.globalAlpha = k * (focus ? .5 : 1); g.fillStyle = "#f3f3f3"; g.fill(shapes.land); g.strokeStyle = "#d0d0d0"; g.lineWidth = 1.4 / m; g.stroke(shapes.land)
    g.fillStyle = "#fff"; g.fill(shapes.lakes); g.strokeStyle = "#c8c8c8"; g.lineWidth = 1.2 / m; g.stroke(shapes.lakes)
    g.strokeStyle = "#cfcfcf"; g.lineWidth = 1.8 / m; g.setLineDash([8 / m, 4 / m]); g.stroke(shapes.riv); g.setLineDash([])
    g.restore()
    if (focus) return
    const r = clamp(13 * cam.k, 5, 22), hot = hubOn || (hover || cursor)?.city
    hubs.forEach(h => {
      const x = sx(h.x), y = sy(h.y), px = sx(h.tx), py = sy(h.ty)
      g.globalAlpha = (hubOn && h.id !== hubOn ? .3 : 1) * k; g.strokeStyle = "#000"; g.fillStyle = "#000"
      if (Math.hypot(x - px, y - py) > 6) { g.globalAlpha *= .5; g.lineWidth = 1; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(x, y); g.lineTo(px, py); g.stroke(); g.setLineDash([]); g.globalAlpha *= 2 }
      g.beginPath(); g.arc(px, py, 3.5, 0, 7); g.fill()
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = h.id === hot ? "#000" : "#fff"; g.fill(); g.lineWidth = 1.5; g.stroke()
    })
  }
  function mapNames(k) {
    if (focus || !hubs.length) return
    const r = clamp(13 * cam.k, 5, 22), fs = clamp(21 * cam.k, 11, 24)
    g.font = `600 ${fs}px "Golos Text",system-ui,sans-serif`; g.textBaseline = "middle"; g.textAlign = "left"; g.lineJoin = "round"; g.lineWidth = 4; g.strokeStyle = "#fff"; g.fillStyle = "#000"
    hubs.forEach(h => { g.globalAlpha = (hubOn && h.id !== hubOn ? .3 : 1) * k; g.strokeText(h.name, sx(h.x) + r + 7, sy(h.y)); g.fillText(h.name, sx(h.x) + r + 7, sy(h.y)) })
  }
  // связи: от узла дугой к каждому месту/художнику, с которым он связан
  function lines(k) {
    const at = new Map(hubs.map(h => [h.id, h])); g.lineWidth = 1
    const link = (n, h) => { const [x, y] = n.r, hx = sx(h.x), hy = sy(h.y), c = [sx(Math.cos(h.a) * 300), sy(Math.sin(h.a) * 300)]; g.moveTo(hx, hy); g.quadraticCurveTo(c[0], c[1], x, y) }
    const hot = hubOn || (hover || cursor)?.about[0]
    g.strokeStyle = "#000"; g.globalAlpha = .2 * k; g.beginPath(); N.forEach(n => n.about.forEach(id => { const h = at.get(id); if (h && id !== hot && id !== "o:") link(n, h) })); g.stroke()
    if (hot && at.has(hot)) { g.globalAlpha = .7 * k; g.beginPath(); N.forEach(n => { if (n.about.includes(hot)) link(n, at.get(hot)) }); g.stroke() }
    const r = clamp(13 * cam.k, 5, 24), fs = clamp(21 * cam.k, 10, 26)
    g.font = `600 ${fs}px "Golos Text",system-ui,sans-serif`; g.textBaseline = "middle"
    hubs.forEach(h => {
      g.globalAlpha = (hubOn && h.id !== hubOn ? .35 : 1) * k
      g.beginPath(); g.arc(sx(h.x), sy(h.y), r, 0, 7); g.fillStyle = h.id === hot ? "#000" : "#fff"; g.fill(); g.strokeStyle = "#000"; g.lineWidth = 1.5; g.stroke()
      if (21 * cam.k < 8.5 && h.id !== hot) return
      const left = Math.cos(h.a) < 0
      g.save(); g.translate(sx(h.x), sy(h.y)); g.rotate(left ? h.a + Math.PI : h.a); g.fillStyle = "#000"; g.textAlign = left ? "left" : "right"; g.fillText(h.name, left ? r + 7 : -r - 7, 0); g.restore()
    })
    g.lineWidth = 1
  }
  // «цвет»: пиксели каждого столбца стоят по яркости; под курсором и выбранный — как есть
  function sorted(n) {
    if (n.ps !== undefined) return n.ps
    const im = n.img, k = Math.min(1, 150 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(2, Math.round(im.naturalWidth * k)), h = Math.max(2, Math.round(im.naturalHeight * k))
    try {
      const c = document.createElement("canvas"); c.width = w; c.height = h
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h)
      const d = x.getImageData(0, 0, w, h), src = new Uint32Array(d.data.buffer.slice(0)), out = new Uint32Array(d.data.buffer)
      const lum = v => (v & 255) * 54 + ((v >> 8) & 255) * 183 + ((v >> 16) & 255) * 19, ys = new Array(h)
      for (let cx = 0; cx < w; cx++) { for (let y = 0; y < h; y++) ys[y] = y; ys.sort((a, b) => lum(src[a * w + cx]) - lum(src[b * w + cx])); for (let y = 0; y < h; y++) out[y * w + cx] = src[ys[y] * w + cx] }
      x.putImageData(d, 0, 0); return n.ps = c
    } catch (e) { return n.ps = null }
  }
  function tile(n, grow = 1) {
    let [x, y, w, h, a] = n.r; w *= grow; h *= grow
    if (x + w / 2 < 0 || x - w / 2 > W || y + h / 2 < 0 || y - h / 2 > H) return
    g.globalAlpha = a; const l = x - w / 2, t = y - h / 2
    if (n.img.complete && n.img.naturalWidth) {
      const ps = mode === "color" && !focus && n !== hover && n !== cursor ? sorted(n) : null
      if (ps) { g.imageSmoothingEnabled = false; g.drawImage(ps, l, t, w, h); g.imageSmoothingEnabled = true } else g.drawImage(n.img, l, t, w, h)
    } else { g.fillStyle = "#f2f2f2"; g.fillRect(l, t, w, h) }
    if (n === cursor && n !== focus) { g.fillStyle = "#000"; g.fillRect(l, t + h + 3, w, 3) }
  }

  // ---------- открытый объект ----------
  function frame() {
    const narrow = W < 700, info = narrow ? 128 : 136
    const maxW = narrow ? W * .78 : Math.min(W * .44, 720), maxH = Math.max(120, (H - info) * (narrow ? .6 : .72))
    const w = Math.min(maxW, maxH * focus.a, 520), h = w / focus.a, cw = Math.max(w, Math.min(narrow ? W * .84 : 360, W - 24))
    const top = Math.max(8, (H - 44 - h - info) / 2)
    frect = { x: W / 2, y: top + h / 2, w, h, top, cw, info }
    const cell = clamp(Math.min(W, H) * .15, 54, 128), gap = cell * .12, step = cell + gap
    const cols = Math.max(1, Math.floor((W - 8) / step)), rows = Math.max(1, Math.floor((H - 52) / step))
    const ox = (W - cols * step) / 2 + step / 2, oy = 4 + (H - 52 - rows * step) / 2 + step / 2
    const hole = (x, y) => Math.abs(x - W / 2) < cw / 2 + cell / 2 + 4 && y > top - cell / 2 - 4 && y < top + h + info + cell / 2
    const free = []
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = ox + i * step, y = oy + j * step; if (!hole(x, y)) free.push([x, y, cell, Math.hypot((x - W / 2) / W, (y - (top + h / 2)) / H)]) }
    free.sort((p, q) => p[3] - q[3])
    const ranked = N.filter(n => n !== focus).map(n => [score(focus, n), n]).sort((p, q) => p[0] - q[0])
    near = ranked.slice(0, Math.min(free.length, narrow ? 18 : 22)).map(x => x[1])
    const r = rng(focus.seed)
    slots = new Map(near.map((n, i) => [n, [free[i][0] + (r() - .5) * gap, free[i][1] + (r() - .5) * gap, cell * (1 - i / near.length * .22)]]))
    Object.assign(card.style, { left: (W - cw) / 2 + "px", top: top + "px", width: cw + "px" })
    card.style.setProperty("--mw", w + "px"); card.style.setProperty("--mh", h + "px")
  }
  function open(n) {
    focus = n; cursor = null; hover = null; hubOn = null
    card.className = "near-card"; card.hidden = false; frame()
    card.innerHTML = `<div class="near-media"><div class="near-img"><img src="${n.thumb}" alt="${esc(n.title)}"></div></div>
      <div class="near-info"><div class="near-line"><b>${esc(n.title)}</b><button class="near-x" aria-label="Закрыть">${IC.x}</button></div>
      <span>${esc(n.date)} · ${esc(n.city)} · ${esc(n.venue)}</span>${n.artists.length ? `<p>${esc(n.artists.join(", "))}</p>` : ""}</div>`
    $(".near-x", card).onclick = close
    live.textContent = n.title; move()
  }
  function close() {
    if (!focus) return
    const was = focus; focus = null; near = []; slots.clear(); card.hidden = true; card.className = "near-card"; card.innerHTML = ""
    cursor = was; move(); cv.focus({ preventScroll: true })
  }

  // слои: разнос в изометрии (art-layers.js), поверх полотна
  let layOff = null
  function mountLayers() {
    if (layOff) return
    const wrap = document.createElement("div"); wrap.className = "near-lay"; box.append(wrap)
    const off = artLayers(wrap); $('.lay-modes button[data-m="1"]', wrap)?.click(); box.classList.add("lay-on")
    layOff = () => { off(); wrap.remove(); box.classList.remove("lay-on"); layOff = null }
  }
  const paintModes = () => { $$(".near-modes button[data-m]", box).forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mode)); $(".near-side", box).hidden = mode !== "map"; $(".lbtn", box).setAttribute("aria-pressed", layersOn) }
  function setMode(m) {
    if (layOff) layOff(); layersOn = false
    mode = m; paintModes(); if (focus) close()
    hubOn = null; cursor = null; relayout(); fit(); move(900)
  }
  $$(".near-modes button[data-m]", box).forEach(b => b.onclick = () => setMode(b.dataset.m))
  $(".lbtn", box).onclick = () => { if (layersOn) { if (layOff) layOff(); layersOn = false } else { if (mode !== "map") return; if (focus) close(); layersOn = true; mountLayers() } paintModes() }

  // ---------- мышь и палец ----------
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  function hit([x, y], pad = 0) {
    const pool = focus ? near : N; let best = null, bd = 1e9
    for (const n of pool) { if (!n.r) continue; const [cx, cy, w, h] = n.r, dx = Math.abs(x - cx), dy = Math.abs(y - cy); if (dx <= w / 2 + pad && dy <= h / 2 + pad && Math.hypot(dx, dy) <= bd) { bd = Math.hypot(dx, dy); best = n } }
    return best
  }
  const hubAt = ([x, y]) => (mode === "map" || mode === "links") && !focus ? hubs.find(h => Math.hypot(x - sx(h.x), y - sy(h.y)) < Math.max(18, 20 * cam.k)) : null
  function pickHub(id) {
    hubOn = hubOn === id ? null : id
    if (hubOn) {
      const pts = N.filter(n => mode === "map" ? n.city === hubOn : n.about[0] === hubOn).map(n => n.pos[mode]).concat(hubs.filter(h => h.id === hubOn).map(h => [h.x, h.y]))
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs) - S, x1 = Math.max(...xs) + S, y0 = Math.min(...ys) - S, y1 = Math.max(...ys) + S
      move(); cam = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.min(W / (x1 - x0), (H - 60) / (y1 - y0), fitK * 4) }
    } else { move(); fit() }
    draw()
  }
  const P = new Map(); let start = null, dragged = false, pd = 0
  cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); if (P.size === 1) { start = at(e); dragged = false } pd = 0; cv.focus({ preventScroll: true }) })
  cv.addEventListener("pointermove", e => {
    const p = at(e), q = P.get(e.pointerId)
    if (!q) { if (e.pointerType !== "mouse") return; const h = hit(p), over = h || hubAt(p); cv.style.cursor = over ? "pointer" : focus ? "default" : "grab"; if (h !== hover) { hover = h; if (h) cursor = null; draw() } return }
    P.set(e.pointerId, p)
    if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd && !focus) zoom(d / pd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); pd = d; dragged = true; return }
    if (!dragged && Math.hypot(p[0] - start[0], p[1] - start[1]) < 7) return
    dragged = true; hover = null; if (focus) return
    cv.style.cursor = "grabbing"; cam.x -= (p[0] - q[0]) / cam.k; cam.y -= (p[1] - q[1]) / cam.k; clampCam(); dur = 0; draw()
  })
  const up = e => {
    const had = P.delete(e.pointerId); pd = 0
    if (!had || P.size || dragged || e.type === "pointercancel") return
    const p = at(e), n = hit(p, e.pointerType === "mouse" ? 0 : 6)
    if (n) return open(n)
    if (focus) return close()
    const h = hubAt(p); if (h) return pickHub(h.id)
    if (hubOn) pickHub(hubOn)
  }
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up)
  cv.addEventListener("pointerleave", () => { if (hover) { hover = null; draw() } })
  cv.addEventListener("wheel", e => { e.preventDefault(); if (focus) return; const [x, y] = at(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .0018)), x, y) }, { passive: false })
  cv.addEventListener("dblclick", e => { if (!focus && !hit(at(e)) && !hubAt(at(e))) { move(); fit(); draw() } })
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  function step(d) {
    const pool = focus ? near : N, from = cursor?.r || (focus ? focus.r : [W / 2, H / 2]); let best = null, bs = 1e9
    for (const n of pool) {
      if (n === cursor) continue
      const dx = n.r[0] - from[0], dy = n.r[1] - from[1], along = dx * d[0] + dy * d[1], across = Math.abs(dx * d[1] - dy * d[0])
      if (along <= 1 && cursor) continue
      const s = cursor ? along + across * 2.2 : Math.hypot(dx, dy); if (s < bs) { bs = s; best = n }
    }
    if (!best) return
    cursor = best; hover = null; live.textContent = best.title
    if (!focus) { const [x, y] = best.r; if (x < 40 || x > W - 40 || y < 40 || y > H - 70) { move(300); cam.x = best.pos[mode][0]; cam.y = best.pos[mode][1] } }
    draw()
  }
  cv.addEventListener("keydown", e => {
    const k = e.key
    if (DIR[k]) { e.preventDefault(); step(DIR[k]) }
    else if (k === "Enter" && cursor) { e.preventDefault(); open(cursor) }
    else if (k === "Escape") { if (focus) close(); else if (hubOn) pickHub(hubOn) }
    else if (k === "+" || k === "=") { if (!focus) zoom(1.3) } else if (k === "-") { if (!focus) zoom(1 / 1.3) }
  })

  // ---------- размер ----------
  function size() {
    const r = box.getBoundingClientRect(); if (!r.width) return
    const first = !W; W = r.width; H = r.height; dpr = devicePixelRatio || 1
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr)
    relayout(); if (first || !focus) fit(); if (focus) frame(); move(0)
  }
  const ro = new ResizeObserver(size); ro.observe(box)
  onLeave(() => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); if (layOff) layOff() })
  paintModes(); size()
}

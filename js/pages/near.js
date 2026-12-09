// «Рядом»: все фото, видео и звуки на одном полотне. Нажатие собирает похожее вокруг.
// Три раскладки: связи (узлы-места), время (периоды), цвет. Рисуется на canvas; DOM только для открытого объекта.
const NEAR = (() => {
  const SHORT = { all: "Гигант", school: "Школа", pitch: "Площадка", cafe: "Кафе", zham: "Жамакаева", walk: "Тротуар", ivanovs: "Ивановы", cross: "Поворот", farabi: "Сквер", museum: "Музей", nurly: "Нурлы Тау", orchard: "Сад", nis: "НИШ" }
  let list = null

  // всё из архива, у чего есть что показать или послушать, плюс записи, которых в архиве нет отдельной карточкой
  function build() {
    if (list) return list
    list = ARCH.filter(it => it.type !== "text").map(it => ({
      key: it.key, kind: it.type, title: it.title, thumb: it.thumb, full: it.full, media: it.media, text: it.text,
      date: it.date || it.era, era: it.era, about: it.about, check: it.status === "check", seed: it.seed, shotAt: it.shot ? PJ(...it.shot) : null, href: "#/archive?item=" + it.id, go: "в архиве",
    }))
    const sound = (file, title, about, era, href, go, o = {}) => list.push({ key: file.replace(".mp3", ""), kind: "audio", title, media: M(file), about, era, date: o.date || era, text: o.text || "", cat: o.cat, who: o.who, seed: list.length * 7 + 3, href, go, shotAt: o.at || null, rough: !!o.rough })
    const now = ERAS[5].y
    SOUNDS.forEach(s => {
      const near = PLACES.filter(p => p.id !== "all").sort((a, b) => dist(a.at, s.at) - dist(b.at, s.at))[0]
      const a = s.arch && archByKey(s.arch)
      sound(s.file, s.title, a ? a.about : [near.id], now, a ? "#/archive?item=" + a.id : "#/audio", a ? "в архиве" : "на карте звуков", { date: "8 октября 2026", text: s.note, cat: s.cat, at: s.at, rough: !!s.rough })
    })
    const clip = (file, title, about, era, href, go, who) => sound(file, title, about, era, href, go, { who, cat: "voices" })
    clip("int_volleyball.mp3", "Ятахун о волейболе", ["pitch"], now, "#/walks", "на маршруте", "res")
    clip("int_garden_harvest.mp3", "После линейки в сад", ["orchard", "school"], ERAS[2].y, "#/geo", "в изменениях", "res")
    clip("int_school_tractor.mp3", "Школа, тир и трактор", ["school"], ERAS[2].y, "#/geo", "в изменениях", "res")
    clip("ivan_gardens_1930s.mp3", "Сады 30-х", ["ivanovs", "orchard"], ERAS[0].y, "#/walks", "на маршруте", "iv")
    clip("ivan_collective_farm.mp3", "«Было ваше, стало наше»", ["ivanovs", "orchard"], ERAS[0].y, "#/walks", "на маршруте", "iv")
    clip("ivan_road.mp3", "Первая дорога", ["ivanovs", "cross"], ERAS[1].y, "#/walks", "на маршруте", "iv")
    clip("ivan_why_stay.mp3", "Почему остались", ["ivanovs"], now, "#/walks", "на маршруте", "iv")
    clip("ivan_grapes.mp3", "Огород", ["ivanovs"], now, "#/walks", "на маршруте", "iv")
    clip("ivan_traffic_now.mp3", "Пробки", ["ivanovs", "zham"], now, "#/geo", "в изменениях", "iv")
    list.forEach(n => { n.a = n.kind === "audio" ? 1.25 : n.thumb ? 1.33 : .8; n.r = null; n.pos = {} })
    return list
  }

  // цвет и «характер» снимка: сетка 4×4 средних цветов
  function sign(n) {
    const c = document.createElement("canvas"); c.width = c.height = 4
    const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(n.img, 0, 0, 4, 4)
    const d = g.getImageData(0, 0, 4, 4).data, sig = []
    let R = 0, G = 0, B = 0
    for (let i = 0; i < d.length; i += 4) { sig.push(d[i], d[i + 1], d[i + 2]); R += d[i] / 16; G += d[i + 1] / 16; B += d[i + 2] / 16 }
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B), C = mx - mn
    const h = !C ? 0 : mx === R ? ((G - B) / C + 6) % 6 : mx === G ? (B - R) / C + 2 : (R - G) / C + 4
    n.sig = sig; n.avg = [R, G, B]; n.hue = h * 60; n.chroma = C; n.light = (mx + mn) / 2
  }

  function score(f, n) {
    const place = n.about.some(p => p !== "all" && f.about.includes(p)) ? 1 : 0, era = n.era === f.era ? 1 : 0
    if (f.sig && n.sig) {
      let s = 0; for (let i = 0; i < 48; i++) s += (f.sig[i] - n.sig[i]) ** 2
      return Math.sqrt(s / 48) + Math.hypot(...f.avg.map((v, i) => v - n.avg[i])) * .35 - place * 14 - era * 6
    }
    return 200 - (n.kind === "audio" && f.kind === "audio" ? 50 : 0) - place * 60 - era * 15 - (f.cat && n.cat === f.cat ? 25 : 0) - (f.who && n.who === f.who ? 40 : 0)
  }

  return { build, sign, score, SHORT }
})()

// home = главная: та же страница, сразу в режиме «карта», адрес без «near»
function nearPage(v, home) {
  v.classList.add("page-near")
  const N = NEAR.build(), CELL = 84, S = 78
  const Q = new URLSearchParams(location.hash.split("?")[1] || "")
  const MODES = [["map", "карта"], ["links", "связи"], ["time", "время"], ["color", "цвет"]]
  const DEF = home ? "map" : "links"
  const QM = Q.get("m")
  let layersOn = QM === "layers" // кнопка «слои» на карте: страница layers.js поверх полотна, сразу разнесённая; ?m=layers = карта со слоями
  let mode = QM === "layers" ? "map" : MODES.some(m => m[0] === QM) ? QM : DEF
  const cur = () => layersOn ? "layers" : mode
  let narr = -1 // номер главы рассказа, -1 — рассказ выключен

  v.innerHTML = `<div class="near">
    <canvas tabindex="0" role="application" aria-label="Все фото, видео и звуки. Стрелки выбирают, Enter открывает, плюс и минус меняют масштаб, Escape закрывает."></canvas>
    <div class="near-card" hidden></div>
    <div class="near-modes" role="group" aria-label="Раскладка">${MODES.map(([k, t]) => `<button data-m="${k}">${t}</button>`).join("")}</div>
    <div class="near-side"><button class="lbtn" aria-pressed="false" aria-label="Слои: разнести карту на слои">слои</button><button class="nbtn" aria-pressed="false" aria-label="Рассказ по карте, глава за главой">рассказ</button></div>
    <div class="near-narr" hidden><button class="np" aria-label="Предыдущая глава">${IC.prev}</button><div class="nt" aria-live="polite"></div><button class="nx" aria-label="Следующая глава">${IC.next}</button></div>
    <p class="sr" aria-live="polite"></p></div>`
  const box = $(".near", v), cv = $("canvas", box), g = cv.getContext("2d"), card = $(".near-card", box), live = $("p.sr", box)

  let W = 0, H = 0, dpr = 1, cam = { x: 0, y: 0, k: 1 }, fitK = 1, bounds = null
  let focus = null, near = [], slots = new Map(), frect = null, cursor = null, hover = null, hubOn = null
  let t0 = 0, dur = 0, raf = 0, dead = false, hubs = [], titles = [], geo = null, shapes = null

  // ---------- раскладки ----------
  function layoutLinks() {
    const ids = PLACES.map(p => p.id).filter(id => N.some(n => n.about[0] === id))
    const group = ids.map(id => N.filter(n => n.about[0] === id).sort((a, b) => a.kind.localeCompare(b.kind) || a.era.localeCompare(b.era)))
    const w = group.map(a => Math.max(a.length, 5) + 1.5), sum = w.reduce((s, x) => s + x, 0)
    let a0 = -Math.PI / 2, R = 0
    hubs = ids.map((id, i) => {
      const span = w[i] / sum * Math.PI * 2, mid = a0 + span / 2, items = group[i]
      for (let k = 0, row = 0; k < items.length; row++) {
        const r = 290 + row * CELL * 1.02, cap = Math.max(1, Math.floor(span * r / (CELL * 1.04))), n = Math.min(cap, items.length - k)
        for (let j = 0; j < n; j++) { const a = mid + (j - (n - 1) / 2) * Math.min(span / cap, CELL * 1.35 / r) + (n === 1 && row % 2 ? span * .12 : 0); items[k++].pos.links = [Math.cos(a) * r, Math.sin(a) * r] }
        R = Math.max(R, r)
      }
      a0 += span
      return { id, a: mid, x: Math.cos(mid) * 200, y: Math.sin(mid) * 200, n: items.length, name: NEAR.SHORT[id] }
    })
    return [-R - S, -R - S, R + S, R + S]
  }
  function blocks() {
    const eras = ERAS.map(e => e.y).concat("Без даты").map(y => ({ y, items: N.filter(n => n.era === y).sort((a, b) => a.kind.localeCompare(b.kind)) })).filter(b => b.items.length)
    eras.forEach(b => { b.cols = Math.max(3, Math.ceil(Math.sqrt(b.items.length))); b.w = b.cols * CELL; b.h = Math.ceil(b.items.length / b.cols) * CELL + 46 })
    const area = eras.reduce((s, b) => s + (b.w + 70) * (b.h + 60), 0), maxW = Math.max(Math.max(...eras.map(b => b.w)), Math.sqrt(area * (W / H || 1.4)) * 1.1)
    let x = 0, y = 0, rowH = 0, X = 0
    titles = []
    eras.forEach(b => {
      if (x && x + b.w > maxW) { x = 0; y += rowH + 60; rowH = 0 }
      titles.push({ x, y: y + 18, t: b.y })
      b.items.forEach((n, i) => n.pos.time = [x + (i % b.cols + .5) * CELL, y + 46 + (Math.floor(i / b.cols) + .5) * CELL])
      x += b.w + 70; rowH = Math.max(rowH, b.h); X = Math.max(X, x - 70)
    })
    return [0, 0, X, y + rowH]
  }
  function layoutColor() {
    // сначала серые от тёмных к светлым, потом по кругу цвета; внутри колонки светлое сверху; звуки в конце
    const key = n => n.sig ? (n.chroma < 18 ? n.light - 1000 : (n.hue + 30) % 360) : n.kind === "audio" ? 2000 : 1500
    const a = [...N].sort((p, q) => key(p) - key(q))
    const rows = Math.max(4, Math.round(Math.sqrt(a.length / (W / H || 1.4)))), cols = Math.ceil(a.length / rows)
    for (let c = 0; c < cols; c++) a.slice(c * rows, (c + 1) * rows).sort((p, q) => (q.light ?? -1) - (p.light ?? -1)).forEach((n, r) => n.pos.color = [(c + .5) * CELL, (r + .5) * CELL])
    return [0, 0, cols * CELL, rows * CELL]
  }
  // карта: места стоят там, где они на самом деле, а их материалы собираются вокруг.
  // Где соседи слишком близко, кучки раздвигаются, и тонкая линия ведёт от кучки к настоящему месту на улицах.
  function layoutMap() {
    const G = 1.5, list = PLACES.filter(p => p.id !== "all" && N.some(n => n.about[0] === p.id))
    const o = [list.reduce((s, p) => s + p.at[0], 0) / list.length, list.reduce((s, p) => s + p.at[1], 0) / list.length]
    const step = CELL * 1.06
    const cl = list.map(p => {
      const items = N.filter(n => n.about[0] === p.id).sort((a, b) => a.kind.localeCompare(b.kind) || a.era.localeCompare(b.era))
      const rings = []; let r = 92, k = 0
      while (k < items.length) { const cap = Math.max(1, Math.floor(Math.PI * 2 * r / step)), n = Math.min(cap, items.length - k); rings.push({ r, items: items.slice(k, k + n) }); k += n; r += step * .98 }
      const t = [(p.at[0] - o[0]) * G, (p.at[1] - o[1]) * G]
      return { id: p.id, name: NEAR.SHORT[p.id], rings, R: (rings.length ? rings[rings.length - 1].r : 40) + S / 2, t, x: t[0], y: t[1], n: items.length }
    })
    for (let it = 0; it < 500; it++) {
      for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) {
        const a = cl[i], b = cl[j]; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || .01, need = a.R + b.R + 36
        if (d < need) { const m = (need - d) / 2 / d; a.x -= dx * m; a.y -= dy * m; b.x += dx * m; b.y += dy * m }
      }
      cl.forEach(c => { c.x += (c.t[0] - c.x) * .01; c.y += (c.t[1] - c.y) * .01 })
    }
    cl.forEach(c => c.rings.forEach(({ r, items }) => items.forEach((n, j) => { const a = -Math.PI / 2 + j / items.length * Math.PI * 2 + (r * .013); n.pos.map = [c.x + Math.cos(a) * r, c.y + Math.sin(a) * r] })))
    // то, что относится ко всему району, не имеет точки: оно идёт по краю, от древних слоёв к нынешним
    const rest = N.filter(n => n.about[0] === "all").sort((a, b) => ERAS.findIndex(e => e.y === a.era) - ERAS.findIndex(e => e.y === b.era) || a.kind.localeCompare(b.kind))
    const Rb = Math.max(300, ...cl.map(c => Math.hypot(c.x, c.y) + c.R)) + 70
    rest.forEach((n, i) => { const a = -Math.PI / 2 + i / rest.length * Math.PI * 2; n.pos.map = [Math.cos(a) * Rb, Math.sin(a) * Rb] })
    hubs = cl.map(c => ({ id: c.id, name: c.name, x: c.x, y: c.y, tx: c.t[0], ty: c.t[1], n: c.n, a: 0 }))
    geo = { G, o }
    return [-Rb - S, -Rb - S, Rb + S, Rb + S]
  }
  const relayout = () => { bounds = mode === "links" ? layoutLinks() : mode === "time" ? blocks() : mode === "color" ? layoutColor() : layoutMap() }

  // ---------- камера ----------
  const sx = x => (x - cam.x) * cam.k + W / 2, sy = y => (y - cam.y) * cam.k + H / 2
  const wx = x => (x - W / 2) / cam.k + cam.x, wy = y => (y - H / 2) / cam.k + cam.y
  function fit() {
    const [x0, y0, x1, y1] = bounds
    fitK = Math.min((W - 24) / (x1 - x0), (H - 76) / (y1 - y0))
    cam = { k: fitK, x: (x0 + x1) / 2, y: (y0 + y1) / 2 + 20 / fitK }
  }
  function zoom(f, px = W / 2, py = H / 2) {
    const x = wx(px), y = wy(py)
    cam.k = clamp(cam.k * f, fitK * .6, Math.max(6, fitK * 12))
    cam.x = x - (px - W / 2) / cam.k; cam.y = y - (py - H / 2) / cam.k
    dur = 0; draw()
  }
  const clampCam = () => { const [x0, y0, x1, y1] = bounds; cam.x = clamp(cam.x, x0, x1); cam.y = clamp(cam.y, y0, y1) }

  // ---------- где каждому быть на экране: [x, y, w, h, прозрачность] ----------
  const sized = (n, s) => n.a >= 1 ? [s, s / n.a] : [s * n.a, s]
  function target(n) {
    if (focus) {
      if (n === focus) return [frect.x, frect.y, frect.w, frect.h, 1]
      const s = slots.get(n)
      if (s) return [s[0], s[1], ...sized(n, s[2]), 1]
    }
    const p = n.pos[mode], [w, h] = sized(n, S * cam.k)
    return [sx(p[0]), sy(p[1]), w, h, focus ? .07 : hubOn && !n.about.includes(hubOn) ? .1 : mode === "map" && n.rough ? .5 : 1]
  }
  function move(ms = 650) {
    N.forEach(n => n.from = n.r ? n.r.slice() : target(n))
    t0 = performance.now(); dur = calm() ? 0 : ms; draw()
  }
  const draw = () => { if (!raf && !dead) raf = requestAnimationFrame(paint) }

  function paint(now) {
    raf = 0
    if (!bounds) return
    let k = dur ? clamp((now - t0) / dur, 0, 1) : 1
    if (k >= 1) dur = 0
    k = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
    N.forEach(n => { const t = target(n); n.r = k < 1 && n.from ? t.map((x, i) => lerp(n.from[i], x, k)) : t })
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.globalAlpha = 1; g.fillStyle = "#fff"; g.fillRect(0, 0, W, H)

    if (mode === "links" && !focus) lines(k)
    if (mode === "map") mapUnder(k)
    if (mode === "time" && !focus) {
      const fs = clamp(30 * cam.k, 11, 30); g.fillStyle = "#000"; g.globalAlpha = k; g.font = `600 ${fs}px "Golos Text",system-ui,sans-serif`; g.textAlign = "left"; g.textBaseline = "alphabetic"
      titles.forEach(t => g.fillText(t.t, sx(t.x), sy(t.y)))
    }
    const top = new Set(focus ? [focus, ...near] : [])
    N.forEach(n => { if (!top.has(n) && n !== hover) tile(n) })
    if (focus) {
      g.globalAlpha = .45 * k; g.strokeStyle = "#000"; g.lineWidth = 1; g.setLineDash([3, 5]); g.beginPath()
      near.forEach(n => { g.moveTo(focus.r[0], focus.r[1]); g.lineTo(n.r[0], n.r[1]) }); g.stroke(); g.setLineDash([])
      near.forEach(n => { if (n !== hover) tile(n) })
      if (!card.classList.contains("on")) tile(focus)
      if (k >= 1) card.classList.add("on")
    }
    if (mode === "map") { mapNames(k); mapLink(k) }
    const h = hover || cursor
    if (h && h !== focus) {
      tile(h, 1.12)
      const [x, y, , hh] = h.r
      g.globalAlpha = 1; g.font = `14px "Golos Text",system-ui,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"
      const tw = g.measureText(h.title).width + 12, tx = clamp(x, tw / 2 + 4, W - tw / 2 - 4), ty = clamp(y + hh * .56 + 15, 12, H - 12)
      g.fillStyle = "#000"; g.fillRect(tx - tw / 2, ty - 11, tw, 22); g.fillStyle = "#fff"; g.fillText(h.title, tx, ty)
    }
    steerSound()
    if (dur) draw()
  }

  // улицы лежат в тех же единицах, что и точки мест, поэтому их рисуем одним преобразованием
  function mapUnder(k) {
    if (!geo) return
    const { G, o } = geo, m = cam.k * G, tx = (-o[0] * G - cam.x) * cam.k + W / 2, ty = (-o[1] * G - cam.y) * cam.k + H / 2
    shapes ??= { h: new Path2D(HOUSES), r: STREETS.map(p => new Path2D(p)) }
    g.save(); g.setTransform(dpr * m, 0, 0, dpr * m, dpr * tx, dpr * ty); g.lineCap = "round"; g.lineJoin = "round"
    g.globalAlpha = k * (focus ? .5 : 1); g.fillStyle = "#f3f3f3"; g.fill(shapes.h)
    ;[[2, 1, "#e6e6e6"], [1, 1.6, "#d8d8d8"], [0, 3.2, "#c8c8c8"]].forEach(([c, w, col]) => { g.strokeStyle = col; g.lineWidth = w / m; g.stroke(shapes.r[c]) })
    g.restore()
    if (focus) return
    const r = clamp(13 * cam.k, 5, 22)
    const hot = hubOn || (hover || cursor)?.about[0]
    hubs.forEach(h => {
      const x = sx(h.x), y = sy(h.y), px = sx(h.tx), py = sy(h.ty)
      g.globalAlpha = (hubOn && h.id !== hubOn ? .3 : 1) * k
      g.strokeStyle = "#000"; g.fillStyle = "#000"
      if (Math.hypot(x - px, y - py) > 6) { g.globalAlpha *= .5; g.lineWidth = 1; g.setLineDash([2, 4]); g.beginPath(); g.moveTo(x, y); g.lineTo(px, py); g.stroke(); g.setLineDash([]); g.globalAlpha *= 2 }
      g.beginPath(); g.arc(px, py, 3.5, 0, 7); g.fill() // настоящее место на улицах
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = h.id === hot ? "#000" : "#fff"; g.fill(); g.lineWidth = 1.5; g.stroke()
    })
  }
  // названия мест поверх фотографий, с белой обводкой, чтобы читались
  function mapNames(k) {
    if (focus || !hubs.length) return
    const r = clamp(13 * cam.k, 5, 22), fs = clamp(21 * cam.k, 11, 24)
    g.font = `600 ${fs}px "Golos Text",system-ui,sans-serif`; g.textBaseline = "middle"; g.textAlign = "left"; g.lineJoin = "round"; g.lineWidth = 4; g.strokeStyle = "#fff"; g.fillStyle = "#000"
    hubs.forEach(h => { g.globalAlpha = (hubOn && h.id !== hubOn ? .3 : 1) * k; g.strokeText(h.name, sx(h.x) + r + 7, sy(h.y)); g.fillText(h.name, sx(h.x) + r + 7, sy(h.y)) })
  }
  // у открытого или наведённого: где снято, и о каком месте это
  function mapLink(k) {
    const n = focus || hover || cursor, h = n && hubs.find(x => x.id === n.about[0])
    if (!n || !n.shotAt || !h || !geo) return
    const { G, o } = geo, ax = sx((n.shotAt[0] - o[0]) * G), ay = sy((n.shotAt[1] - o[1]) * G), bx = sx(h.tx), by = sy(h.ty)
    g.globalAlpha = k; g.strokeStyle = "#000"; g.fillStyle = "#000"; g.lineWidth = 1.5
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke()
    g.beginPath(); g.arc(ax, ay, 5, 0, 7); g.fill() // снято здесь
    g.beginPath(); g.arc(bx, by, 7, 0, 7); g.fillStyle = "#fff"; g.fill(); g.stroke() // а речь о том, что здесь
  }

  function lines(k) {
    const at = new Map(hubs.map(h => [h.id, h]))
    g.lineWidth = 1
    // линии идут от узла дугой; «весь район» не тянет вторичных связей, иначе каша
    const link = (n, h) => { const [x, y] = n.r, hx = sx(h.x), hy = sy(h.y), c = [sx(Math.cos(h.a) * 275), sy(Math.sin(h.a) * 275)]; g.moveTo(hx, hy); g.quadraticCurveTo(c[0], c[1], x, y) }
    const hot = hubOn || (hover || cursor)?.about[0]
    g.strokeStyle = "#000"; g.globalAlpha = .2 * k; g.beginPath(); N.forEach(n => n.about.forEach(id => { const h = at.get(id); if (h && id !== hot) link(n, h) })); g.stroke()
    if (hot && at.has(hot)) { g.globalAlpha = .7 * k; g.beginPath(); N.forEach(n => { if (n.about.includes(hot)) link(n, at.get(hot)) }); g.stroke() }
    const r = clamp(13 * cam.k, 5, 24), fs = clamp(21 * cam.k, 10, 26)
    g.font = `600 ${fs}px "Golos Text",system-ui,sans-serif`; g.textBaseline = "middle"
    hubs.forEach(h => {
      g.globalAlpha = (hubOn && h.id !== hubOn ? .35 : 1) * k
      g.beginPath(); g.arc(sx(h.x), sy(h.y), r, 0, 7); g.fillStyle = h.id === hot ? "#000" : "#fff"; g.fill(); g.strokeStyle = "#000"; g.lineWidth = 1.5; g.stroke()
      // подпись вдоль радиуса, внутрь круга, всегда читается слева направо
      if (21 * cam.k < 8.5 && h.id !== hot) return // издалека подписи слипаются
      const left = Math.cos(h.a) < 0
      g.save(); g.translate(sx(h.x), sy(h.y)); g.rotate(left ? h.a + Math.PI : h.a); g.fillStyle = "#000"; g.textAlign = left ? "left" : "right"
      g.fillText(h.name, left ? r + 7 : -r - 7, 0); g.restore()
    })
    g.lineWidth = 1
  }


  // «цвет»: как раньше в поверхностях, пиксели каждого столбца стоят по яркости; под курсором и выбранный показываются как есть
  function sorted(n) {
    if (n.ps !== undefined) return n.ps
    const im = n.img, k = Math.min(1, 150 / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(2, Math.round(im.naturalWidth * k)), h = Math.max(2, Math.round(im.naturalHeight * k))
    try {
      const c = document.createElement("canvas"); c.width = w; c.height = h
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h)
      const d = x.getImageData(0, 0, w, h), src = new Uint32Array(d.data.buffer.slice(0)), out = new Uint32Array(d.data.buffer)
      const lum = v => (v & 255) * 54 + ((v >> 8) & 255) * 183 + ((v >> 16) & 255) * 19, ys = new Array(h)
      for (let cx = 0; cx < w; cx++) {
        for (let y = 0; y < h; y++) ys[y] = y
        ys.sort((a, b) => lum(src[a * w + cx]) - lum(src[b * w + cx]))
        for (let y = 0; y < h; y++) out[y * w + cx] = src[ys[y] * w + cx]
      }
      x.putImageData(d, 0, 0); return n.ps = c
    } catch (e) { return n.ps = null }
  }
  function tile(n, grow = 1) {
    let [x, y, w, h, a] = n.r
    w *= grow; h *= grow
    if (x + w / 2 < 0 || x - w / 2 > W || y + h / 2 < 0 || y - h / 2 > H) return
    g.globalAlpha = a
    const l = x - w / 2, t = y - h / 2
    if (n.img) {
      const ps = mode === "color" && !focus && n !== hover && n !== cursor ? sorted(n) : null
      if (ps) { g.imageSmoothingEnabled = false; g.drawImage(ps, l, t, w, h); g.imageSmoothingEnabled = true } else g.drawImage(n.img, l, t, w, h)
    }
    else {
      g.fillStyle = "#f2f2f2"; g.fillRect(l, t, w, h); g.fillStyle = "#000"
      if (n.kind === "audio") { const r = rng(n.seed), m = 17; for (let i = 0; i < m; i++) { const bh = h * (.1 + .6 * r() * Math.sin(Math.PI * (i + 1) / (m + 1))); g.fillRect(l + w * .1 + i * w * .8 / m, y - bh / 2, Math.max(1, w * .8 / m * .5), bh) } }
      else if (w > 44) words(n.title, x, y, w - 8, clamp(w * .12, 7, 22))
      else for (let i = 0; i < 4; i++) g.fillRect(l + w * .18, t + h * (.25 + i * .15), w * (i === 3 ? .4 : .64), 1)
    }
    if (n.kind === "video" && w > 14) { const s = clamp(w * .13, 4, 14); g.fillStyle = "#fff"; g.fillRect(l, t + h - s * 2, s * 2, s * 2); g.fillStyle = "#000"; g.beginPath(); g.moveTo(l + s * .6, t + h - s * 1.55); g.lineTo(l + s * 1.55, t + h - s); g.lineTo(l + s * .6, t + h - s * .45); g.fill() }
    if (n === cursor && n !== focus) { g.fillStyle = "#000"; g.fillRect(l, t + h + 3, w, 3) }
  }
  function words(s, x, y, w, fs) {
    g.font = `${fs}px "Golos Text",system-ui,sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"
    const rows = [""]
    s.split(" ").forEach(word => { const t = (rows[rows.length - 1] + " " + word).trim(); if (g.measureText(t).width > w && rows[rows.length - 1]) rows.push(word); else rows[rows.length - 1] = t })
    rows.forEach((r, i) => g.fillText(r, x, y + (i - (rows.length - 1) / 2) * fs * 1.2, w))
  }

  // ---------- открытый объект ----------
  function frame() {
    const narrow = W < 700, info = narrow ? 128 : 136
    const maxW = narrow ? W * .78 : Math.min(W * .44, 720), maxH = Math.max(120, (H - info) * (narrow ? .6 : .72))
    const a = focus.kind === "audio" ? (narrow ? 1.5 : 2) : focus.a
    const w = Math.min(maxW, maxH * a), h = w / a, cw = Math.max(w, Math.min(narrow ? W * .84 : 360, W - 24))
    const top = Math.max(8, (H - 44 - h - info) / 2)
    frect = { x: W / 2, y: top + h / 2, w, h, top, cw, info }
    // соседи занимают клетки вокруг, самые похожие ближе всего
    const cell = clamp(Math.min(W, H) * .15, 54, 128), gap = cell * .12, step = cell + gap
    const cols = Math.max(1, Math.floor((W - 8) / step)), rows = Math.max(1, Math.floor((H - 52) / step))
    const ox = (W - cols * step) / 2 + step / 2, oy = 4 + (H - 52 - rows * step) / 2 + step / 2
    const hole = (x, y) => Math.abs(x - W / 2) < cw / 2 + cell / 2 + 4 && y > top - cell / 2 - 4 && y < top + h + info + cell / 2
    const free = []
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = ox + i * step, y = oy + j * step; if (!hole(x, y)) free.push([x, y, cell, Math.hypot((x - W / 2) / W, (y - (top + h / 2)) / H)]) }
    free.sort((p, q) => p[3] - q[3])
    const ranked = N.filter(n => n !== focus).map(n => [NEAR.score(focus, n), n]).sort((p, q) => p[0] - q[0])
    near = ranked.slice(0, Math.min(free.length, narrow ? 18 : 22)).map(x => x[1])
    const r = rng(focus.seed)
    slots = new Map(near.map((n, i) => [n, [free[i][0] + (r() - .5) * gap, free[i][1] + (r() - .5) * gap, cell * (1 - i / near.length * .22)]]))
    Object.assign(card.style, { left: (W - cw) / 2 + "px", top: top + "px", width: cw + "px" })
    card.style.setProperty("--mw", w + "px"); card.style.setProperty("--mh", h + "px")
  }

  function stopMedia() { const vv = $("video", card); if (vv) { vv.pause(); vv.removeAttribute("src"); vv.load() } SND.stop("near") }

  function open(n) {
    stopMedia(); focus = n; cursor = null; hover = null; hubOn = null
    card.className = "near-card"; card.hidden = false
    frame()
    const media = n.kind === "video" ? `<video controls playsinline preload="metadata" poster="${n.thumb || ""}" src="${n.media}"></video>`
      : n.kind === "audio" ? `<button class="near-snd" aria-label="Слушать"><span class="ic">${IC.play}</span><canvas class="viz" aria-hidden="true"></canvas><span class="t"></span></button>`
        : n.full ? `<button class="near-img" aria-label="Развернуть"><img src="${n.thumb}" alt="${esc(n.title)}"></button>`
          : `<div class="near-txt">${esc(n.text || n.title)}</div>`
    card.innerHTML = `<div class="near-media">${media}</div>
      <div class="near-info"><div class="near-line"><b>${esc(n.title)}</b><button class="near-x" aria-label="Закрыть">${IC.x}</button></div>
      <span>${esc(n.date || "")}${n.check ? " · на проверке" : ""}</span>${n.text && (n.full || n.media) ? `<p>${esc(n.text)}</p>` : ""}<a href="${n.href}">${n.go} →</a></div>`
    $(".near-x", card).onclick = close
    const im = $(".near-img", card)
    if (im) {
      const big = new Image(); big.onload = () => { if (focus === n && im.isConnected) $("img", im).src = n.full }; big.src = n.full
      im.onclick = () => { const on = card.classList.toggle("big"); im.setAttribute("aria-label", on ? "Свернуть" : "Развернуть") }
    }
    const snd = $(".near-snd", card)
    if (snd) {
      const stopViz = viz($("canvas", snd), "#000"), t = $(".t", snd), ic = $(".ic", snd)
      const tr = fileTrack("near", n.media, 0, (at, on) => { if (!snd.isConnected) { stopViz(); tr.kill(); return } ic.innerHTML = on ? IC.pause : IC.play; snd.setAttribute("aria-label", on ? "Пауза" : "Слушать"); t.textContent = at ? fmt(at) : "" })
      const [, fr] = n.media.split("#t="), [a0, a1] = (fr || "").split(",").map(Number)
      tr.dur = a1 ? a1 - (a0 || 0) : 3600; tr.fixed = !!a1
      snd.onclick = () => tr.toggle()
    }
    live.textContent = n.title
    address(); move()
  }
  function close() {
    if (!focus) return
    stopMedia(); const was = focus
    focus = null; near = []; slots.clear(); card.hidden = true; card.className = "near-card"; card.innerHTML = ""
    cursor = was; address(); move(); cv.focus({ preventScroll: true })
  }
  const address = () => history.replaceState(null, "", (home ? "#/" : "#/near") + (focus || cur() !== DEF ? "?" + new URLSearchParams({ ...(cur() !== DEF ? { m: cur() } : {}), ...(focus ? { i: focus.key } : {}) }) : ""))

  // слои: страница layers.js целиком, без копирования; её очистку (onLeave) забираем себе, чтобы снять при смене режима
  let layOff = null
  function mountLayers() {
    if (layOff) return
    const wrap = document.createElement("div"); wrap.className = "near-lay"; box.append(wrap)
    const n = cleanup.length; PAGES.layers(wrap); const own = cleanup.splice(n)
    $('.lay-modes button[data-m="1"]', wrap)?.click() // сразу разнести
    box.classList.add("lay-on")
    layOff = () => { own.forEach(f => { try { f() } catch (e) {} }); wrap.remove(); box.classList.remove("lay-on"); layOff = null }
  }
  const paintModes = () => {
    $$(".near-modes button[data-m]", box).forEach(b => b.setAttribute("aria-pressed", b.dataset.m === mode))
    $(".near-side", box).hidden = mode !== "map"; $(".lbtn", box).setAttribute("aria-pressed", layersOn); $(".nbtn", box).setAttribute("aria-pressed", narr >= 0)
  }
  function setMode(m) {
    if (layOff) layOff(); layersOn = false
    if (narr >= 0) { narr = -1; $(".near-narr", box).hidden = true }
    mode = m; paintModes()
    if (focus) close()
    hubOn = null; cursor = null; relayout(); fit(); address(); move(900)
  }
  $$(".near-modes button[data-m]", box).forEach(b => b.onclick = () => setMode(b.dataset.m))
  $(".lbtn", box).onclick = () => {
    if (layersOn) { if (layOff) layOff(); layersOn = false } else { if (mode !== "map") return; if (focus) close(); if (narr >= 0) endNarr(); layersOn = true; mountLayers() }
    paintModes(); address(); sAt = 0; steerSound()
  }


  // ---------- звук по месту: на карте тихо подмешивается ближайший к центру экрана ----------
  const SNDS = N.filter(n => n.kind === "audio" && SOUNDS.some(s => s.src === n.media))
  let sCur = null, sAt = 0
  function steerSound() {
    const now = performance.now(); if (now - sAt < 250 && !dur) return; sAt = now
    if (mode !== "map" || layersOn || focus || !SNDS.length) { sCur = null; AMBIENT.steer(null); return }
    const sc = n => Math.hypot(n.pos.map[0] - cam.x, n.pos.map[1] - cam.y) * (n.rough ? 1.6 : 1)
    let best = null, bd = 1e9; for (const n of SNDS) { const d = sc(n); if (d < bd) { bd = d; best = n } }
    if (sCur && best !== sCur && sc(sCur) < bd * 1.2) best = sCur // не дёргаться на границе
    sCur = best
    AMBIENT.steer(sCur.media, sCur.rough ? .5 : 1)
  }

  // ---------- рассказ: глава за главой по местам района, камера летит к месту ----------
  const CH = PLACES.filter(p => p.id !== "all" && N.some(n => n.about[0] === p.id)), pan = $(".near-narr", box)
  function showChapter(i) {
    narr = i; const p = CH[i], d = placeData(p), v = d.voices.find(x => x.quote)
    const names = Object.keys(p.names).map(Number).sort((a, b) => a - b).map(k => ERAS[k].y + ": " + p.names[k])
    $(".nt", pan).innerHTML = `<b>${esc(p.name)}</b> <span>${i + 1} / ${CH.length}</span>${names.length > 1 ? `<p>${names.map(esc).join(" → ")}</p>` : ""}${v ? `<p>«${esc(v.quote)}» — ${esc(v.who.name)}</p>` : ""}`
    pan.hidden = false; hubOn = null; pickHub(p.id); paintModes()
  }
  function endNarr() {
    narr = -1; pan.hidden = true
    if (hubOn) { hubOn = null; move(); fit(); draw() }
    paintModes()
  }
  $(".nbtn", box).onclick = () => {
    if (narr >= 0) return endNarr()
    if (mode !== "map") return
    if (layersOn) { if (layOff) layOff(); layersOn = false }
    if (focus) close()
    showChapter(0)
  }
  $(".np", pan).onclick = () => showChapter(Math.max(0, narr - 1))
  $(".nx", pan).onclick = () => narr + 1 < CH.length ? showChapter(narr + 1) : endNarr()

  // ---------- мышь и палец ----------
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  function hit([x, y], pad = 0) {
    const pool = focus ? near : N
    let best = null, bd = 1e9
    for (const n of pool) { if (!n.r) continue; const [cx, cy, w, h] = n.r, dx = Math.abs(x - cx), dy = Math.abs(y - cy); if (dx <= w / 2 + pad && dy <= h / 2 + pad && Math.hypot(dx, dy) <= bd) { bd = Math.hypot(dx, dy); best = n } }
    return best
  }
  const hubAt = ([x, y]) => mode === "map" && !focus ? hubs.find(h => Math.hypot(x - sx(h.x), y - sy(h.y)) < Math.max(18, 20 * cam.k)) : mode === "links" && !focus ? hubs.find(h => { const dx = x - sx(h.x), dy = y - sy(h.y); if (Math.hypot(dx, dy) < Math.max(18, 20 * cam.k)) return true; const r = Math.hypot(wx(x), wy(y)), a = Math.atan2(wy(y), wx(x)); return r > 60 && r < 200 && Math.abs(Math.atan2(Math.sin(a - h.a), Math.cos(a - h.a))) * r < Math.max(18, 14 / cam.k) }) : null
  function pickHub(id) {
    hubOn = hubOn === id ? null : id
    if (hubOn) {
      const pts = N.filter(n => n.about.includes(hubOn) && n.about[0] === hubOn).map(n => n.pos[mode]).concat(hubs.filter(h => h.id === hubOn).map(h => [h.x, h.y]))
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs) - S, x1 = Math.max(...xs) + S, y0 = Math.min(...ys) - S, y1 = Math.max(...ys) + S
      move(); cam = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k: Math.min(W / (x1 - x0), (H - 60) / (y1 - y0), fitK * 4) }
      live.textContent = NEAR.SHORT[hubOn]
    } else { move(); fit() }
    draw()
  }

  const P = new Map(); let start = null, dragged = false, pd = 0
  cv.addEventListener("pointerdown", e => {
    cv.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e))
    if (P.size === 1) { start = at(e); dragged = false }
    pd = 0; cv.focus({ preventScroll: true })
  })
  cv.addEventListener("pointermove", e => {
    const p = at(e), q = P.get(e.pointerId)
    if (!q) {
      if (e.pointerType !== "mouse") return
      const h = hit(p), over = h || hubAt(p)
      cv.style.cursor = over ? "pointer" : focus ? "default" : "grab"
      if (h !== hover) { hover = h; if (h) cursor = null; draw() }
      return
    }
    P.set(e.pointerId, p)
    if (P.size === 2) {
      const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (pd && !focus) zoom(d / pd, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
      pd = d; dragged = true; return
    }
    if (!dragged && Math.hypot(p[0] - start[0], p[1] - start[1]) < 7) return
    dragged = true; hover = null
    if (focus) return
    cv.style.cursor = "grabbing"; cam.x -= (p[0] - q[0]) / cam.k; cam.y -= (p[1] - q[1]) / cam.k; clampCam(); dur = 0; draw()
  })
  const up = e => {
    const had = P.delete(e.pointerId); pd = 0
    if (!had || P.size || dragged || e.type === "pointercancel") return
    const p = at(e), n = hit(p, e.pointerType === "mouse" ? 0 : 6)
    if (n) return open(n)
    if (focus) return close()
    const h = hubAt(p)
    if (h) return pickHub(h.id)
    if (hubOn) pickHub(hubOn)
  }
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up)
  cv.addEventListener("pointerleave", () => { if (hover) { hover = null; draw() } })
  cv.addEventListener("wheel", e => {
    e.preventDefault(); if (focus) return
    const [x, y] = at(e); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .0018)), x, y)
  }, { passive: false })
  cv.addEventListener("dblclick", e => { if (!focus && !hit(at(e)) && !hubAt(at(e))) { move(); fit(); draw() } })

  // ---------- клавиатура ----------
  const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
  function step(d) {
    const pool = focus ? near : N
    const from = cursor?.r || (focus ? focus.r : [W / 2, H / 2])
    let best = null, bs = 1e9
    for (const n of pool) {
      if (n === cursor) continue
      const dx = n.r[0] - from[0], dy = n.r[1] - from[1], along = dx * d[0] + dy * d[1], across = Math.abs(dx * d[1] - dy * d[0])
      if (along <= 1 && cursor) continue
      const s = cursor ? along + across * 2.2 : Math.hypot(dx, dy)
      if (s < bs) { bs = s; best = n }
    }
    if (!best) return
    cursor = best; hover = null; live.textContent = best.title
    if (!focus) { const [x, y] = best.r; if (x < 40 || x > W - 40 || y < 40 || y > H - 70) { move(300); cam.x = best.pos[mode][0]; cam.y = best.pos[mode][1] } }
    draw()
  }
  const key = e => {
    if (e.metaKey || e.ctrlKey || e.altKey || $("#sheet").open) return
    if (e.key === "Escape" && focus) { e.preventDefault(); if (card.classList.contains("big")) card.classList.remove("big"); else close(); return }
    const el = document.activeElement
    if (el !== cv && el !== v && el !== document.body) return
    if (DIR[e.key]) { e.preventDefault(); step(DIR[e.key]) }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (cursor) open(cursor); else if (focus) $(".near-snd,.near-img", card)?.click() }
    else if ((e.key === "+" || e.key === "=") && !focus) zoom(1.3)
    else if (e.key === "-" && !focus) zoom(1 / 1.3)
    else if (e.key === "0" && !focus) { hubOn = null; move(); fit() }
    else if (e.key === "Escape" && hubOn) pickHub(hubOn)
    else if (MODES[+e.key - 1]) setMode(MODES[+e.key - 1][0])
  }
  addEventListener("keydown", key)

  // ---------- размер, миниатюры ----------
  const ro = new ResizeObserver(() => {
    const w = box.clientWidth, h = box.clientHeight
    if (!w || !h || (w === W && h === H && dpr === devicePixelRatio)) return
    const first = !W
    W = w; H = h; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr
    relayout(); fit(); dur = 0
    if (focus) frame()
    if (first) {
      paintModes(); if (layersOn) mountLayers()
      const n = N.find(n => n.key === Q.get("i")); if (n) open(n)
    }
    draw()
  })
  N.forEach(n => { n.r = null; n.from = null })
  ro.observe(box)

  let loading = 0
  N.forEach(n => {
    if (!n.thumb) return
    const ready = () => { n.a = img.naturalWidth / img.naturalHeight; n.img = img; if (!n.sig) NEAR.sign(n); if (!--loading && !dead && mode === "color" && W) { relayout(); if (!focus) { fit(); move() } else frame() } else draw() }
    const img = new Image(); loading++; img.decoding = "async"; img.onload = ready; img.onerror = () => loading--; img.src = n.thumb
  })

  onLeave(() => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener("keydown", key); AMBIENT.steer(null); if (layOff) layOff(); stopMedia(); card.innerHTML = "" })
}
PAGES.near = v => nearPage(v, false)
PAGES[""] = v => {
  // старые ссылки на карту мест вели на главную
  const place = new URLSearchParams(location.hash.split("?")[1] || "").get("place")
  if (place) return location.replace("#/overview?place=" + encodeURIComponent(place))
  nearPage(v, true)
}

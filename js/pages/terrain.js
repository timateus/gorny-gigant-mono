// «Рельеф»: район на склоне. Свой WebGL2 для поверхности, поверх неё линии и точки архива на 2D-полотне.
// Высоты: js/terrain-data.js (Mapterhorn через сохранение Minecraft; вне его сглажено). Без библиотек.
PAGES.terrain = v => {
  const TX = TERRAIN, NX = TX.nx, NY = TX.ny, MW = 1000, MH = 1018, PXM = 3.37, EX = 1.8
  const HOME = { x: 470, z: 480, d: 1900, az: 0, tilt: 55 }
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
  const hm = new Float32Array(NX * NY); { const u = new Uint16Array(b64(TX.src).buffer); for (let i = 0; i < hm.length; i++) hm[i] = TX.min + u[i] / 10 }
  const hAt = (x, z) => { // метры
    const fx = clamp(x / MW * NX - .5, 0, NX - 1.001), fz = clamp(z / MH * NY - .5, 0, NY - 1.001), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j
    return (hm[j * NX + i] * (1 - a) + hm[j * NX + i + 1] * a) * (1 - b) + (hm[(j + 1) * NX + i] * (1 - a) + hm[(j + 1) * NX + i + 1] * a) * b
  }
  const yAt = (x, z) => hAt(x, z) / PXM * EX

  const GR = GROUPS, DASH = [[], [9, 5], [2, 4], [9, 4, 2, 4]]
  v.innerHTML = `<div class="trn">
    <canvas class="trn-gl" aria-hidden="true"></canvas><canvas class="trn-cv" tabindex="0" role="application" aria-label="Рельеф района. Стрелки двигают, плюс и минус приближают, Q и E поворачивают, Page Up и Page Down наклоняют, T смотрит сверху, Home возвращает."></canvas>
    <ul class="trn-list">${PLACES.filter(p => p.id !== "all").map(p => `<li><button data-p="${p.id}">${esc(p.name)}</button></li>`).join("")}</ul>
    <div class="trn-card" hidden></div>
    <div class="trn-bar"><div><button data-a="top" aria-pressed="false">сверху</button><button data-a="in" aria-label="Приблизить">+</button><button data-a="out" aria-label="Отдалить">−</button></div>
    <div>${GR.map((g, i) => `<button data-g="${i}" aria-pressed="true" aria-label="${esc(g.name)}">${esc(g.name)}</button>`).join("")}<button data-s="1" aria-pressed="true">звуки</button></div></div>
    <p class="trn-at">© OpenStreetMap · Elevation: Mapterhorn</p><p class="sr" aria-live="polite"></p></div>`
  const box = $(".trn", v), glc = $(".trn-gl", box), cv = $(".trn-cv", box), g2 = cv.getContext("2d"), card = $(".trn-card", box), live = $("p.sr", box)
  const vis = { g: GR.map(() => true), s: true }
  let cam = { ...HOME }, goal = null, dirty = true, raf = 0, dead = false, W = 0, H = 0, dpr = 1, sel = null, hov = null, pts = [], VP = new Float64Array(16), flat = false

  // ---------- линии, подогнанные к рельефу ----------
  const drape = (arr, step = 10, lift = .5) => { // arr: плоский [x,y,x,y...] в координатах карты
    const o = []
    for (let i = 0; i < arr.length; i += 2) {
      const x = arr[i], z = arr[i + 1]
      if (i) { const px = arr[i - 2], pz = arr[i - 1], n = Math.ceil(Math.hypot(x - px, z - pz) / step); for (let k = 1; k < n; k++) { const a = px + (x - px) * k / n, b = pz + (z - pz) * k / n; o.push(a, yAt(a, b) + lift, b) } }
      o.push(x, yAt(x, z) + lift, z)
    }
    return Float32Array.from(o)
  }
  const roads = [0, 1, 2].map(c => GEO.roads.filter(r => r[0] === c).map(r => drape(r[1])))
  const streams = GEO.streams.map(a => drape(a))
  const houses = []; for (let i = 0; i < GEO.b.length; i += 4) { const x = GEO.b[i], z = GEO.b[i + 1], w = GEO.b[i + 2], h = GEO.b[i + 3]; houses.push(drape([x, z, x + w, z, x + w, z + h, x, z + h, x, z], 99, .4)) }
  const routes = GR.map(g => drape(g.path.flat(), 10, 1))
  const snds = SOUNDS.map(s => [s.at[0], yAt(...s.at) + 1, s.at[1]])
  const pls = PLACES.filter(p => p.id !== "all").map(p => ({ p, w: [p.at[0], yAt(...p.at) + 1.5, p.at[1]] }))

  // ---------- камера ----------
  const rad = Math.PI / 180, FOV = 30 * rad
  function mats() {
    const ty = yAt(cam.x, cam.z), t = cam.tilt * rad, a = cam.az * rad
    const ex = cam.x + Math.sin(a) * Math.cos(t) * cam.d, ey = ty + Math.sin(t) * cam.d, ez = cam.z + Math.cos(a) * Math.cos(t) * cam.d
    let fx = cam.x - ex, fy = ty - ey, fz = cam.z - ez, l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l
    let rx = -fz, ry = 0, rz = fx; l = Math.hypot(rx, rz); rx /= l; rz /= l
    const ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx
    const f = 1 / Math.tan(FOV / 2), asp = W / H || 1, n = cam.d * .05, fa = cam.d * 6, A = (fa + n) / (n - fa), B = 2 * fa * n / (n - fa)
    // view
    const V = [rx, ux, -fx, 0, ry, uy, -fy, 0, rz, uz, -fz, 0, -(rx * ex + ry * ey + rz * ez), -(ux * ex + uy * ey + uz * ez), fx * ex + fy * ey + fz * ez, 1]
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, A, -1, 0, 0, B, 0], M = new Float64Array(16)
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + r] * V[c * 4 + k]; M[c * 4 + r] = s }
    VP = M; return { ty, scale: 2 * cam.d * Math.tan(FOV / 2) / H }
  }
  const pr = (x, y, z) => { const m = VP, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w <= 0) return null; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / w * W / 2 + W / 2, H / 2 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * H / 2] }

  // ---------- WebGL2 ----------
  let gl = null, prog, nIdx = 0, uVP
  try {
    gl = glc.getContext("webgl2", { antialias: true, alpha: false }); if (!gl) throw 0
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o }
    prog = gl.createProgram()
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, `#version 300 es
in vec3 p; in vec3 n; in float h; in vec2 q; in float m; uniform mat4 vp; out vec3 vn; out float vh; out vec2 vq; out float vm;
void main(){ vn=n; vh=h; vq=q; vm=m; gl_Position=vp*vec4(p,1.0); }`))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; in vec3 vn; in float vh; in vec2 vq; in float vm; out vec4 o;
void main(){
  vec3 L=normalize(vec3(-.6,.7,-.5)); float d=dot(normalize(vn),L)-L.y;
  float s=clamp(.9+d*2.2,.62,1.);
  float hh=vh/10.; float w=fwidth(hh); float f=abs(fract(hh-.5)-.5);
  float fade=(1.-smoothstep(.3,.6,w))*smoothstep(.55,1.,vm);
  float ln=(1.-smoothstep(w*.6,w*1.6,f))*fade;
  float hi=abs(fract(hh/5.-.5)-.5)/ (w/5.); float li=(1.-smoothstep(.4,1.3,hi))*fade;
  float c=s-.1*clamp(vh/200.,0.,1.)-.2*ln-.28*li;
  vec2 e=min(vq,1.-vq); float edge=smoothstep(0.,.07,min(e.x,e.y));
  o=vec4(vec3(mix(1.,c,edge)),1.);
}`))
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog))
    uVP = gl.getUniformLocation(prog, "vp")
    const vx = [], ix = [], A = 2.2, MSK = b64(TX.msk)
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = (i + .5) * MW / NX, z = (j + .5) * MH / NY, h = hm[j * NX + i]
      const dx = (hm[j * NX + Math.min(i + 1, NX - 1)] - hm[j * NX + Math.max(i - 1, 0)]) / PXM * EX / ((Math.min(i + 1, NX - 1) - Math.max(i - 1, 0)) * MW / NX)
      const dz = (hm[Math.min(j + 1, NY - 1) * NX + i] - hm[Math.max(j - 1, 0) * NX + i]) / PXM * EX / ((Math.min(j + 1, NY - 1) - Math.max(j - 1, 0)) * MH / NY)
      vx.push(x, h / PXM * EX, z, -dx * A, 1, -dz * A, h, i / (NX - 1), j / (NY - 1), MSK[j * NX + i])
    }
    for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; ix.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1) }
    nIdx = ix.length
    gl.bindVertexArray(gl.createVertexArray())
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vx), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW)
    ;[["p", 3, 0], ["n", 3, 3], ["h", 1, 6], ["q", 2, 7], ["m", 1, 9]].forEach(([nm, sz, off]) => { const l = gl.getAttribLocation(prog, nm); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, sz, gl.FLOAT, false, 40, off * 4) })
  } catch (e) { gl = null }

  // запасной вариант без WebGL: тот же рельеф, сверху, светотенью на 2D
  let shade = null
  if (!gl) {
    flat = true; glc.hidden = true; cam.tilt = 89.9; HOME.tilt = 89.9; $("[data-a=top]", box).hidden = true
    const oc = document.createElement("canvas"); oc.width = NX; oc.height = NY; const oc2 = oc.getContext("2d"), im = oc2.createImageData(NX, NY)
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const dx = hm[j * NX + Math.min(i + 1, NX - 1)] - hm[j * NX + Math.max(i - 1, 0)], dz = hm[Math.min(j + 1, NY - 1) * NX + i] - hm[Math.max(j - 1, 0) * NX + i]
      const c = clamp(244 + (dx * .6 + dz * .5) * -3.2, 190, 255), k = (j * NX + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = c; im.data[k + 3] = 255
    }
    oc2.putImageData(im, 0, 0); shade = oc
  }

  // ---------- отрисовка ----------
  function draw() {
    dirty = false
    const { ty } = mats()
    if (gl) {
      gl.viewport(0, 0, glc.width, glc.height); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST)
      gl.useProgram(prog); gl.uniformMatrix4fv(uVP, false, new Float32Array(VP)); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_INT, 0)
    }
    const c = g2; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = c.lineCap = "round"
    if (shade) { const a = pr(0, 0, 0), b = pr(MW, 0, 0), d = pr(0, 0, MH); if (a && b && d) { c.save(); c.setTransform(dpr * (b[0] - a[0]) / NX, dpr * (b[1] - a[1]) / NX, dpr * (d[0] - a[0]) / NY, dpr * (d[1] - a[1]) / NY, dpr * a[0], dpr * a[1]); c.imageSmoothingEnabled = true; c.drawImage(shade, 0, 0); c.restore() } }
    const line = (arr, close) => { let on = false; for (let i = 0; i < arr.length; i += 3) { const p = pr(arr[i], arr[i + 1], arr[i + 2]); if (!p) { on = false; continue } on ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); on = true } }
    const k = clamp(1500 / cam.d, .6, 2.4) // толщина растёт с приближением
    c.strokeStyle = "#7a7a7a"; c.lineWidth = .8 * k; c.setLineDash([]); c.beginPath(); streams.forEach(a => line(a)); c.stroke()
    ;[[2, .5, "#bdbdbd"], [1, .8, "#a0a0a0"], [0, 1.4, "#777"]].forEach(([cl, w, col]) => { c.strokeStyle = col; c.lineWidth = w * k; c.beginPath(); roads[cl].forEach(a => line(a)); c.stroke() })
    c.strokeStyle = "#999"; c.lineWidth = .6; c.beginPath(); houses.forEach(a => line(a)); c.stroke()
    GR.forEach((g, i) => { if (!vis.g[i]) return; c.strokeStyle = "#000"; c.lineWidth = 1.6 * Math.min(k, 1.6); c.setLineDash(DASH[i % 4].map(x => x * Math.min(k, 1.6))); c.beginPath(); line(routes[i]); c.stroke() })
    c.setLineDash([])
    if (vis.s) { c.strokeStyle = "#000"; c.fillStyle = "#fff"; c.lineWidth = 1; snds.forEach(s => { const p = pr(...s); if (!p) return; c.beginPath(); c.arc(p[0], p[1], 3, 0, 7); c.fill(); c.stroke() }) }
    pts = []
    pls.forEach(o => { const p = pr(...o.w); if (!p) return; pts.push({ o, x: p[0], y: p[1] }) })
    pts.forEach(({ o, x, y }) => { const on = sel === o.p.id || hov === o.p.id; const r = on ? 5.5 : 4; c.fillStyle = "#000"; c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.rect(x - r, y - r, r * 2, r * 2); c.stroke(); c.fill() })
    const lab = pts.find(q => q.o.p.id === (hov || sel)); if (lab) { c.font = "500 13px Golos Text,system-ui,sans-serif"; c.textBaseline = "middle"; const t = lab.o.p.name, w = c.measureText(t).width; c.fillStyle = "rgba(255,255,255,.9)"; c.fillRect(lab.x + 10, lab.y - 11, w + 8, 22); c.fillStyle = "#000"; c.fillText(t, lab.x + 14, lab.y) }
    box.classList.toggle("is-top", cam.tilt > 85); const tb = $("[data-a=top]", box); tb.setAttribute("aria-pressed", cam.tilt > 85)
  }
  const frame = () => {
    raf = 0; if (dead) return
    if (goal) { // плавный перелёт
      const e = 1 - Math.pow(1 - .16, 1); let done = true
      for (const k of ["x", "z", "d", "az", "tilt"]) { const dv = goal[k] - cam[k], eps = k === "d" ? 2 : k === "x" || k === "z" ? .4 : .08; if (Math.abs(dv) > eps) { cam[k] += dv * e; done = false } else cam[k] = goal[k] }
      if (done) goal = null; dirty = true
    }
    if (dirty) draw()
    if (goal || dirty) raf = requestAnimationFrame(frame)
  }
  const kick = () => { dirty = true; if (!raf) raf = requestAnimationFrame(frame) }
  const clampCam = () => { cam.x = clamp(cam.x, 0, MW); cam.z = clamp(cam.z, 0, MH); cam.d = clamp(cam.d, 220, 3400); cam.tilt = clamp(cam.tilt, flat ? 89.9 : 22, 89.9); cam.az = ((cam.az % 360) + 540) % 360 - 180 }
  const go = (g, now) => { goal = { ...cam, ...g }; if (reduce || now) { Object.assign(cam, goal); goal = null; clampCam() } else { goal.tilt = clamp(goal.tilt, flat ? 89.9 : 22, 89.9); goal.d = clamp(goal.d, 220, 3400); if (Math.abs(goal.az - cam.az) > 180) goal.az += goal.az < cam.az ? 360 : -360 } kick() }
  function size() { const r = cv.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(devicePixelRatio || 1, 2); for (const e of [cv, glc]) { e.width = Math.round(W * dpr); e.height = Math.round(H * dpr) } kick() }
  const ro = new ResizeObserver(size); ro.observe(cv)

  // ---------- управление ----------
  const view = () => { const t = mats(); return t }
  const panBy = (dx, dy) => { const { scale } = view(), a = cam.az * rad, st = Math.sin(cam.tilt * rad); cam.x -= Math.cos(a) * dx * scale; cam.z += Math.sin(a) * dx * scale; cam.x += -Math.sin(a) * dy * scale / st; cam.z += -Math.cos(a) * dy * scale / st; clampCam(); goal = null; kick() }
  const zoomBy = f => { cam.d *= f; clampCam(); goal = null; kick() }
  const touches = new Map(); let drag = null, moved = 0
  const pickAt = (x, y) => { let b = null, bd = 16 * 16; pts.forEach(q => { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; b = q.o.p.id } }); return b }
  cv.addEventListener("pointerdown", e => {
    cv.setPointerCapture(e.pointerId); touches.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); moved = 0
    drag = { rot: e.button === 2 || e.ctrlKey || e.shiftKey, x: e.offsetX, y: e.offsetY }
    if (touches.size === 2) { const [a, b] = [...touches.values()]; drag = { pinch: true, d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 } }
  })
  cv.addEventListener("pointermove", e => {
    const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
    if (!touches.has(e.pointerId)) { const h = e.pointerType === "mouse" ? pickAt(x, y) : null; if (h !== hov) { hov = h; cv.style.cursor = h ? "pointer" : ""; kick() } return }
    touches.set(e.pointerId, { x, y })
    if (drag?.pinch && touches.size === 2) {
      const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2
      zoomBy(drag.d / (d || 1)); if (!flat) cam.az -= (ang - drag.ang) / rad; panBy(cx - drag.cx, cy - drag.cy); Object.assign(drag, { d, ang, cx, cy }); moved = 9; return
    }
    if (!drag || touches.size > 1) return
    const dx = x - drag.x, dy = y - drag.y; moved += Math.abs(dx) + Math.abs(dy); drag.x = x; drag.y = y
    if (drag.rot && !flat) { cam.az -= dx * .35; cam.tilt -= dy * .3; clampCam(); goal = null; kick() } else if (moved > 3) panBy(dx, dy)
  })
  const up = e => {
    const was = touches.has(e.pointerId); touches.delete(e.pointerId)
    if (was && moved <= 4 && touches.size === 0 && !drag?.pinch) { const r = cv.getBoundingClientRect(), h = pickAt(e.clientX - r.left, e.clientY - r.top); if (h) select(h, true); else if (sel) select(null) }
    if (touches.size === 0) drag = null
  }
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up); cv.addEventListener("contextmenu", e => e.preventDefault())
  cv.addEventListener("wheel", e => { e.preventDefault(); zoomBy(Math.exp(e.deltaY * (e.ctrlKey ? .01 : .0014))) }, { passive: false })
  cv.addEventListener("keydown", e => {
    const s = 60, K = { ArrowLeft: () => panBy(s, 0), ArrowRight: () => panBy(-s, 0), ArrowUp: () => panBy(0, s), ArrowDown: () => panBy(0, -s), "+": () => zoomBy(.8), "=": () => zoomBy(.8), "-": () => zoomBy(1.25), "_": () => zoomBy(1.25),
      q: () => !flat && go({ az: cam.az + 20 }), e: () => !flat && go({ az: cam.az - 20 }), PageUp: () => !flat && go({ tilt: cam.tilt + 12 }), PageDown: () => !flat && go({ tilt: cam.tilt - 12 }), t: () => toggleTop(), Home: () => go(HOME), 0: () => go(HOME), Escape: () => select(null) }
    const f = K[e.key]; if (f) { e.preventDefault(); f() }
  })

  // ---------- кнопки, список, карточка ----------
  let lastTilt = 55
  const toggleTop = () => { if (flat) return; if (cam.tilt > 85) go({ tilt: lastTilt, az: cam.az }); else { lastTilt = cam.tilt; go({ tilt: 89.9, az: 0 }) } }
  box.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return
    if (b.dataset.a === "top") toggleTop()
    else if (b.dataset.a === "in") zoomBy(.75); else if (b.dataset.a === "out") zoomBy(1.33)
    else if (b.dataset.g != null) { const i = +b.dataset.g; vis.g[i] = !vis.g[i]; b.setAttribute("aria-pressed", vis.g[i]); kick() }
    else if (b.dataset.s) { vis.s = !vis.s; b.setAttribute("aria-pressed", vis.s); kick() }
    else if (b.dataset.p) select(b.dataset.p, true)
  })
  function select(id, fly) {
    sel = id; $$(".trn-list button", box).forEach(b => b.setAttribute("aria-pressed", b.dataset.p === id))
    if (!id) { card.hidden = true; kick(); return }
    const p = placeById(id), d = placeData(p), pic = placePic(p), n = d.items.length
    card.hidden = false
    card.innerHTML = `${pic ? `<img src="${esc(pic)}" alt="" loading="lazy">` : ""}<div><b>${esc(p.name)}</b><span>${esc(p.kind)}</span><a href="#/archive?place=${esc(id)}">Материалы${n ? " · " + n : ""}</a></div>`
    live.textContent = p.name + ", " + p.kind
    if (fly) go({ x: p.at[0], z: p.at[1], d: Math.min(cam.d, 900) })
    kick()
  }
  onLeave(() => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); if (gl) gl.getExtension("WEBGL_lose_context")?.loseContext() })
  size()
  const Q = new URLSearchParams(location.hash.split("?")[1] || ""); if (placeById(Q.get("place"))) select(Q.get("place"), true)
  if (!gl) toast("Рельеф без 3D: вид сверху")
}

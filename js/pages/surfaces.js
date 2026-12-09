// пиксель-сортировка: в покое пиксели каждого столбца стоят по яркости, под курсором разъезжаются по своим местам
function pixelSort() {
  const cache = new Map(), live = new Set(), MS = 700
  let raf = 0, last = 0, touch = false, held = null
  function prepare(img, n) {
    const key = img.src + " " + n
    if (cache.has(key)) return cache.get(key)
    const c = document.createElement("canvas"); c.width = c.height = n
    const g = c.getContext("2d", { willReadFrequently: true }), m = Math.min(img.naturalWidth, img.naturalHeight)
    g.drawImage(img, (img.naturalWidth - m) / 2, (img.naturalHeight - m) / 2, m, m, 0, 0, n, n) // кадр как у object-fit:cover
    const rgba = g.getImageData(0, 0, n, n).data, src = new Uint32Array(rgba.buffer), from = new Uint16Array(n * n)
    const lum = new Uint8Array(n), at = new Uint16Array(256)
    for (let x = 0; x < n; x++) { // сортировка подсчётом: from[пиксель] = его строка в отсортированном столбце
      at.fill(0)
      for (let y = 0; y < n; y++) { const i = (y * n + x) * 4; at[lum[y] = (rgba[i] * 54 + rgba[i + 1] * 183 + rgba[i + 2] * 19) >> 8]++ }
      for (let l = 0, sum = 0; l < 256; l++) { const count = at[l]; at[l] = sum; sum += count }
      for (let y = 0; y < n; y++) from[y * n + x] = at[lum[y]]++
    }
    const d = { n, src, from }; cache.set(key, d); return d
  }
  function draw(s) {
    s.box.classList.toggle("orig", s.t === 1) // в конце показываем сам <img>
    if (s.t === 1 || !s.d) return
    const { n, src, from } = s.d, out = s.out, e = s.t * s.t * (3 - 2 * s.t)
    out.fill(0)
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) out[((from[i] + (y - from[i]) * e + .5) | 0) * n + x] = src[i]
    for (let i = n; i < out.length; i++) if (!out[i]) out[i] = out[i - n] // дыры от разъехавшихся пикселей
    for (let i = out.length - n - 1; i >= 0; i--) if (!out[i]) out[i] = out[i + n]
    s.g.putImageData(s.image, 0, 0)
  }
  function tick(now) {
    const step = Math.min(now - last, 50) / MS; last = now
    live.forEach(s => {
      s.t = s.want ? Math.min(1, s.t + step) : Math.max(0, s.t - step)
      draw(s)
      if (s.t === s.want || !s.box.isConnected) live.delete(s)
    })
    raf = live.size ? requestAnimationFrame(tick) : 0
  }
  function setup(box) {
    const img = $("img", box), el = box.closest("button") || box.parentElement
    const s = { box, t: 0, want: 0 }
    let hover = false, focus = false
    const update = () => {
      s.want = hover || focus || held === el ? 1 : 0
      if (!s.d || calm()) { s.t = s.want; live.delete(s); return s.d && draw(s) }
      if (s.t === s.want) return
      live.add(s); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick) }
    }
    el._ps = update
    el.addEventListener("pointerenter", e => { if (e.pointerType !== "touch") { hover = true; update() } })
    el.addEventListener("pointerleave", e => { if (e.pointerType !== "touch") { hover = false; update() } })
    el.addEventListener("focus", () => { focus = el.matches(":focus-visible"); update() })
    el.addEventListener("blur", () => { focus = false; update() })
    const ready = () => {
      const n = Math.min(img.naturalWidth, img.naturalHeight, 640, Math.round(box.clientWidth * devicePixelRatio) || 320)
      try {
        const c = document.createElement("canvas"); c.width = c.height = n; c.setAttribute("aria-hidden", "true")
        s.d = prepare(img, n); s.g = c.getContext("2d"); s.image = s.g.createImageData(n, n); s.out = new Uint32Array(s.image.data.buffer)
        box.append(c); s.t = s.want; draw(s)
      } catch (e) { console.warn("pixelSort", e); box.classList.add("orig") }
    }
    if (img.complete && img.naturalWidth) ready()
    else { img.addEventListener("load", ready, { once: true }); img.addEventListener("error", () => box.classList.add("orig"), { once: true }) }
  }
  // тач: наведения нет, поэтому тап раскрывает фото, повторный тап или тап мимо сортирует обратно
  const down = e => touch = e.pointerType === "touch"
  const tap = e => {
    if (!touch) return
    const el = e.target.closest(".stile,.slike button,.sbig"), prev = held
    held = el === prev ? null : el; prev?._ps?.(); held?._ps?.()
  }
  document.addEventListener("pointerdown", down, true); document.addEventListener("click", tap)
  onLeave(() => { cancelAnimationFrame(raf); document.removeEventListener("pointerdown", down, true); document.removeEventListener("click", tap) })
  return root => $$(".psort", root).forEach(setup)
}

PAGES.surfaces = v => {
  v.innerHTML = `<div class="wrap wide">${head("Поверхности", "Из чего сделан район", "Кора, плитка, ворота и орехи на тротуаре. Фактуры, которые мы сняли на выездах.",
    `<label class="tsearch sfq">${IC.search}<input id="q" type="search" placeholder="Кора, забор, металл…" aria-label="Поиск поверхности"></label>`,
    "Нажмите на плитку, чтобы открыть описание. Наведите курсор на большое фото справа, чтобы рассмотреть фактуру через лупу. Стрелками на клавиатуре можно листать каталог.")}
  <div class="sf"><div><p class="small muted" id="cnt" style="margin-bottom:12px"></p><div class="sgrid" id="sg" role="listbox" aria-label="Каталог поверхностей"></div></div>
    <aside class="card sdet" id="det" aria-live="polite"></aside></div></div>`
  const lens = document.createElement("div"); lens.className = "lens"; lens.hidden = true; document.body.append(lens); onLeave(() => lens.remove())
  const ITEMS = MATERIALS.map(([k, t, m, img, text], i) => ({ k, t, m, i, img, text, place: SURF_PLACE[k] }))
  const img = (it, big) => `<i class="psort"><img src="${M(it.img + (big ? ".webp" : "_s.webp"))}" alt="${esc(it.t)}" loading="lazy" decoding="async"></i>`
  const sortPhotos = pixelSort()
  let q = "", sel = ITEMS[0]
  const norm = t => t.toLowerCase().replace(/ё/g, "е")
  const vis = it => !q || norm(it.t + " " + it.m + " " + it.place).includes(norm(q))
  function grid() {
    const list = ITEMS.filter(vis)
    $("#cnt").textContent = q ? `Найдено: ${list.length}` : ""
    $("#sg").innerHTML = list.length ? list.map(it => `<button class="stile${it === sel ? " on" : ""}" role="option" aria-selected="${it === sel}" aria-label="${it.t}" data-i="${it.i}">${img(it)}</button>`).join("")
      : `<div class="empty card pad"><p class="muted">Ничего не нашлось</p><button class="link" id="clr">Показать все</button></div>`
    $$(".stile", v).forEach(b => { const it = ITEMS[+b.dataset.i]; b.onclick = () => choose(it) })
    sortPhotos($("#sg"))
    $("#clr") && ($("#clr").onclick = () => { q = ""; $("#q").value = ""; grid() })
  }
  function choose(it, focus) {
    sel = it; $$(".stile", v).forEach(b => { const on = +b.dataset.i === it.i; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); if (on && focus) b.focus() })
    const like = ITEMS.filter(x => x.m === it.m && x !== it)
    $("#det").innerHTML = `<div class="sbig" id="sbig" tabindex="0">${img(it, 1)}</div><div class="pad"><h2>${it.t}</h2>
      <p>${esc(it.text)}</p>
      ${shotBlock("sshot", SURF_SHOT[it.k])}
      ${like.length ? `<div class="slike" style="margin-top:12px">${like.map(x => `<button data-i="${x.i}" aria-label="${x.t}">${img(x)}</button>`).join("")}</div>` : ""}</div>`
    $$(".slike button", v).forEach(b => { const x = ITEMS[+b.dataset.i]; b.onclick = () => choose(x) })
    sortPhotos($("#det"))
    const old = $("#det")._m; old && old.remove(); $("#det")._m = shotMap($("#sshot"), SURF_SHOT[it.k], "Где снято: " + it.t)
    const box = $("#sbig"), url = M(it.img + ".webp")
    box.onpointermove = e => { if (e.pointerType !== "mouse") return; const r = box.getBoundingClientRect(), z = 2.4; lens.hidden = false; lens.style.left = e.clientX - 80 + "px"; lens.style.top = e.clientY - 80 + "px"; lens.style.backgroundImage = `url(${url})`; lens.style.backgroundSize = r.width * z + "px " + r.height * z + "px"; lens.style.backgroundPosition = `${-(e.clientX - r.left) * z + 80}px ${-(e.clientY - r.top) * z + 80}px` }
    box.onpointerleave = () => lens.hidden = true
  }
  $("#sg").addEventListener("keydown", e => {
    const list = ITEMS.filter(vis), k = list.indexOf(sel), cols = Math.max(1, Math.round($("#sg").clientWidth / ($(".stile", v)?.clientWidth || 200)))
    const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key]; if (d == null || !list.length) return
    e.preventDefault(); choose(list[clamp(k + d, 0, list.length - 1)], true)
  })
  let deb; $("#q").oninput = e => { clearTimeout(deb); deb = setTimeout(() => { q = e.target.value.trim(); grid(); const f = ITEMS.filter(vis); if (f.length && !f.includes(sel)) choose(f[0]) }, 150) }
  grid(); choose(sel)
}

// Карта мест на подложке OpenStreetMap (Leaflet). Материалы привязаны к месту, о котором они рассказывают.
const OSM_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
const LL = p => [p.ll[1], p.ll[0]] // Leaflet ждёт [широта, долгота]
const AREA = [[43.199, 76.928], [43.233, 76.976]]
// Leaflet 1.9 иногда завершает анимацию зума уже после удаления карты; пропускаем такой вызов
if (window.L) { const z = L.Map.prototype._onZoomTransitionEnd; L.Map.prototype._onZoomTransitionEnd = function () { if (this._mapPane) z.call(this) } }

function osmMap(box, o = {}) {
  if (!window.L) { box.innerHTML = `<div class="nomap"><p>Карта не загрузилась. Проверьте интернет и обновите страницу.</p></div>`; return null }
  const m = L.map(box, { zoomControl: false, scrollWheelZoom: false, minZoom: 13, maxZoom: 19, maxBounds: L.latLngBounds(AREA).pad(.6), zoomSnap: .5 })
  L.tileLayer(OSM_TILES, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m)
  m.attributionControl.setPrefix(false)
  L.control.zoom({ position: "topright", zoomInTitle: "Приблизить", zoomOutTitle: "Отдалить" }).addTo(m)
  // колесо мыши включается только после клика по карте, чтобы не мешать листать страницу
  m.on("click focus", () => m.scrollWheelZoom.enable()); m.on("mouseout blur", () => m.scrollWheelZoom.disable())
  m.fitBounds(PLACES.map(LL), { padding: [o.pad ?? 60, o.pad ?? 60] })
  m.safeSize = () => { try { if (box.isConnected && m._mapPane) m.invalidateSize() } catch (e) {} }
  const ro = new ResizeObserver(() => m.safeSize()); ro.observe(box); m.on("unload", () => ro.disconnect())
  // мелкие подписи прячутся на дальнем масштабе, чтобы не налезали друг на друга
  const lz = () => box.classList.toggle("lowz", m.getZoom() < 16); m.on("zoomend", lz); lz()
  return m
}

const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? b : c

// ---------- большая карта мест ----------
function placesMap(root, startId) {
  const N = ERAS.length - 1, D = new Map(PLACES.map(p => [p.id, placeData(p)]))
  const FILT = [["photo", "Фото и видео", d => d.items.some(i => i.type === "photo" || i.type === "video")], ["doc", "Документы и рассказы", d => d.items.some(i => i.type === "doc" || i.type === "text")], ["voice", "Голоса жителей", d => d.voices.length], ["sound", "Звуки", d => d.sounds.length]]
  const total = d => d.items.length + d.voices.length + d.sounds.length + d.dishes.length
  root.innerHTML = `<div class="pmw">
    <div class="pmmain"><div class="pmbar"><div class="chips" id="pmf" aria-label="Показать места, где есть">${FILT.map(([k, t]) => `<button class="chip" data-k="${k}" aria-pressed="false">${t}</button>`).join("")}</div>
      <div class="pmera"><span class="small muted" id="pmel">Названия</span><div class="seg" id="pme" role="group" aria-labelledby="pmel">${ERAS.map((e, i) => `<button data-i="${i}" aria-pressed="${i === N}">${i === N ? "Сейчас" : e.y}</button>`).join("")}</div></div></div>
      <div class="pmap" id="pmap" aria-label="Карта мест района"></div></div>
    <aside class="card pmside" id="pms" aria-live="polite"></aside></div>`
  const map = osmMap($("#pmap", root))
  let era = N, on = new Set(), cur = null, q = "", playing = null
  const mk = new Map()
  const label = p => nameAt(p, era) || "Ещё не было"
  if (map) PLACES.forEach(p => {
    const n = total(D.get(p.id))
    const m = L.marker(LL(p), { icon: L.divIcon({ className: "pmk-w", html: `<span class="pmk" style="--s:${20 + Math.min(n, 14)}px"><b>${n}</b></span><span class="pml">${esc(label(p))}</span>`, iconSize: [0, 0] }), title: p.name, alt: p.name, keyboard: true, riseOnHover: true }).addTo(map)
    m.on("click", () => open(p.id)); m.on("keypress", e => { if (e.originalEvent.key === "Enter") open(p.id) })
    mk.set(p.id, m)
  })
  const el = id => mk.get(id)?.getElement()
  function marks() {
    PLACES.forEach(p => { const e = el(p.id); if (!e) return; const ok = [...on].every(k => FILT.find(f => f[0] === k)[2](D.get(p.id))) && (era === N || nameAt(p, era)); e.classList.toggle("off", !ok); e.classList.toggle("on", cur === p.id); $(".pml", e).textContent = label(p); $(".pml", e).classList.toggle("old", era !== N) })
  }
  const norm = t => t.toLowerCase().replace(/ё/g, "е")
  const allNames = p => [...new Set(Object.values(p.names))]
  function list() {
    stopSnd()
    const ps = PLACES.filter(p => (!q || allNames(p).some(n => norm(n).includes(norm(q)))) && [...on].every(k => FILT.find(f => f[0] === k)[2](D.get(p.id))))
    $("#pms", root).innerHTML = `<label class="tsearch">${IC.search}<input id="pmq" type="search" value="${esc(q)}" placeholder="Место или его старое название" aria-label="Найти место"></label>
      <p class="small muted" style="margin:10px 2px">${ps.length} ${plural(ps.length, "место", "места", "мест")} на карте</p>
      <div class="plist">${ps.map(p => { const d = D.get(p.id), old = allNames(p).filter(n => n !== p.name); return `<button class="prow" data-id="${p.id}"><span class="ph">${art(placePic(p) || ["house", "street", "garden", "doc"][PLACES.indexOf(p) % 4], PLACES.indexOf(p) + 30, "")}</span><span><b>${esc(label(p))}</b>${old.length ? `<span class="small muted">Раньше: ${old.slice(0, 2).join(", ")}</span>` : ""}<span class="pcnt">${d.items.length} в архиве · ${d.voices.length} ${plural(d.voices.length, "голос", "голоса", "голосов")} · ${d.sounds.length} ${plural(d.sounds.length, "звук", "звука", "звуков")}</span></span></button>` }).join("") || `<p class="muted">Ничего не нашлось</p>`}</div>`
    const inp = $("#pmq", root)
    inp.oninput = () => { q = inp.value; const pos = inp.selectionStart; list(); const i2 = $("#pmq", root); i2.focus(); i2.setSelectionRange(pos, pos) }
    $$(".prow", root).forEach(b => { b.onclick = () => open(b.dataset.id); b.onpointerenter = () => el(b.dataset.id)?.classList.add("hov"); b.onpointerleave = () => el(b.dataset.id)?.classList.remove("hov") })
  }
  function stopSnd() { if (playing) { SND.stop("pm"); playing.innerHTML = IC.play; playing.setAttribute("aria-label", playing.dataset.l); playing = null } }
  function open(id, quiet) {
    const p = placeById(id); if (!p) return
    cur = id; stopSnd(); marks()
    if (map) map.flyTo(LL(p), 17, { duration: calm() ? 0 : .8 })
    history.replaceState(null, "", "#/overview?place=" + id)
    const d = D.get(id), i0 = PLACES.indexOf(p)
    const hist = Object.entries(p.names).filter(([, n], k, a) => !k || a[k - 1][1] !== n)
    const thenE = +hist[0][0]
    $("#pms", root).innerHTML = `<button class="link sm pback" id="pback">${IC.prev}Все места</button>
      <span class="label">${p.kind}</span><h2 id="pm-h" tabindex="-1">${p.name}</h2>
      <ol class="pnames">${hist.map(([i, n]) => `<li class="${+i <= era && (hist.find(([j]) => +j > +i)?.[0] ?? 99) > era ? "cur" : ""}"><span class="mono small">${ERAS[i].y}</span><b>${n}</b></li>`).join("")}</ol>
      ${(() => { const pics = ARCH.filter(it => it.about.includes(p.id) && it.thumb), th = pics.find(it => it.era !== ERAS[5].y), nw = pics.slice().reverse().find(it => it.era === ERAS[5].y && it !== th); return th || nw ? `<div class="thennow">${th ? `<figure><span class="ph">${art(th.thumb, i0 + 50, th.title)}</span><figcaption class="small">${esc(th.date || th.era)}, ${esc(th.title.toLowerCase())}</figcaption></figure>` : ""}${nw ? `<figure><span class="ph">${art(nw.thumb, i0 + 60, nw.title)}</span><figcaption class="small">Сейчас, ${esc(nw.title.toLowerCase())}</figcaption></figure>` : ""}</div>` : "" })()}
      <p class="small">${p.text || ""}</p>
      ${d.voices.length ? `<h3 class="sh">Голоса жителей</h3>${d.voices.map((x, k) => `<div class="vrow"><button class="ib sm" data-snd="${x.src || ""}" ${x.src ? "" : "disabled"} data-l="Слушать: ${x.who.name}" aria-label="Слушать: ${x.who.name}">${IC.play}</button><div><b>${x.who.name}</b><q>${x.quote}</q><a class="small" href="#/talks?p=${x.who.id}&t=${x.t}">${x.src ? "Всё интервью, " + fmt(x.t) : "Открыть интервью"}</a></div></div>`).join("")}` : ""}
      ${d.sounds.length ? `<h3 class="sh">Как здесь звучит</h3>${d.sounds.map(x => `<div class="vrow"><button class="ib sm" data-snd="${x.src}" data-l="Слушать: ${x.title}" aria-label="Слушать: ${x.title}">${IC.play}</button><div><b>${x.title}</b><span class="small muted">${CATS[x.cat].t} · ${fmt(x.len)}</span></div></div>`).join("")}` : ""}
      ${d.items.length ? `<h3 class="sh">Из архива <span class="muted small">${d.items.length}</span></h3><div class="pgrid">${d.items.slice(0, 6).map(it => `<a href="#/archive?item=${it.id}"><span class="ph">${art(thumbOf(it), it.seed, it.title)}</span><span class="small"><b>${esc(it.title)}</b><br><span class="muted">${TYPES[it.type]} · ${esc(it.date || it.era)}</span></span></a>`).join("")}</div>${d.items.length > 6 ? `<a class="small" href="#/archive?place=${encodeURIComponent(p.name)}">Все ${d.items.length} в архиве</a>` : ""}` : ""}
      ${d.dishes.length ? `<h3 class="sh">Что здесь готовят</h3>${d.dishes.map(x => `<a class="vrow dish" href="#/tastes"><span class="ph">${art(x.kind, 3, "")}</span><div><b>${x.name}</b><span class="small muted">${x.where}</span></div></a>`).join("")}` : ""}
      <div class="ask"><span>Есть фото, запись или история об этом месте?</span><a class="btn sm" href="#/archive?add=1&place=${id}">Добавить</a></div>`
    $("#pms", root).scrollTop = 0
    $("#pback", root).onclick = () => { cur = null; marks(); list(); history.replaceState(null, "", "#/overview"); map && map.flyToBounds(PLACES.map(LL), { padding: [60, 60], duration: calm() ? 0 : .8 }) }
    $$("[data-snd]", root).forEach(b => b.onclick = () => { const was = playing === b; stopSnd(); if (was) return; SND.play("pm", b.dataset.snd, 1); const r = SND.audio("pm"); r && (r.onpause = () => { if (playing === b) stopSnd() }); b.innerHTML = IC.pause; b.setAttribute("aria-label", "Пауза"); playing = b })
    if (!quiet) $("#pm-h", root).focus({ preventScroll: true })
  }
  $$("#pmf .chip", root).forEach(c => c.onclick = () => { const k = c.dataset.k; on.has(k) ? on.delete(k) : on.add(k); c.setAttribute("aria-pressed", on.has(k)); marks(); if (!cur) list() })
  $$("#pme button", root).forEach(b => b.onclick = () => { era = +b.dataset.i; $$("#pme button", root).forEach(x => x.setAttribute("aria-pressed", x === b)); marks(); cur ? open(cur, true) : list() })
  onLeave(stopSnd)
  marks(); startId && placeById(startId) ? open(startId, true) : list()
  return { open }
}

// фото места: первый снимок из архива про это место
function placePic(p) { const it = ARCH.find(x => x.about.includes(p.id) && x.thumb && x.about[0] === p.id) || ARCH.find(x => x.about.includes(p.id) && x.thumb); return it ? it.thumb : null }

// ---------- выбор места в форме ----------
function placePicker(box, chipsBox, state, onChange) {
  const map = osmMap(box, { pad: 30 }), mk = new Map()
  let fresh = null
  function draw() {
    chipsBox.innerHTML = PLACES.map(p => `<button type="button" class="chip" data-id="${p.id}" aria-pressed="${state.about.includes(p.id)}">${p.name}</button>`).join("")
      + (state.newll ? `<span class="chip" aria-pressed="true" style="background:var(--apple);border-color:var(--apple);color:#fff">Новое место</span>` : "")
    $$(".chip[data-id]", chipsBox).forEach(c => c.onclick = () => toggle(c.dataset.id))
    mk.forEach((m, id) => m.getElement()?.classList.toggle("on", state.about.includes(id)))
  }
  function toggle(id) { state.about = state.about.includes(id) ? state.about.filter(x => x !== id) : state.about.concat(id); draw(); onChange() }
  function setFresh(ll) {
    state.newll = ll
    if (!map) return
    if (!fresh) { fresh = L.marker(ll, { draggable: true, icon: L.divIcon({ className: "pmk-w", html: `<span class="pmk new" style="--s:22px"><b>+</b></span><span class="pml">Новое место</span>`, iconSize: [0, 0] }), title: "Новое место" }).addTo(map); fresh.on("dragend", () => { const g = fresh.getLatLng(); state.newll = [+g.lat.toFixed(5), +g.lng.toFixed(5)]; onChange() }); fresh.on("click", () => { map.removeLayer(fresh); fresh = null; state.newll = null; draw(); onChange() }) }
    else fresh.setLatLng(ll)
  }
  if (map) {
    PLACES.forEach(p => { const m = L.marker(LL(p), { icon: L.divIcon({ className: "pmk-w", html: `<span class="pmk" style="--s:18px"><b></b></span><span class="pml">${esc(p.name)}</span>`, iconSize: [0, 0] }), title: p.name, keyboard: true }).addTo(map); m.on("click", () => toggle(p.id)); mk.set(p.id, m) })
    map.on("click", e => { setFresh([+e.latlng.lat.toFixed(5), +e.latlng.lng.toFixed(5)]); draw(); onChange() })
    if (state.newll) setFresh(state.newll)
    setTimeout(() => map.safeSize(), 350)
  }
  draw()
}

// ---------- «где снято»: маленькие карты на страницах без своей карты ----------
const CAM = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13.2" r="3.3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`
const camIcon = (c = "#B23A2E", big) => L.divIcon({ className: "cam-w", html: `<span class="cam${big ? " big" : ""}" style="--c:${c}">${CAM}</span>`, iconSize: [0, 0] })
const LLs = ll => [ll[1], ll[0]]
// одна точка съёмки
function shotMap(box, ll, label) {
  const m = osmMap(box, { pad: 20 }); if (!m) return null
  m.setView(LLs(ll), 17); m.setMinZoom(13)
  L.marker(LLs(ll), { icon: camIcon("#B23A2E", true), title: label || "Где снято", keyboard: false }).addTo(m)
  setTimeout(() => m.safeSize(), 350)
  return m
}
// несколько точек: [{ id, ll, label, c }]; onPick(id) по клику
function shotsMap(box, onPick) {
  const m = osmMap(box, { pad: 30 }); if (!m) return null
  const g = L.layerGroup().addTo(m), mk = new Map()
  return {
    map: m,
    set(pts, fit = true) {
      g.clearLayers(); mk.clear()
      pts = pts.filter(p => p.ll)
      pts.forEach(p => { const x = L.marker(LLs(p.ll), { icon: camIcon(p.c), title: p.label, keyboard: true, riseOnHover: true }).addTo(g); x.bindTooltip(esc(p.label), { direction: "top", offset: [0, -14], className: "camtip" }); x.on("click", () => onPick && onPick(p.id)); x.on("keypress", e => { if (e.originalEvent.key === "Enter") onPick && onPick(p.id) }); mk.set(p.id, x) })
      if (fit && pts.length) m.fitBounds(pts.map(p => LLs(p.ll)), { padding: [40, 40], maxZoom: 17 })
    },
    hl(id, on) { const x = mk.get(id); if (!x) return; x.getElement()?.classList.toggle("hov", on); on ? x.openTooltip() : x.closeTooltip() },
    dim(ids) { mk.forEach((x, id) => x.getElement()?.classList.toggle("off", !ids.has(id))) },
  }
}
const shotBlock = (id, ll) => `<div class="shotw"><div class="shotmap" id="${id}"></div></div>`

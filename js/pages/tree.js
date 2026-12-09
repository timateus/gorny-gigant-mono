PAGES.tree = v => {
  const Y0 = 1925, Y1 = 2030, LV = ["me", "here", "world"], KIND = { photo: "Фото", audio: "Звук", video: "Видео", doc: "Документ" }
  // карточки одной высоты (EH), ряды разнесены так, чтобы не наезжать друг на друга
  const H = 720, TY = 330, CW = 128, GAP = 10, EH = 122, RS = EH + 8
  v.innerHTML = `<div class="wrap wide">${head("Дерево событий", "Три уровня одного времени", "В кроне личные истории, в стволе жизнь района, в корнях события страны и мира.",
    `<div class="row2"><div class="seg" id="vw" role="group" aria-label="Вид"><button data-v="tree" aria-pressed="true">Дерево</button><button data-v="list" aria-pressed="false">Список</button></div><a class="btn" href="#/archive?add=1">${IC.plus}Добавить событие</a></div>`,
    "Листайте шкалу колесом мыши или перетаскиванием. Нажмите на карточку, чтобы открыть фото, запись или документ. Годы внизу показывают срез: что происходило в это время на всех трёх уровнях. Вид «Список» показывает то же самое по десятилетиям.")}
  <div class="tbar"><div class="chips">${LV.map(k => `<button class="chip" data-lv="${k}" aria-pressed="true" style="--c:${LEVELS[k].c}"><span class="dot"></span>${LEVELS[k].t}</button>`).join("")}</div>
    <div class="chips" id="ty">${Object.entries(KIND).map(([k, t]) => `<button class="chip" data-k="${k}" aria-pressed="false">${t}</button>`).join("")}</div>
    <div class="row2 tzoom"><button class="btn sm ghost" id="grow">Вырастить заново</button><button class="ib" id="zo" aria-label="Отдалить">${IC.minus}</button><button class="ib" id="zi" aria-label="Приблизить">${IC.plus}</button></div></div>
  <div id="treeV"><div class="tw"><div class="txw"><div class="tx" id="tx" tabindex="0" aria-label="Шкала времени"><div class="tc" id="tc"></div></div></div>
    <aside class="card tside" id="slice" aria-live="polite"></aside></div>
    <div class="mini" id="mini" aria-label="Обзор всей шкалы"><canvas></canvas><div class="win" id="win" tabindex="0" role="slider" aria-label="Видимый отрезок времени"></div></div></div>
  <div id="listV" hidden></div></div>`
  let px = 40, on = { lv: new Set(LV), ty: new Set() }, yr = 1961, grown = Y1, growing = 0
  const X = y => 60 + (y - Y0) * px
  const ok = e => on.lv.has(e.lv) && (!on.ty.size || on.ty.has(e.kind))
  const thumb = e => art(e.it ? thumbOf(e.it) : ART_OF[e.kind] || "house", EVENTS.indexOf(e) + 2, e.title)
  const big = e => art(e.it ? (e.it.full || thumbOf(e.it)) : ART_OF[e.kind] || "house", EVENTS.indexOf(e) + 2, e.title)
  const badge = e => e.kind === "video" || e.kind === "audio" ? `<i class="kb">${IC.play}</i>` : ""
  function draw() {
    const W = X(Y1) + 80, rows = { me: [], here: [], world: [] }
    const cap = { me: 2, here: 1, world: 2 }
    const slot = (lv, x) => { const r = rows[lv]; while (r.length < cap[lv]) r.push(-1e9); let k = r.findIndex(e => e < x - CW - GAP); if (k < 0) { k = r.indexOf(Math.min(...r)); x = r[k] + CW + GAP } r[k] = x; return [k, x] }
    let svg = `<svg width="${W}" height="${H}" class="tsvg" aria-hidden="true"><defs><linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A77B54"/><stop offset=".5" stop-color="#8A5A3B"/><stop offset="1" stop-color="#6E4630"/></linearGradient><clipPath id="tgc"><rect id="tgr" x="0" y="0" width="${X(grown)}" height="${H}"/></clipPath></defs>
      <rect width="${W}" height="${TY - 34}" fill="#E5ECDA"/><rect y="${TY - 34}" width="${W}" height="68" fill="#EFE6D0"/><rect y="${TY + 34}" width="${W}" height="${H - TY - 34}" fill="#E3D3B5"/>
      <g clip-path="url(#tgc)"><path d="M0 ${TY - 22}Q${W / 2} ${TY - 30} ${W} ${TY - 16}V${TY + 18}Q${W / 2} ${TY + 28} 0 ${TY + 22}Z" fill="url(#wood)"/>`
    let html = ""
    for (let y = 1930; y <= 2020; y += 10) html += `<button class="yr${Math.floor(yr / 10) * 10 === y ? " on" : ""}" data-y="${y}" style="left:${X(y)}px" aria-label="Срез ${y}-х">${y}</button>`
    for (const e of EVENTS.slice().sort((a, b) => a.y - b.y)) {
      const [k, x] = slot(e.lv, X(e.y)), cy = e.lv === "me" ? TY - 2 * RS + 2 + k * RS : e.lv === "here" ? TY : TY + RS + 4 + k * RS, dim = !ok(e)
      if (e.lv === "me") svg += `<path class="br" data-y="${e.y}" pathLength="1" d="M${X(e.y)} ${TY - 20}C${X(e.y)} ${TY - 70} ${x} ${cy + 110} ${x} ${cy + EH / 2}" stroke="#8A5A3B" stroke-width="${4 - k}" fill="none" opacity="${dim ? .15 : 1}"/>`
      if (e.lv === "world") svg += `<path class="br" data-y="${e.y}" pathLength="1" d="M${X(e.y)} ${TY + 20}C${X(e.y)} ${TY + 70} ${x} ${cy - 110} ${x} ${cy - EH / 2}" stroke="#A77B54" stroke-width="${3.5 - k * .6}" fill="none" opacity="${dim ? .15 : 1}"/>`
      html += `<button class="ev ${e.lv}${dim ? " dim" : ""}${Math.abs(e.y - yr) <= 2 ? " hit" : ""}" data-id="${e.id}" data-y="${e.y}" style="left:${x}px;top:${cy}px;--c:${LEVELS[e.lv].c}" aria-label="${LEVELS[e.lv].t}, ${e.y}: ${e.title}, ${KIND[e.kind]}"><span class="ph">${thumb(e)}${badge(e)}</span><span class="cap"><b>${e.y}</b><span>${e.title}</span></span></button>`
    }
    svg += `</g><rect x="${X(yr) - 1}" y="0" width="2" height="${H - 40}" fill="#B23A2E" opacity=".7"/><rect y="${H - 40}" width="${W}" height="40" fill="#F3EEDF"/></svg>`
    $("#tc").style.width = W + "px"; $("#tc").innerHTML = svg + html
    $$(".ev", v).forEach(b => b.onclick = () => { if (!drag) openEv(EVENTS.find(e => e.id === b.dataset.id)) })
    $$(".yr", v).forEach(b => b.onclick = () => setYear(+b.dataset.y + 5, true))
    applyGrow(grown, true); slice(); mini()
  }
  // рост: ствол вытягивается, ветки прорастают, карточки распускаются по годам
  function applyGrow(g, instant) {
    const r = $("#tgr"); if (r) r.setAttribute("width", X(g))
    if (instant) $("#tc").classList.add("still")
    $$(".br", v).forEach(p => p.classList.toggle("in", +p.dataset.y <= g))
    $$(".ev", v).forEach(b => b.classList.toggle("in", +b.dataset.y <= g))
    if (instant) requestAnimationFrame(() => requestAnimationFrame(() => $("#tc") && $("#tc").classList.remove("still")))
  }
  function grow() {
    cancelAnimationFrame(growing); if (calm()) { grown = Y1; return applyGrow(Y1, true) }
    grown = Y0; applyGrow(Y0, true); tx.scrollLeft = 0
    const t0 = performance.now(), D = 4200
    const st = n => { const k = clamp((n - t0) / D, 0, 1); grown = Y0 + (Y1 - Y0) * (1 - Math.pow(1 - k, 2)); applyGrow(grown); tx.scrollLeft = X(grown) - tx.clientWidth * .75; win()
      if (k < 1) growing = requestAnimationFrame(st); else { growing = 0; setYear(yr, true) } }
    growing = requestAnimationFrame(st)
  }
  function slice() {
    const near = EVENTS.filter(e => Math.abs(e.y - yr) <= 2 && ok(e))
    $("#slice").innerHTML = `<span class="label">Срез времени</span><div class="yrow"><button class="ib" id="ypv" aria-label="На 5 лет раньше">${IC.prev}</button><h2 class="era">${yr}</h2><button class="ib" id="ynx" aria-label="На 5 лет позже">${IC.next}</button></div><p class="small muted">с ${yr - 2} по ${yr + 2} год</p>
      ${LV.filter(k => on.lv.has(k)).map(k => { const l = near.filter(e => e.lv === k); return `<div class="sl" style="--c:${LEVELS[k].c}"><span class="label">${LEVELS[k].t}</span>${l.length ? l.map(e => `<button class="slr" data-id="${e.id}"><span class="ph">${thumb(e)}</span><span><span class="mono small">${e.y}</span> ${e.title}</span></button>`).join("") : `<p class="small muted">Пока ничего. <a href="#/archive?add=1">Добавить</a></p>`}</div>` }).join("")}`
    $$(".slr", v).forEach(b => b.onclick = () => openEv(EVENTS.find(e => e.id === b.dataset.id)))
    $("#ypv").onclick = () => setYear(yr - 5, true); $("#ynx").onclick = () => setYear(yr + 5, true)
  }
  function setYear(y, scroll) { yr = clamp(Math.round(y), Y0 + 5, 2026); draw(); if (scroll) tx.scrollTo({ left: X(yr) - tx.clientWidth / 2, behavior: calm() ? "auto" : "smooth" }) }
  function openEv(e) {
    const src = e.it ? e.it.media : e.media, media = !!src
    openSheet(`<span class="label" style="color:${LEVELS[e.lv].c}">${LEVELS[e.lv].t} · ${e.y}</span><h2 id="sheet-t">${e.title}</h2>
      <div class="ph big evm">${big(e)}${media ? `<button class="bigplay sm" id="evp" aria-label="${e.kind === "video" ? "Смотреть" : "Слушать"}">${IC.play}</button>` : ""}</div>
      <p>${esc(e.it ? e.it.text || "" : e.text || "")}</p>
      <dl class="meta"><dt>Уровень</dt><dd>${LEVELS[e.lv].t}</dd><dt>Когда</dt><dd>${esc(e.it?.date || String(e.y))}</dd><dt>Материал</dt><dd>${KIND[e.kind] || "Событие"}</dd>${e.it?.source ? `<dt>Источник</dt><dd>${esc(e.it.source)}</dd>` : ""}</dl>
      <div class="row2"><button class="btn ghost" id="toY">Что ещё было в ${e.y}</button>${e.it ? `<a class="btn ghost" href="#/archive?item=${e.it.id}">Открыть в архиве</a>` : `<a class="btn ghost" href="#/talks">Интервью</a>`}</div>`, b => {
      $("#toY", b).onclick = () => { sheet.close(); if (view === "list") setView("tree"); setYear(e.y, true) }
      const p = $("#evp", b); if (p) p.onclick = () => { const s = SND.playing("sheet"); s ? SND.stop("sheet") : SND.play("sheet", src, 1); p.innerHTML = s ? IC.play : IC.pause }
    })
  }
  // список по десятилетиям: то же дерево в привычном виде
  function list() {
    const lv = LV.filter(k => on.lv.has(k))
    let h = `<div class="tlist" style="--n:${lv.length}"><div class="tlh"><span></span>${lv.map(k => `<span class="label" style="color:${LEVELS[k].c}">${LEVELS[k].t}</span>`).join("")}</div>`
    for (let d = 1920; d <= 2020; d += 10) {
      const es = EVENTS.filter(e => e.y >= d && e.y < d + 10 && ok(e)); if (!es.length) continue
      h += `<section class="dec reveal"><h3>${d}-е</h3>${lv.map(k => `<div class="dcol">${es.filter(e => e.lv === k).sort((a, b) => a.y - b.y).map(e => `<button class="lcard" data-id="${e.id}" style="--c:${LEVELS[k].c}"><span class="ph">${thumb(e)}${badge(e)}</span><span><span class="mono small">${e.y}</span><b>${e.title}</b></span></button>`).join("") || `<span class="dash" aria-hidden="true"></span>`}</div>`).join("")}</section>`
    }
    $("#listV").innerHTML = h + "</div>"; $$(".lcard", v).forEach(b => b.onclick = () => openEv(EVENTS.find(e => e.id === b.dataset.id))); observeReveal($("#listV"))
  }
  let view = "tree"
  function setView(k) { view = k; $$("#vw button", v).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === k)); $("#treeV").hidden = k !== "tree"; $("#listV").hidden = k !== "list"; $(".tzoom").hidden = k !== "tree"; if (k === "list") { cancelAnimationFrame(growing); growing = 0; grown = Y1; list() } else draw() }
  $$("#vw button", v).forEach(b => b.onclick = () => setView(b.dataset.v))
  // мини-карта
  function mini() {
    const cv = $("#mini canvas"), w = cv.clientWidth, h = cv.clientHeight, d = devicePixelRatio || 1; if (!w) return; cv.width = w * d; cv.height = h * d; const c = cv.getContext("2d"); c.scale(d, d)
    c.fillStyle = "#EFE6D0"; c.fillRect(0, 0, w, h)
    EVENTS.forEach(e => { if (!ok(e)) return; c.fillStyle = LEVELS[e.lv].c; c.fillRect((e.y - Y0) / (Y1 - Y0) * w - 1.5, LV.indexOf(e.lv) * h / 3 + 4, 3, h / 3 - 8) })
    c.fillStyle = "#B23A2E"; c.fillRect((yr - Y0) / (Y1 - Y0) * w - 1, 0, 2, h); win()
  }
  function win() { if (!$("#tc")) return; const W = $("#tc").scrollWidth || 1, m = $("#mini").clientWidth; $("#win").style.left = tx.scrollLeft / W * m + "px"; $("#win").style.width = Math.max(24, tx.clientWidth / W * m) + "px"; const a = Math.round(Y0 + (tx.scrollLeft - 60) / px), b = Math.round(a + tx.clientWidth / px); $("#win").setAttribute("aria-valuetext", "с " + a + " по " + b) }
  const tx = $("#tx"); tx.addEventListener("scroll", win, { passive: true })
  const stopGrow = () => { if (growing) { cancelAnimationFrame(growing); growing = 0; grown = Y1; applyGrow(Y1) } }
  const miniGo = e => { stopGrow(); const r = $("#mini").getBoundingClientRect(); tx.scrollLeft = (e.clientX - r.left) / r.width * $("#tc").scrollWidth - tx.clientWidth / 2 }
  $("#mini").addEventListener("pointerdown", e => { $("#mini").setPointerCapture(e.pointerId); miniGo(e); $("#mini").onpointermove = miniGo }); $("#mini").addEventListener("pointerup", () => $("#mini").onpointermove = null)
  $("#win").onkeydown = e => { if (e.key === "ArrowRight") tx.scrollLeft += 200; if (e.key === "ArrowLeft") tx.scrollLeft -= 200 }
  let drag = false, sx = 0, sl = 0, down = false
  tx.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse" || e.target.closest(".yr")) return; down = true; drag = false; sx = e.clientX; sl = tx.scrollLeft })
  const pm = e => { if (!down) return; if (Math.abs(e.clientX - sx) > 5) { drag = true; tx.classList.add("grab"); stopGrow() } tx.scrollLeft = sl - (e.clientX - sx) }, pu = () => { down = false; tx.classList.remove("grab"); setTimeout(() => drag = false) }
  addEventListener("pointermove", pm); addEventListener("pointerup", pu); onLeave(() => { removeEventListener("pointermove", pm); removeEventListener("pointerup", pu); cancelAnimationFrame(growing) })
  tx.addEventListener("wheel", e => { if (e.ctrlKey) { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); return } if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); stopGrow(); tx.scrollLeft += e.deltaY } }, { passive: false })
  tx.addEventListener("keydown", e => { if (e.key === "ArrowRight") tx.scrollLeft += 160; if (e.key === "ArrowLeft") tx.scrollLeft -= 160 })
  function zoom(k) { stopGrow(); const mid = (tx.scrollLeft + tx.clientWidth / 2 - 60) / px; px = clamp(px * k, 18, 110); draw(); tx.scrollLeft = mid * px + 60 - tx.clientWidth / 2 }
  $("#zi").onclick = () => zoom(1.35); $("#zo").onclick = () => zoom(1 / 1.35); $("#grow").onclick = grow
  const redraw = () => view === "list" ? list() : draw()
  $$("[data-lv]", v).forEach(b => b.onclick = () => { const k = b.dataset.lv; on.lv.has(k) ? on.lv.delete(k) : on.lv.add(k); b.setAttribute("aria-pressed", on.lv.has(k)); redraw() })
  $$("#ty .chip", v).forEach(b => b.onclick = () => { const k = b.dataset.k; on.ty.has(k) ? on.ty.delete(k) : on.ty.add(k); b.setAttribute("aria-pressed", on.ty.has(k)); redraw() })
  const rs = () => view === "tree" && mini(); addEventListener("resize", rs); onLeave(() => removeEventListener("resize", rs))
  draw(); grow()
}

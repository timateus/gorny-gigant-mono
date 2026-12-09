PAGES.walks = v => {
  const maxL = Math.max(...GROUPS.map(g => g.len))
  v.innerHTML = `<div class="wrap wide">${head("Маршруты", "Четыре выезда, четыре пути", "Октябрь 2026: прогулка, аудиокарта, встреча с Ивановыми и школьный архив.", "", "Выберите выезд сверху или смотрите все пути сразу. Кнопка ▶ запускает прогулку, на остановках появляются заметки, фото и звуки. Ромбы на общей карте отмечают места, где пути пересеклись. Остановки можно листать стрелками справа.")}
  <div class="gtabs" role="tablist" aria-label="Выезды"><button role="tab" data-g="0" aria-selected="true"><span class="sw all"></span><b>Все выезды</b><span class="small muted">вместе на одной карте</span></button>${GROUPS.map(g => `<button role="tab" data-g="${g.id}" aria-selected="false" style="--c:${g.c}"><span class="sw">${g.id}</span><b>${g.name}</b><span class="small muted">${g.theme}</span></button>`).join("")}</div>
  <div class="wm"><div class="wmain"><div id="map" class="wmap"></div>
    <div class="tl card"><button class="play" id="pp" aria-label="Идти">${IC.play}</button><div class="tlr"><input type="range" id="t" min="0" max="1" step=".001" value="0" aria-label="Ход прогулки"><div class="tmeta small"><span id="tl0">Старт</span><span class="seg" id="spd" role="group" aria-label="Скорость"><button data-s="1" aria-pressed="true">1×</button><button data-s="2" aria-pressed="false">2×</button><button data-s="4" aria-pressed="false">4×</button></span><span id="tl1"></span></div></div></div>
  </div><aside class="card wside" id="side" aria-live="polite"></aside></div></div>`
  const map = makeMap($("#map"), { label: "Маршруты выездов" })
  const L = GROUPS.map(g => {
    const halo = el("path", { d: lineOf(g.path), fill: "none", stroke: "#fff", "stroke-width": 9, "stroke-linecap": "round", "stroke-linejoin": "round", opacity: .8 }, map.under)
    const base = el("path", { d: lineOf(g.path), fill: "none", stroke: g.c, "stroke-width": 4, "stroke-dasharray": "1 9", "stroke-linecap": "round", opacity: .9 }, map.under)
    const trail = el("path", { fill: "none", stroke: g.c, "stroke-width": 6, "stroke-linecap": "round", "stroke-linejoin": "round" }, map.under)
    const stops = g.stops.map((s, i) => map.pin(s.at, { color: "#FBF8EF", size: 9, label: g.name + ", остановка " + (i + 1) + ": " + s.title, hover: (i + 1) + ". " + s.title, click: () => { if (sel !== g.id) setSel(g.id); goStop(i) } }))
    stops.forEach((p, i) => { $(".ring", p).setAttribute("stroke", g.c); const t = el("text", { y: 4, "text-anchor": "middle", "font-size": 10, "font-weight": 600, fill: g.c, "pointer-events": "none" }, p); t.textContent = i + 1 })
    const me = el("g", { "aria-hidden": "true" }, map.top); el("circle", { r: 16, fill: g.c, opacity: .2 }, me); el("circle", { r: 8, fill: g.c, stroke: "#fff", "stroke-width": 3 }, me)
    const lab = el("text", { y: -16, "text-anchor": "middle", "font-size": 13, "font-weight": 600, fill: g.c, stroke: "#fff", "stroke-width": 4, "paint-order": "stroke" }, me); lab.textContent = g.id
    return { g, halo, base, trail, stops, me }
  })
  // где пути пересеклись
  const cross = []
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) { const pa = GROUPS[a].path, pb = GROUPS[b].path; for (let i = 0; i < pa.length; i += 3) for (let j = 0; j < pb.length; j += 3) if (dist(pa[i], pb[j]) < 7 && !cross.some(c => dist(c.at, pa[i]) < 70)) cross.push({ at: pa[i], gs: [GROUPS[a], GROUPS[b]] }) }
  const xg = cross.slice(0, 6).map(c => map.pin(c.at, { color: "#1F2D25", shape: "dia", size: 8, label: "Пути пересеклись: " + c.gs.map(g => g.name).join(" и "), hover: "Пути " + c.gs.map(g => g.id).join(" и ") + " пересеклись", click: () => openSheet(`<span class="label">Перекрёсток маршрутов</span><h2 id="sheet-t">Здесь встретились ${c.gs.map(g => g.name).join(" и ")}</h2><div class="ph" style="aspect-ratio:16/9">${art("street", 30, "Перекрёсток")}</div><p class="muted">Сюда мы возвращались на разных выездах.</p>${c.gs.map(g => `<div class="gnote" style="--c:${g.c}"><span class="sw">${g.id}</span><div><b>${g.name}: ${g.theme}</b><p class="small muted">${g.intro}</p></div></div>`).join("")}`) }))
  let sel = 0, f = 0, on = false, speed = 1, last = 0, cur = -1, wait = 0, follow = 0, metric = "km"
  const prog = g => sel ? f : clamp(f * maxL / g.len, 0, 1)
  function setSel(id) {
    sel = id; f = 0; cur = -1; on = false; $("#pp").innerHTML = IC.play
    $$(".gtabs button", v).forEach(b => b.setAttribute("aria-selected", +b.dataset.g === id))
    L.forEach(l => { const a = !id || l.g.id === id; [l.halo, l.base, l.trail, l.me].forEach(e => e.style.opacity = a ? 1 : .12); l.stops.forEach(p => { p.style.display = a ? "" : "none" }) })
    xg.forEach(p => p.style.display = id ? "none" : "")
    if (id) map.fit(GROUPS[id - 1].path, 70); else map.fit(GROUPS.flatMap(g => g.path), 50)
    panel(); draw()
  }
  function goStop(i) { const g = GROUPS[sel - 1]; cur = i; f = g.stops[i].f; wait = performance.now() + 3500; map.center(g.stops[i].at, 380); panel(); draw() }
  function panel() {
    if (!sel) {
      const M = { km: ["Длина", g => (g.len * KM).toFixed(1) + " км", g => g.len], stops: ["Остановки", g => g.stats.stops, g => g.stats.stops], sounds: ["Звуки", g => g.stats.sounds, g => g.stats.sounds], photos: ["Фото", g => g.stats.photos, g => g.stats.photos] }, m = M[metric], mx = Math.max(...GROUPS.map(m[2]))
      $("#side").innerHTML = `<span class="label">Сравнение выездов</span><h2 class="era" style="font-size:32px">Все четыре пути</h2>
        <div class="seg" id="met" role="group" aria-label="Что сравнить" style="margin:14px 0">${Object.entries(M).map(([k, x]) => `<button data-m="${k}" aria-pressed="${k === metric}">${x[0]}</button>`).join("")}</div>
        <div class="bars">${GROUPS.map(g => `<button class="bar" data-g="${g.id}" style="--c:${g.c}"><span class="sw">${g.id}</span><span class="bt"><b>${g.name}</b><span class="small muted">${g.theme}</span><i style="width:${m[2](g) / mx * 100}%"></i></span><span class="mono small">${m[1](g)}</span></button>`).join("")}</div>`
      $$("#met button", v).forEach(b => b.onclick = () => { metric = b.dataset.m; panel() })
      $$(".bar", v).forEach(b => b.onclick = () => setSel(+b.dataset.g))
      $("#tl0").textContent = "Старт"; $("#tl1").textContent = "Самый длинный путь: " + (maxL * KM).toFixed(1) + " км"
      return
    }
    const g = GROUPS[sel - 1], s = g.stops[cur]
    $("#side").innerHTML = `<div class="ghead" style="--c:${g.c}"><span class="sw big">${g.id}</span><div><span class="label">${g.name} · ${g.date}</span><h2 style="font-size:30px">${g.theme}</h2></div></div>
      <div class="dots" style="--c:${g.c}">${g.stops.map((x, i) => `<button data-i="${i}" class="${i === cur ? "cur" : i < cur ? "done" : ""}" aria-label="Остановка ${i + 1}: ${x.title}"><i></i></button>`).join("")}</div>
      ${s ? `<div class="stop"><div class="ph" style="aspect-ratio:16/10">${art(s.big || s.kind, sel * 10 + cur, s.title)}</div><span class="label">Остановка ${cur + 1} из ${g.stops.length}</span><h3>${s.title}</h3><p class="muted">${s.note}</p>
        ${s.sound ? `<div class="voice"><button class="play sm" id="sb" aria-label="Звук остановки">${IC.play}</button><div><b>Послушать</b><span class="small muted">${s.sname}</span></div></div>` : ""}</div>`
        : `<div class="stop"><p class="muted">${g.intro}</p><dl class="meta"><dt>Длина</dt><dd>${(g.len * KM).toFixed(1)} км</dd><dt>Остановок</dt><dd>${g.stops.length}</dd><dt>Звуков</dt><dd>${g.stats.sounds}</dd><dt>Фото</dt><dd>${g.stats.photos}</dd></dl></div>`}
      <div class="row2"><button class="ib" id="pv" aria-label="Предыдущая остановка">${IC.prev}</button><button class="ib" id="nx" aria-label="Следующая остановка">${IC.next}</button><a class="btn sm ghost" href="#/archive">Открыть архив</a></div>`
    $$(".dots button", v).forEach(b => b.onclick = () => goStop(+b.dataset.i))
    $("#pv").onclick = () => goStop(Math.max(0, cur - 1)); $("#nx").onclick = () => goStop(Math.min(g.stops.length - 1, cur + 1))
    const sb = $("#sb"); if (sb) sb.onclick = () => { if (SND.playing("stop")) { SND.stop("stop"); sb.innerHTML = IC.play } else { SND.play("stop", s.sound, 1); sb.innerHTML = IC.pause; const a = SND.audio("stop"); a && (a.onended = () => sb.innerHTML = IC.play) } }
    $("#tl0").textContent = g.stops[0].title; $("#tl1").textContent = (g.len * KM).toFixed(1) + " км"
  }
  function draw() {
    L.forEach(l => { const p = prog(l.g), at = along(l.g.path, p); l.me.setAttribute("transform", `translate(${at[0]} ${at[1]})`); l.trail.setAttribute("d", lineOf(upto(l.g.path, p, 160))) })
    if (sel) L[sel - 1].stops.forEach((p, i) => { const done = L[sel - 1].g.stops[i].f <= f + .0001; $(".ring", p).setAttribute("fill", done ? GROUPS[sel - 1].c : "#FBF8EF"); $("text", p).setAttribute("fill", done ? "#fff" : GROUPS[sel - 1].c) })
    $("#t").value = f
  }
  function tick(n) {
    const dt = Math.min(.05, (n - last) / 1000); last = n
    if (on && n > wait) {
      const len = sel ? GROUPS[sel - 1].len : maxL
      f = Math.min(1, f + dt * 70 * speed / len)
      if (sel) { const g = GROUPS[sel - 1], nx = g.stops[cur + 1]; if (nx && f >= nx.f) { f = nx.f; cur++; wait = n + 3200 / speed; SND.stop("stop"); panel() } if (!calm() && n - follow > 1200) { follow = n; map.center(along(g.path, f), 460, 1300) } }
      if (f >= 1) { on = false; $("#pp").innerHTML = IC.play; toast(sel ? "Маршрут пройден" : "Все выезды дошли до финиша") }
      draw()
    }
    raf = requestAnimationFrame(tick)
  }
  let raf = requestAnimationFrame(t => { last = t; tick(t) }); onLeave(() => cancelAnimationFrame(raf))
  $("#pp").onclick = () => { if (f >= 1) { f = 0; cur = -1; if (sel) panel() } on = !on; wait = 0; $("#pp").innerHTML = on ? IC.pause : IC.play; $("#pp").setAttribute("aria-label", on ? "Пауза" : "Идти") }
  $("#t").oninput = e => { f = +e.target.value; if (sel) { const g = GROUPS[sel - 1]; let k = -1; g.stops.forEach((s, i) => { if (s.f <= f) k = i }); if (k !== cur) { cur = k; panel() } } draw() }
  $$("#spd button", v).forEach(b => b.onclick = () => { speed = +b.dataset.s; $$("#spd button", v).forEach(x => x.setAttribute("aria-pressed", x === b)) })
  $$(".gtabs button", v).forEach(b => b.onclick = () => setSel(+b.dataset.g))
  $(".gtabs").addEventListener("keydown", e => { if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return; const n = clamp(sel + (e.key === "ArrowRight" ? 1 : -1), 0, 4); setSel(n); $$(".gtabs button", v)[n].focus() })
  setSel(0)
}

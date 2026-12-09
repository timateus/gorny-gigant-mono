PAGES.geo = v => {
  const N = ERAS.length - 1
  v.innerHTML = `<div class="wrap wide">${head("Географические изменения", "Как менялась территория", "Как появлялись дома и дороги и уходили сады, от 1930-х до наших дней.",
    `<div class="seg" id="mode" role="group" aria-label="Режим"><button data-m="slide" aria-pressed="true">По эпохам</button><button data-m="curtain" aria-pressed="false">Было и стало</button></div>`,
    "Выберите эпоху кнопками над картой или стрелками на клавиатуре. Кнопка ▶ под картой прокручивает все эпохи подряд. В режиме «Было и стало» тяните шторку на карте, чтобы сравнить два времени. Сплошная линия показывает границу района в выбранную эпоху, пунктир показывает, где она проходила в прошлую. Подписи мест меняются вместе с эпохой: так их тогда называли.")}
  <div class="eras-sw" id="esw" role="tablist" aria-label="Эпоха"><button class="ib" id="eprev" aria-label="Предыдущая эпоха">${IC.prev}</button>${ERAS.map((e, i) => `<button role="tab" class="esw" data-i="${i}" aria-selected="${!i}"><b>${e.y}</b><span>${e.t}</span></button>`).join("")}<button class="ib" id="enext" aria-label="Следующая эпоха">${IC.next}</button></div>
  <div class="gm"><div class="gmain"><div id="map" class="gmap"><input type="range" id="curt" class="curt" min="0" max="100" value="50" step=".1" aria-label="Положение шторки" hidden><div class="cbar" id="cbar" hidden><span></span></div><div class="cl" id="cla" hidden></div><div class="cl r" id="clb" hidden></div></div>
    <div class="tl card" id="tl"><button class="play" id="tplay" aria-label="Проиграть все эпохи">${IC.play}</button><div class="tlr"><input type="range" id="t" min="0" max="${N}" step=".01" value="0" aria-label="Эпоха"><div class="ticks">${ERAS.map((e, i) => `<button data-i="${i}"><b>${e.y}</b><span>${e.t}</span></button>`).join("")}</div></div></div>
    <div class="tl card" id="tlc" hidden><label>Слева <select id="ea">${ERAS.map((e, i) => `<option value="${i}">${e.y} · ${e.t}</option>`).join("")}</select></label><span class="muted small" aria-hidden="true">⇆</span><label>Справа <select id="eb">${ERAS.map((e, i) => `<option value="${i}"${i === N ? " selected" : ""}>${e.y} · ${e.t}</option>`).join("")}</select></label></div>
    <div class="chips" id="lay" style="margin-top:12px">${[["border", "Граница района", "#1F2D25"], ["built", "Застройка", "#B07A5A"], ["gardens", "Сады", "#5D7F55"], ["roads", "Дороги", "#B49E74"], ["places", "Места с историей", "#1F2D25"]].map(([k, t, c]) => `<button class="chip" data-k="${k}" aria-pressed="true" style="--c:${c}"><span class="dot"></span>${t}</button>`).join("")}</div>
  </div><aside class="card gside" id="side" aria-live="polite"></aside></div></div>`
  const map = makeMap($("#map"), { label: "Карта изменений", houses: false, streets: false })
  const lay = { border: 1, built: 1, gardens: 1, roads: 1, places: 1 }
  // слои строятся один раз: дома по «времени появления», сады и дороги порциями
  const BINS = 12, bin = [...Array(BINS)].map(() => "")
  for (let i = 0, j = 0; i < GEO.b.length; i += 4, j++) bin[Math.min(BINS - 1, Math.floor(BIRTH[j] * BINS))] += `M${GEO.b[i]} ${GEO.b[i + 1]}h${GEO.b[i + 2]}v${GEO.b[i + 3]}h${-GEO.b[i + 2]}z`
  const r = rng(77), gardens = [...Array(16)].map((_, i) => { const cx = 150 + r() * 700, cy = 150 + r() * 750, rx = 50 + r() * 70; return { d: `M${cx - rx} ${cy}a${rx} ${rx * .7} 0 1 0 ${2 * rx} 0a${rx} ${rx * .7} 0 1 0 ${-2 * rx} 0`, k: i / 16 } })
  const defs = el("defs", {}, map.svg); defs.innerHTML = `<pattern id="orc" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="5" fill="#6E8F5F"/><circle cx="17" cy="16" r="4.5" fill="#86A374"/></pattern><clipPath id="cpB"><rect id="cpr" x="0" y="-2000" width="5000" height="6000"/></clipPath>`
  // очертания района: из ERAS[i].border, если граница известна, иначе по домам, которые уже стояли
  const NB = 72, OC = [480, 560], HC = []
  for (let i = 0; i < GEO.b.length; i += 4) HC.push([GEO.b[i] + GEO.b[i + 2] / 2, GEO.b[i + 1] + GEO.b[i + 3] / 2])
  const binOf = q => Math.floor((Math.atan2(q[1] - OC[1], q[0] - OC[0]) + Math.PI) / (2 * Math.PI) * NB) % NB
  const smooth = r => { for (let n = 0; n < 4; n++) r = r.map((x, k) => Math.max(x * .85, (r[(k + NB - 1) % NB] + 2 * x + r[(k + 1) % NB]) / 4)); return r }
  function radial(pts, pad) { const r = Array(NB).fill(0); pts.forEach(q => { const k = binOf(q); r[k] = Math.max(r[k], dist(q, OC)) }); return smooth(r).map(x => Math.max(70, x + pad)) }
  const dense = poly => poly.flatMap((a, i) => { const b = poly[(i + 1) % poly.length]; return [...Array(20)].map((_, k) => [lerp(a[0], b[0], k / 20), lerp(a[1], b[1], k / 20)]) })
  const OUT = ERAS.map(e => e.border ? radial(dense(e.border.map(ll => PJ(...ll))), 0) : radial(HC.filter((_, j) => BIRTH[j] < e.built), 24))
  const ptsOf = r => r.map((d, k) => { const a = (k + .5) / NB * 2 * Math.PI - Math.PI; return [OC[0] + Math.cos(a) * d, OC[1] + Math.sin(a) * d] })
  const curve = r => { const P = ptsOf(r), f = x => x.toFixed(1); let d = `M${f(P[0][0])} ${f(P[0][1])}`; for (let i = 0; i < NB; i++) { const a = P[(i + NB - 1) % NB], b = P[i], c = P[(i + 1) % NB], e = P[(i + 2) % NB]; d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}` } return d + "Z" }
  const areaOf = r => r.reduce((s, x, k) => s + .5 * x * r[(k + 1) % NB] * Math.sin(2 * Math.PI / NB), 0) * KM * KM
  const outlineAt = T => { const a = Math.floor(clamp(T, 0, N - .0001)), f = T - a; return OUT[a].map((x, k) => lerp(x, OUT[Math.min(N, a + 1)][k], f)) }
  function layerSet(parent) {
    const g = el("g", {}, parent), gg = el("g", {}, g), gr = el("g", {}, g), gh = el("g", {}, g)
    const gs = gardens.map(x => el("path", { d: x.d, fill: "url(#orc)", opacity: .9, style: "transition:opacity .4s" }, gg))
    const rs = [2, 1, 0].map(c => el("path", { d: STREETS[c], fill: "none", stroke: ["#D3C7A6", "#C6B68E", "#B49E74"][2 - c], "stroke-width": [1.8, 3.2, 6.5][2 - c], "stroke-linecap": "round", style: "transition:opacity .4s" }, gr))
    const hs = bin.map((d, i) => el("path", { d, fill: i > 8 ? "#B23A2E" : i > 5 ? "#B07A5A" : "#8A5A3B", style: "transition:opacity .35s" }, gh))
    el("path", { d: STREAMS, fill: "none", stroke: "#8FB2B8", "stroke-width": 3.5 }, g)
    const gb = el("g", { class: "border" }, g)
    const ghost = el("path", { fill: "none", stroke: "#1F2D25", "stroke-width": 2, "stroke-dasharray": "7 7", opacity: .45 }, gb)
    const line = el("path", { fill: "rgba(31,45,37,.05)", stroke: "#1F2D25", "stroke-width": 3.2, "stroke-linejoin": "round" }, gb)
    const lab = el("text", { "text-anchor": "middle", "font-size": 19, "font-family": "JetBrains Mono, monospace", fill: "#1F2D25", stroke: "#F3EEDF", "stroke-width": 5, "paint-order": "stroke", "letter-spacing": ".06em" }, gb)
    return { g, set(T) { const a = Math.floor(clamp(T, 0, N - .0001)), f = T - a, E = k => lerp(ERAS[a][k], ERAS[Math.min(N, a + 1)][k], f)
      const b = E("built"), gd = E("gardens"), rd = E("roads")
      hs.forEach((h, i) => h.style.opacity = lay.built ? clamp((b - i / BINS) * BINS, 0, 1) : 0)
      gs.forEach((x, i) => x.style.opacity = lay.gardens ? clamp((gd - gardens[i].k) * 6, 0, .9) : 0)
      rs.forEach((x, i) => x.style.opacity = lay.roads ? clamp((rd - [.75, .45, .05][i]) * 5, 0, 1) : 0)
      const ol = outlineAt(T), i = Math.round(T), top = ptsOf(ol).reduce((m, q) => q[1] > m[1] ? q : m)
      gb.style.display = lay.border ? "" : "none"
      line.setAttribute("d", curve(ol)); ghost.setAttribute("d", i ? curve(OUT[i - 1]) : ""); ghost.style.display = i && Math.abs(T - i) < .02 ? "" : "none"
      lab.setAttribute("x", top[0]); lab.setAttribute("y", top[1] + 30); lab.textContent = "ГРАНИЦА " + ERAS[i].y.toUpperCase()
      return { houses: Math.round(BIRTH.filter(x => x < b).length), gardens: Math.round(gd * 100), area: areaOf(ol) } } }
  }
  const A = layerSet(map.under), B = layerSet(map.under); B.g.setAttribute("clip-path", "url(#cpB)"); B.g.style.display = "none"
  const pins = PLACES.map((p, i) => map.pin(p.at, { color: "#1F2D25", size: 9, text: p.name, fs: 22, label: "История места: " + p.name, click: () => place(p) }))
  let T = 0, mode = "slide", ea = 0, eb = N, playing = 0
  function side(stats) {
    const i = Math.round(T), e = ERAS[i], prev = ERAS[i - 1]
    $("#side").innerHTML = `${mode === "slide" ? "" : `<span class="label">Сравнение</span>`}
      <h2 class="era">${mode === "slide" ? e.y : ERAS[ea].y + " → " + ERAS[eb].y}</h2><p class="lede" style="font-size:17px">${mode === "slide" ? e.t + ". " + e.note : "Слева " + ERAS[ea].t.toLowerCase() + ", справа " + ERAS[eb].t.toLowerCase() + "."}</p>
      <div class="kpi"><div><b>${stats.houses}</b><span>${(n => n % 10 === 1 && n % 100 !== 11 ? "дом" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "дома" : "домов")(stats.houses)}</span></div><div><b>${stats.gardens}%</b><span>садов осталось</span></div><div><b>${stats.area.toFixed(1).replace(".", ",")}</b><span>км² в границах</span></div></div>
      ${mode === "slide" ? `<div class="diff"><span class="label">Что изменилось${prev ? " с " + prev.y : ""}</span>${e.gain.map(x => `<div class="add"><b aria-hidden="true">+</b>${x}<span class="sr">, появилось</span></div>`).join("")}${e.loss.map(x => `<div class="del"><b aria-hidden="true">−</b>${x}<span class="sr">, исчезло</span></div>`).join("") || (i ? "" : `<div class="muted small">Это первая эпоха на карте.</div>`)}</div>
      ${e.voice ? `<div class="voice"><button class="play sm" id="vbtn" aria-label="Голос жителя об этом времени">${IC.play}</button><div><b>${e.voice[1]}</b><span class="small muted" id="vt"></span></div><canvas class="viz" id="vv" aria-hidden="true"></canvas></div>` : ""}` : ""}
      <div class="ask"><span>Помните, каким район был в эти годы?</span><a class="btn sm ghost" href="#/archive?add=1">Рассказать</a></div>`
    if (i !== vEra) { track && track.kill(); vEra = i; track = e.voice ? fakeTrack("geo-voice", M(e.voice[0]), 0, (t, on) => { const x = $("#vt"); if (x) x.textContent = on || t > 0 ? fmt(t) + (track.dur > 1 ? " / " + fmt(track.dur) : "") : ""; const b = $("#vbtn"); if (b && !on && b.dataset.on === "1") { b.innerHTML = IC.play; b.dataset.on = "0" } }) : null }
    const vb = $("#vbtn"); if (vb && track) { vb.innerHTML = track.on ? IC.pause : IC.play; vb.dataset.on = track.on ? "1" : "0"; vb.onclick = () => { track.toggle(); setTimeout(() => { vb.innerHTML = track.on ? IC.pause : IC.play; vb.dataset.on = track.on ? "1" : "0" }, 300) }; stopV && stopV(); stopV = viz($("#vv"), "#B7832B") }
  }
  let stopV = null, track = null, vEra = -1
  onLeave(() => { track && track.kill(); stopV && stopV() })
  function render() {
    let s
    if (mode === "slide") { s = A.set(T) } else { A.set(ea); s = B.set(eb) }
    const ei = mode === "slide" ? Math.round(T) : eb
    pins.forEach((g, k) => { const n = nameAt(PLACES[k], ei); g.style.display = lay.places && n ? "" : "none"; const t = $("text", g); if (t.textContent !== n) t.textContent = n })
    const key = mode + Math.round(T) + ea + eb + Object.values(lay).join("")
    if (key !== render.k) { render.k = key; side(s) } else { const k = $$(".kpi b", v); if (k[0]) { k[0].textContent = s.houses; k[1].textContent = s.gardens + "%"; k[2].textContent = s.area.toFixed(1).replace(".", ",") } }
    $("#t").value = T; $("#t").setAttribute("aria-valuetext", ERAS[Math.round(T)].y); $$(".ticks button", v).forEach((b, i) => b.classList.toggle("on", i === Math.round(T))); $$(".esw", v).forEach((b, i) => b.setAttribute("aria-selected", mode === "slide" ? i === Math.round(T) : i === ea || i === eb)); $("#esw").classList.toggle("cmp", mode === "curtain")
  }
  // шторка: правая часть карты показывает вторую эпоху
  function curtain() { if (mode !== "curtain") return; const p = +$("#curt").value / 100, V = map.svg.viewBox.baseVal; $("#cpr").setAttribute("x", V.x + V.width * p); $("#cbar").style.left = p * 100 + "%"; $("#cla").textContent = ERAS[ea].y; $("#clb").textContent = ERAS[eb].y }
  let raf = 0; const loop = () => { curtain(); raf = requestAnimationFrame(loop) }; raf = requestAnimationFrame(loop); onLeave(() => cancelAnimationFrame(raf))
  const dragC = e => { const r = $("#map").getBoundingClientRect(); $("#curt").value = clamp((e.clientX - r.left) / r.width * 100, 2, 98) }
  $("#cbar").addEventListener("pointerdown", e => { e.stopPropagation(); $("#cbar").setPointerCapture(e.pointerId); $("#cbar").onpointermove = dragC }); $("#cbar").addEventListener("pointerup", () => $("#cbar").onpointermove = null)
  $$("#mode button", v).forEach(b => b.onclick = () => { mode = b.dataset.m; $$("#mode button", v).forEach(x => x.setAttribute("aria-pressed", x === b)); const c = mode === "curtain"; B.g.style.display = c ? "" : "none"; ["#curt", "#cbar", "#cla", "#clb", "#tlc"].forEach(s => $(s).hidden = !c); $("#tl").hidden = c; render() })
  $("#ea").onchange = e => { ea = +e.target.value; render() }; $("#eb").onchange = e => { eb = +e.target.value; render() }
  $("#t").oninput = e => { stopPlay(); T = +e.target.value; render() }
  $$(".ticks button", v).forEach(b => b.onclick = () => animTo(+b.dataset.i))
  const pickEra = i => { i = clamp(i, 0, N); if (mode === "slide") animTo(i); else { eb = i; if (ea >= eb) ea = Math.max(0, eb - 1); $("#ea").value = ea; $("#eb").value = eb; render() } }
  $$(".esw", v).forEach(b => b.onclick = () => pickEra(+b.dataset.i))
  $("#eprev").onclick = () => pickEra((mode === "slide" ? Math.round(T) : eb) - 1); $("#enext").onclick = () => pickEra((mode === "slide" ? Math.round(T) : eb) + 1)
  const ek = e => { if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || $("#sheet").open) return; if (e.key === "ArrowRight") $("#enext").click(); if (e.key === "ArrowLeft") $("#eprev").click() }
  addEventListener("keydown", ek); onLeave(() => removeEventListener("keydown", ek))
  function animTo(to) { stopPlay(); const from = T, t0 = performance.now(), st = n => { const k = calm() ? 1 : clamp((n - t0) / 700, 0, 1); T = lerp(from, to, 1 - Math.pow(1 - k, 3)); render(); if (k < 1) requestAnimationFrame(st) }; requestAnimationFrame(st) }
  function stopPlay() { cancelAnimationFrame(playing); playing = 0; $("#tplay").innerHTML = IC.play; $("#tplay").setAttribute("aria-label", "Проиграть все эпохи") }
  $("#tplay").onclick = () => { if (playing) return stopPlay(); if (T >= N) T = 0; let last = performance.now(); $("#tplay").innerHTML = IC.pause; $("#tplay").setAttribute("aria-label", "Пауза"); const st = n => { T = Math.min(N, T + (n - last) / 2200); last = n; render(); if (T < N) playing = requestAnimationFrame(st); else stopPlay() }; playing = requestAnimationFrame(st) }
  $$("#lay .chip", v).forEach(c => c.onclick = () => { const k = c.dataset.k; lay[k] = !lay[k]; c.setAttribute("aria-pressed", !!lay[k]); render() })
  function place(p) {
    openSheet(`<span class="label">История места</span><h2 id="sheet-t">${p.name}</h2>
      <div class="ph" style="aspect-ratio:16/9">${art(placePic(p) || "house", PLACES.indexOf(p) + 8, p.name)}</div>
      <ol class="steps">${Object.entries(p.names).filter(([i, n], k, a) => !k || a[k - 1][1] !== n).map(([i, n]) => `<li><span class="label">${ERAS[i].y}</span><b>${n}</b></li>`).join("")}</ol>
      <p class="muted">${p.text || ""}</p>
      <div class="row2"><a class="btn sm ghost" href="#/?place=${p.id}">Все материалы о месте</a></div>
      <div class="ask"><span>Знаете, что здесь было раньше?</span><a class="btn sm" href="#/archive?add=1&place=${p.id}">Добавить воспоминание</a></div>`)
  }
  render(); onLeave(stopPlay)
}

PAGES.tastes = v => {
  const MON = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"]
  const T = id => TASTES.find(t => t.id === id)
  const months = d => [...new Set(d.uses.flatMap(u => T(u).m))]
  let m = 8, smap = null
  v.innerHTML = `<div class="wrap wide">${head("Вкусы", "Что растёт и что едят", "Апорт из колхозных садов, виноград над беседкой, перец с огорода и орехи на тротуаре.",
    `<a class="btn" href="#/archive?add=1">${IC.plus}Добавить вкус</a>`,
    "Покрутите круг сезонов, чтобы увидеть, что поспевает в этом месяце. Нажмите на карточку, чтобы открыть фото и рассказ. Карта слева показывает, где это сняли: наведите на карточку, и точка подсветится.")}
  <div class="ts"><div class="tleft"><div class="card pad wheelbox"><svg id="wh" viewBox="-260 -260 520 520" role="group" aria-label="Круг сезонов"></svg>
    <div class="row2" style="justify-content:center"><button class="ib" id="mp" aria-label="Предыдущий месяц">${IC.prev}</button><b id="mn" class="mname"></b><button class="ib" id="mx" aria-label="Следующий месяц">${IC.next}</button></div>
    <div class="legend">${TASTES.map(t => `<span><i style="background:${t.c}"></i>${t.name}</span>`).join("")}</div></div>
    <div class="card pad tshot"><span class="label">Где снято</span><div id="tmap" class="tsmap"></div></div></div>
    <div class="dgrid" id="dg"></div></div></div>`
  const W = $("#wh")
  function wheel() {
    let s = ""
    const p = (a, rr) => [Math.cos(a) * rr, Math.sin(a) * rr]
    for (let i = 0; i < 12; i++) { const a0 = (i / 12) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / 12) * Math.PI * 2 - Math.PI / 2, R = 245, r0 = 60, on = i + 1 === m
      s += `<path class="msec${on ? " on" : ""}" data-m="${i + 1}" d="M${p(a0, r0)}L${p(a0, R)}A${R} ${R} 0 0 1 ${p(a1, R)}L${p(a1, r0)}A${r0} ${r0} 0 0 0 ${p(a0, r0)}Z"/>`
      const [tx, ty] = p((a0 + a1) / 2, 228); s += `<text x="${tx}" y="${ty + 4}" text-anchor="middle" class="ml${on ? " on" : ""}">${MON[i].slice(0, 3)}</text>` }
    TASTES.forEach((t, k) => { const rr = 80 + k * 17; t.m.forEach(mm => { const a0 = ((mm - 1) / 12) * Math.PI * 2 - Math.PI / 2 + .03, a1 = (mm / 12) * Math.PI * 2 - Math.PI / 2 - .03; s += `<path d="M${Math.cos(a0) * rr} ${Math.sin(a0) * rr}A${rr} ${rr} 0 0 1 ${Math.cos(a1) * rr} ${Math.sin(a1) * rr}" stroke="${t.c}" stroke-width="11" stroke-linecap="round" fill="none" opacity="${t.m.includes(m) ? 1 : .2}"/>` }) })
    s += `<g transform="rotate(${((m - .5) / 12) * 360 - 90})"><line x1="64" x2="210" stroke="#1F2D25" stroke-width="2"/><circle cx="210" r="9" fill="#1F2D25"/></g>`
    const n = DISHES.filter(d => months(d).includes(m)).length
    s += `<circle r="56" fill="#FBF8EF" stroke="#D6CDB4"/><text y="-4" text-anchor="middle" class="wc">${n}</text><text y="18" text-anchor="middle" class="wcs">в сезоне</text>`
    W.innerHTML = s; $("#mn").textContent = MON[m - 1]
    $$(".msec", v).forEach(p => p.onclick = () => setM(+p.dataset.m))
    $$(".dcard", v).forEach(c => c.classList.toggle("off", !months(DISHES.find(d => d.id === c.dataset.id)).includes(m)))
    smap && smap.dim(new Set(DISHES.filter(d => months(d).includes(m)).map(d => d.id)))
  }
  function setM(x) { m = ((x - 1 + 12) % 12) + 1; wheel() }
  $("#mp").onclick = () => setM(m - 1); $("#mx").onclick = () => setM(m + 1)
  W.setAttribute("tabindex", 0); W.addEventListener("keydown", e => { if (e.key === "ArrowRight") setM(m + 1); if (e.key === "ArrowLeft") setM(m - 1) })
  const ang = e => { const r = W.getBoundingClientRect(), a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) + Math.PI / 2; return Math.floor(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 12) + 1 }
  W.addEventListener("pointerdown", e => { W.setPointerCapture(e.pointerId); setM(ang(e)); W.onpointermove = ev => { const k = ang(ev); if (k !== m) setM(k) } }); W.addEventListener("pointerup", () => W.onpointermove = null)
  // блюда
  const pinI = IC.pin.replace('class="icon"', 'class="icon" style="width:15px;height:15px;vertical-align:-3px"')
  $("#dg").innerHTML = DISHES.map((d, i) => `<button class="dcard" data-id="${d.id}" style="--d:${i * 40}ms"><span class="ph">${art(d.kind, i * 3 + 40, d.name)}<span class="sn">в сезоне</span></span><span class="dinfo"><b>${d.name}</b><span class="small muted">${pinI} ${d.where}</span></span></button>`).join("")
  $$(".dcard", v).forEach(c => c.onclick = () => dish(DISHES.find(d => d.id === c.dataset.id)))
  function dish(d) {
    const i = DISHES.indexOf(d), shots = d.shots.map(x => [M(x + ".webp"), 0]), story = d.uses.map(u => T(u).story).join(" ")
    const ms = months(d).sort((a, b) => a - b)
    openSheet(`<span class="label">${d.uses.map(u => T(u).name).join(", ")}</span><h2 id="sheet-t">${d.name}</h2>
      <div class="ph big" id="dbig">${art(d.big || d.kind, i * 3 + 40, d.name)}</div>
      <div class="thumbs"${shots.length > 1 ? "" : " hidden"}>${shots.map(([k, s], n) => `<button class="${n ? "" : "on"}" data-k="${k}" data-s="${s}" aria-label="Фото ${n + 1}"><span class="ph">${art(k, s, "")}</span></button>`).join("")}</div>
      <p>${story}</p>
      <dl class="meta"><dt>Где</dt><dd>${d.where}</dd><dt>Кто</dt><dd>${d.who}</dd><dt>Сезон</dt><dd>${ms.length === 12 ? "круглый год" : ms.map(x => MON[x - 1].toLowerCase()).join(", ")}</dd></dl>
      ${d.shot ? shotBlock("wmap", d.shot) : `<p class="small muted">Где это снято, пока неизвестно.</p>`}`, b => {
      $$(".thumbs button", b).forEach(t => t.onclick = () => { $("#dbig", b).innerHTML = art(t.dataset.k, +t.dataset.s, d.name); $$(".thumbs button", b).forEach(x => x.classList.toggle("on", x === t)) })
      d.shot && requestAnimationFrame(() => shotMap($("#wmap", b), d.shot, "Где снято: " + d.where))
    })
  }
  // где сняли блюда
  smap = shotsMap($("#tmap"), id => dish(DISHES.find(d => d.id === id)))
  smap && smap.set(DISHES.map(d => ({ id: d.id, ll: d.shot, label: d.name + " · " + d.where })))
  $$(".dcard", v).forEach(c => { c.addEventListener("pointerenter", () => smap && smap.hl(c.dataset.id, true)); c.addEventListener("pointerleave", () => smap && smap.hl(c.dataset.id, false)) })
  wheel()
}

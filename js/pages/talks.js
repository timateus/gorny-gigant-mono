PAGES.talks = v => {
  const Q = new URLSearchParams(location.hash.split("?")[1] || "")
  const saved = JSON.parse(localStorage.getItem("gg2-quotes") || "[]"), save = () => localStorage.setItem("gg2-quotes", JSON.stringify(saved))
  v.innerHTML = `<div class="wrap wide">${head("Интервью", "Голоса жителей", "Ятахун, семья Ивановых и Нона рассказывают о садах, школе, соседях и переменах.",
    "", "Выберите разговор слева. На карте точки показывают места, о которых рассказывают жители, а цифра на точке значит, сколько разговоров о нём. Места из выбранного разговора обведены. Пока идёт запись, загорается место, о котором речь. Нажмите на точку, чтобы прочитать пересказ и послушать нужный кусок. Справа части записи: нажмите на строку, чтобы перейти к ней. Значок кавычек сохраняет фразу на стену цитат внизу страницы.")}
  <div class="tk"><div class="people" id="people" role="list"></div>
    <section class="tkmap" aria-label="Места из интервью"><div id="tmap" class="tmapL"></div></section>
    <section class="card player" aria-label="Запись"><div id="ph"></div><div class="chips" id="ctp" aria-label="Темы разговора"></div>
      <div id="pw"><div class="pl2"><button class="play" id="pp" aria-label="Слушать">${IC.play}</button><div class="pbar" id="pbar" role="slider" tabindex="0" aria-label="Позиция записи"><i id="pfill"></i></div><span class="mono small" id="ptime">0:00</span></div>
      <canvas class="viz" id="pviz" aria-hidden="true" style="height:36px"></canvas></div>
      <p class="small muted" id="pnote"></p>
      <label class="tsearch">${IC.search}<input id="q" type="search" placeholder="Найти слово в разговоре" aria-label="Поиск по тексту интервью"><span class="small muted" id="qn"></span></label>
      <ol class="tr" id="tr"></ol></section></div>
  <section style="margin-top:40px" aria-labelledby="qw-h"><div class="sechead"><h2 id="qw-h" style="font-size:32px">Стена цитат</h2></div><div class="qwall" id="qwall"></div></section></div>`

  // ---------- карта мест из интервью: ведёт себя как карта на главной ----------
  const TPL = [...new Set(PEOPLE.flatMap(p => p.parts.map(x => x[3]).filter(Boolean)))].map(placeById)
  const talkers = pl => PEOPLE.filter(x => x.parts.some(q => q[3] === pl.id))
  const map = osmMap($("#tmap")), mk = new Map()
  if (map) TPL.forEach(pl => {
    const m = L.marker(LL(pl), { icon: L.divIcon({ className: "pmk-w", html: `<span class="pmk" style="--s:26px"><b></b></span><span class="pml">${esc(pl.name)}</span>`, iconSize: [0, 0] }), title: pl.name, alt: pl.name, keyboard: true, riseOnHover: true }).addTo(map)
    m.bindPopup(() => popup(pl), { className: "ppop", maxWidth: 340, minWidth: 280, autoPanPadding: [30, 30] })
    m.on("popupopen", e => { const el = e.popup.getElement(); $$("[data-pp]", el).forEach(b => b.onclick = () => { const x = PEOPLE.find(q => q.id === b.dataset.pp); if (who !== x) load(x); if (x.src) { track.seek(+b.dataset.t + .01); if (!track.on) toggle() } map.closePopup() }) })
    mk.set(pl.id, m)
  })
  function popup(pl) {
    const hist = [...new Set(Object.values(pl.names))].filter(n => n !== pl.name)
    return `<div class="ppw"><span class="label">${pl.kind}</span><h3>${pl.name}</h3>${hist.length ? `<p class="small muted">Раньше: ${hist.join(", ")}</p>` : ""}
      ${talkers(pl).map(x => { const q = x.parts.find(y => y[3] === pl.id); return `<div class="ppv"><b>${x.name}</b><q>${q[2]}</q><button class="btn sm ghost" data-pp="${x.id}" data-t="${q[0]}">${IC.play}${x.src ? "Слушать с " + fmt(q[0]) : "Открыть разговор"}</button></div>` }).join("")}
      <a class="small" href="#/?place=${pl.id}">Всё о месте на карте района</a></div>`
  }
  function marks(cur) {
    TPL.forEach(pl => { const e = mk.get(pl.id)?.getElement(); if (!e) return; $(".pmk b", e).textContent = talkers(pl).length; e.classList.toggle("me", who.parts.some(q => q[3] === pl.id)); e.classList.toggle("on", cur === pl.id) })
  }

  // ---------- люди и запись ----------
  let who = PEOPLE[0], track = null, stopV = null, line = -1
  const face = (p, s) => art(p.face || "portrait", PEOPLE.indexOf(p) + s, p.name)
  function people() {
    $("#people").innerHTML = PEOPLE.map(p => `<button class="person${p === who ? " on" : ""}" role="listitem" data-id="${p.id}" aria-pressed="${p === who}"><span class="ph">${face(p, 20)}</span><span><b>${p.name}</b><span class="small muted">${p.about}</span></span></button>`).join("")
    $$(".person", v).forEach(b => b.onclick = () => load(PEOPLE.find(p => p.id === b.dataset.id)))
  }
  // несколько файлов подряд как одна запись
  function multiTrack(p, onTick) {
    const S = p.segs; let i = 0, want = false, cur = null
    const open = k => { cur && cur.kill(); i = k; cur = fakeTrack("talk", S[k].src, S[k].len, (t, on) => {
      if (want && !on && t >= S[i].len - .6) { if (i < S.length - 1) { open(i + 1); cur.play(); return } want = false }
      onTick(S[i].at + t, on || want) }) }
    open(0)
    const api = { get t() { return S[i].at + cur.t }, get on() { return cur.on || want }, dur: p.len,
      play() { want = true; cur.play() }, pause() { want = false; cur.pause() }, toggle() { api.on ? api.pause() : api.play() },
      seek(x) { x = clamp(x, 0, p.len - .1); let k = S.length - 1; while (k > 0 && x < S[k].at) k--; const was = api.on; if (k !== i) open(k); cur.seek(x - S[k].at); if (was) { want = true; cur.on || cur.play() } },
      kill() { want = false; cur.kill() } }
    return api
  }
  const quiet = { t: 0, on: false, dur: 0, seek() {}, toggle() {}, kill() {} }
  function load(p) {
    who = p; track && track.kill(); line = -1; people()
    $("#ph").innerHTML = `<div class="phd"><span class="ph">${face(p, 20)}</span><div><h2>${p.name}</h2><p class="small muted">${p.rec}${p.src ? ", " + fmt(p.len) : ""}</p></div></div>`
    $("#ctp").innerHTML = p.topics.map(t => `<span class="chip">${t}</span>`).join("")
    $("#pw").hidden = !p.src
    $("#pnote").innerHTML = p.src ? "" : `<a href="${p.link}" target="_blank" rel="noopener">Запись на Диске</a>, здесь пересказ.`
    $("#tr").innerHTML = p.parts.map((x, i) => `<li data-i="${i}"><button class="ts" data-s="${x[0]}"><span class="mono small">${p.src ? fmt(x[0]) : "·"}</span><span class="tx"><b>${esc(x[1])}.</b> <span class="tt">${esc(x[2])}</span></span></button><button class="ib sm keep" data-k="${i}" aria-label="Сохранить цитату">${IC.quote}</button></li>`).join("")
    $$(".ts", v).forEach(b => b.onclick = () => { const x = p.parts[+b.closest("li").dataset.i]; if (x[3]) mk.get(x[3]) && map.flyTo(LL(placeById(x[3])), Math.max(map.getZoom(), 16), { duration: calm() ? 0 : .6 }); if (!p.src) return; track.seek(+b.dataset.s + .01); if (!track.on) toggle() })
    $$(".keep", v).forEach(b => b.onclick = () => { const q = { t: p.parts[+b.dataset.k][2], who: p.name }; if (saved.some(x => x.t === q.t && x.who === q.who)) return toast("Эта цитата уже на стене"); saved.unshift(q); save(); wall(); toast("Цитата сохранена") })
    const tick = (t, on) => {
      $("#pfill").style.width = t / track.dur * 100 + "%"; $("#ptime").textContent = fmt(t) + " / " + fmt(track.dur); $("#pbar").setAttribute("aria-valuetext", fmt(t))
      const k = partAt(p, t); if (k !== line || (!on && $("#pp").dataset.on === "1")) { line = k; $$("#tr li", v).forEach((li, i) => li.classList.toggle("cur", i === k)); const c = $(`#tr li[data-i="${k}"]`); if (c && on) c.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" }); marks(on ? p.parts[k][3] : null) }
      if (!on && $("#pp").dataset.on === "1") { $("#pp").innerHTML = IC.play; $("#pp").dataset.on = "0" }
    }
    track = p.segs ? multiTrack(p, tick) : p.src ? fakeTrack("talk", p.src, p.len, tick) : quiet
    $("#pp").innerHTML = IC.play; $("#pp").dataset.on = "0"; search()
    marks(); const pts = [...new Set(p.parts.map(x => x[3]).filter(Boolean))].map(id => LL(placeById(id)))
    if (map && pts.length) map.flyToBounds(pts, { padding: [90, 90], maxZoom: 16, duration: calm() ? 0 : .8 })
  }
  function toggle() { track.toggle(); $("#pp").innerHTML = track.on ? IC.pause : IC.play; $("#pp").dataset.on = track.on ? "1" : "0"; $("#pp").setAttribute("aria-label", track.on ? "Пауза" : "Слушать") }
  $("#pp").onclick = () => { toggle(); setTimeout(() => { $("#pp").innerHTML = track.on ? IC.pause : IC.play; $("#pp").dataset.on = track.on ? "1" : "0" }, 400) }
  const seek = e => { const r = $("#pbar").getBoundingClientRect(); track.seek(clamp((e.clientX - r.left) / r.width, 0, 1) * track.dur) }
  $("#pbar").addEventListener("pointerdown", e => { seek(e); $("#pbar").setPointerCapture(e.pointerId); $("#pbar").onpointermove = seek }); $("#pbar").addEventListener("pointerup", () => $("#pbar").onpointermove = null)
  $("#pbar").onkeydown = e => { if (e.key === "ArrowRight") track.seek(track.t + 10); if (e.key === "ArrowLeft") track.seek(track.t - 10) }
  function search() {
    const q = $("#q").value.trim().toLowerCase(); let n = 0
    $$("#tr .tt", v).forEach((s, i) => { const t = who.parts[i][2]; if (!q) { s.textContent = t; return } const k = t.toLowerCase().indexOf(q); if (k < 0) { s.textContent = t; return } n++; s.innerHTML = esc(t.slice(0, k)) + "<mark>" + esc(t.slice(k, k + q.length)) + "</mark>" + esc(t.slice(k + q.length)) })
    $("#qn").textContent = q ? (n ? "совпадений: " + n : "не найдено") : ""
  }
  $("#q").oninput = search
  function wall() {
    $("#qwall").innerHTML = saved.length ? saved.map((q, i) => `<figure class="qcard" style="--r:${(i % 2 ? 1 : -1) * (.5 + (i % 3) * .4)}deg"><span class="tape" style="left:50%;top:-10px;margin-left:-43px"></span><blockquote>«${esc(q.t)}»</blockquote><figcaption class="label">${esc(q.who)}</figcaption><button class="ib sm" data-r="${i}" aria-label="Убрать цитату">${IC.x}</button></figure>`).join("")
      : `<div class="empty card pad"><p>Стена пока пустая. Нажмите на значок кавычек рядом со строкой, чтобы сохранить фразу.</p></div>`
    $$("[data-r]", v).forEach(b => b.onclick = () => { saved.splice(+b.dataset.r, 1); save(); wall() })
  }
  stopV = viz($("#pviz"), "#3F6F8A"); onLeave(() => { stopV(); track && track.kill() })
  load(PEOPLE.find(p => p.id === Q.get("p")) || PEOPLE[0]); wall()
  if (Q.has("t") && who.src) { track.seek(+Q.get("t") + .01) }
}

PAGES.archive = v => {
  const Q = new URLSearchParams(location.hash.split("?")[1] || "")
  const ERA_Y = ERAS.map(e => e.y), PL = [...new Set(PLACES.map(p => p.name))]
  const queue = JSON.parse(localStorage.getItem("gg2-queue") || "[]"), saveQ = () => localStorage.setItem("gg2-queue", JSON.stringify(queue))
  const S = { q: "", type: new Set(), era: "", place: "", status: "all", sort: "new", view: localStorage.getItem("gg2-view") || "grid", shown: 24 }
  const STEP = 24
  let amap = null; onLeave(() => amap && amap.map.remove())
  { const qp = Q.get("place"), name = placeById(qp)?.name || qp; if (name && Q.get("add") !== "1" && PL.includes(name)) S.place = name }
  v.innerHTML = `<div class="wrap wide">${head("Архив", "Всё, что мы собрали", "Фото, записи, документы и рассказы о районе.",
    `<button class="btn" id="addb">${IC.plus}Добавить материал</button>`, "Ищите по слову или сужайте выбор фильтрами слева. Кнопка с точкой рядом с сортировкой показывает материалы на карте, там, где их сняли. Клавиша / сразу ставит курсор в поиск. Всё, что вы добавите, появится на сайте после проверки.")}
  <div class="ar">
    <aside class="facets card pad" aria-label="Фильтры">
      <div class="fhead"><span class="label">Фильтры</span><button class="link sm" id="reset" hidden>Сбросить всё</button></div>
      <fieldset><legend>Тип</legend><div class="fl" id="f-type"></div></fieldset>
      <fieldset><legend>Время</legend><div class="eras" id="f-era"></div></fieldset>
      <fieldset><legend>Место</legend><select id="f-place" aria-label="Место"><option value="">Все места</option>${PL.map(p => `<option>${p}</option>`).join("")}</select></fieldset>
      <fieldset><legend>Статус</legend><div class="seg" id="f-status" role="group" aria-label="Статус"><button data-v="all">Все</button><button data-v="ok">Проверено</button><button data-v="check">На проверке</button></div></fieldset>
      <div class="mine" id="mine"></div>
    </aside>
    <section aria-label="Результаты">
      <div class="abar"><label class="asearch">${IC.search}<input id="q" type="search" autocomplete="off" placeholder="Например: сады, альбом, Ивановы" aria-label="Поиск по архиву" aria-controls="sug" aria-expanded="false"><ul class="sug" id="sug" role="listbox" hidden></ul></label>
        <select id="sort" aria-label="Сортировка"><option value="new">Сначала новые</option><option value="old">Сначала старые</option><option value="az">По названию</option></select>
        <div class="seg" role="group" aria-label="Вид"><button data-view="grid" aria-label="Плиткой">${IC.grid}</button><button data-view="list" aria-label="Списком">${IC.list}</button><button data-view="map" aria-label="На карте: где снято">${IC.pin}</button></div></div>
      <div class="pills" id="pills" aria-live="polite"></div>
      <div id="res"></div>
      <div class="more"><button class="btn ghost" id="moreb">Показать ещё</button></div>
    </section></div></div>`

  // ---------- фасеты ----------
  const match = (it, skip) => (skip === "q" || !S.q || (it.title + " " + it.place + " " + TYPES[it.type] + " " + it.era + " " + (it.text || "") + " " + (it.date || "")).toLowerCase().includes(S.q.toLowerCase()))
    && (skip === "type" || !S.type.size || S.type.has(it.type)) && (skip === "era" || !S.era || it.era === S.era)
    && (skip === "place" || !S.place || it.about.some(id => placeById(id).name === S.place))
    && (skip === "status" || S.status === "all" || it.status === S.status)
  const count = (key, f) => ARCH.filter(it => match(it, key) && f(it)).length
  function facets() {
    $("#f-type").innerHTML = Object.entries(TYPES).map(([k, t]) => { const n = count("type", it => it.type === k); return `<label class="fopt${n ? "" : " zero"}"><input type="checkbox" value="${k}" ${S.type.has(k) ? "checked" : ""}><span>${t}</span><i>${n}</i></label>` }).join("")
    const mx = Math.max(1, ...ERA_Y.map(y => count("era", it => it.era === y)))
    $("#f-era").innerHTML = ERA_Y.map(y => { const n = count("era", it => it.era === y); return `<button class="ebar${S.era === y ? " on" : ""}" data-y="${y}" aria-pressed="${S.era === y}" aria-label="${y}: ${n}"><i style="height:${8 + n / mx * 44}px"></i><span>${y.replace(/-е/g, "").replace(/^(\d{4})-.*/, "$1")}</span></button>` }).join("")
    $("#f-place").value = S.place
    $$("#f-status button", v).forEach(b => b.setAttribute("aria-pressed", b.dataset.v === S.status))
    $$("#f-type input", v).forEach(c => c.onchange = () => { c.checked ? S.type.add(c.value) : S.type.delete(c.value); go() })
    $$("#f-era .ebar", v).forEach(b => b.onclick = () => { S.era = S.era === b.dataset.y ? "" : b.dataset.y; go() })
  }
  $("#f-place").onchange = e => { S.place = e.target.value; go() }
  $$("#f-status button", v).forEach(b => b.onclick = () => { S.status = b.dataset.v; go() })
  $("#sort").onchange = e => { S.sort = e.target.value; go(true) }
  $$("[data-view]", v).forEach(b => b.onclick = () => { S.view = b.dataset.view; localStorage.setItem("gg2-view", S.view); go(true) })

  // ---------- результаты ----------
  const yearOf = it => ERA_Y.indexOf(it.era)
  function list() {
    const a = ARCH.filter(it => match(it))
    if (S.sort === "new") a.sort((x, y) => yearOf(y) - yearOf(x) || y.id - x.id)
    if (S.sort === "old") a.sort((x, y) => yearOf(x) - yearOf(y) || x.id - y.id)
    if (S.sort === "az") a.sort((x, y) => x.title.localeCompare(y.title, "ru"))
    return a
  }
  const hl = t => { if (!S.q) return esc(t); const k = t.toLowerCase().indexOf(S.q.toLowerCase()); return k < 0 ? esc(t) : esc(t.slice(0, k)) + "<mark>" + esc(t.slice(k, k + S.q.length)) + "</mark>" + esc(t.slice(k + S.q.length)) }
  const card = (it, i) => `<button class="acard${it.status === "check" ? " pending" : ""}" data-id="${it.id}" style="--d:${(i % STEP) * 25}ms"><span class="ph">${art(thumbOf(it), it.seed, it.title)}${it.type === "photo" ? "" : `<span class="tbadge">${TYPES[it.type]}</span>`}</span>
    <span class="ainfo"><b>${hl(it.title)}</b><span class="small muted">${it.date || it.era} · ${it.place}</span>${it.status === "check" ? `<span class="ameta"><em class="stamp sm">на проверке</em></span>` : ""}</span></button>`
  function go(keep) {
    if (!keep) S.shown = STEP
    const a = list(), n = a.length
    facets()
    const p = []
    if (S.q) p.push(["q", `«${esc(S.q)}»`]); S.type.forEach(t => p.push(["type:" + t, TYPES[t]])); if (S.era) p.push(["era", S.era]); if (S.place) p.push(["place", S.place]); if (S.status !== "all") p.push(["status", S.status === "ok" ? "Проверено" : "На проверке"])
    $("#pills").innerHTML = `<span class="count"><b>${n}</b> ${plural(n, "материал", "материала", "материалов")}</span>` + p.map(([k, t]) => `<button class="pill" data-k="${k}" aria-label="Убрать фильтр ${t}">${t}${IC.x}</button>`).join("")
    $("#reset").hidden = !p.length
    $$("#pills .pill", v).forEach(b => b.onclick = () => { const k = b.dataset.k; if (k === "q") { S.q = ""; $("#q").value = "" } else if (k.startsWith("type:")) S.type.delete(k.slice(5)); else if (k === "status") S.status = "all"; else S[k] = ""; go() })
    if (amap) { amap.map.remove(); amap = null }
    $("#res").className = "agrid " + S.view
    if (S.view === "map" && n) {
      $("#res").innerHTML = `<div class="amapw"><div id="amap" class="amap"></div></div>`
      amap = shotsMap($("#amap"), id => item(+id)); amap && amap.set(a.map(it => ({ id: it.id, ll: it.shot, label: it.title + " · " + it.era, c: it.status === "check" ? "#8A7F6A" : "#B23A2E" })))
      $(".more", v).hidden = true; $$("[data-view]", v).forEach(b => b.setAttribute("aria-pressed", b.dataset.view === S.view)); return
    }
    $("#res").innerHTML = n ? a.slice(0, S.shown).map(card).join("") : `<div class="empty card pad"><h3>Ничего не нашлось</h3><p class="muted">Попробуйте другое слово или уберите один из фильтров.</p><button class="btn sm ghost" id="clr">Сбросить фильтры</button></div>`
    $(".more", v).hidden = n <= S.shown
    $("#moreb").textContent = `Показать ещё ${Math.min(STEP, n - S.shown)}`
    $$(".acard", v).forEach(b => b.onclick = () => item(+b.dataset.id))
    $("#clr") && ($("#clr").onclick = reset)
    $$("[data-view]", v).forEach(b => b.setAttribute("aria-pressed", b.dataset.view === S.view))
  }
  function reset() { Object.assign(S, { q: "", era: "", place: "", status: "all" }); S.type.clear(); $("#q").value = ""; go() }
  $("#reset").onclick = reset
  $("#moreb").onclick = () => { const k = S.shown; S.shown += STEP; go(true); $$(".acard", v)[k]?.focus() }
  const plural = (n, a, b, c) => { const m = n % 100, d = n % 10; return m > 10 && m < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c }

  // ---------- поиск с подсказками ----------
  const WORDS = [...new Set(ARCH.flatMap(it => it.title.replace(/\d/g, "").trim().split(/\s+/)).concat(PL).filter(w => w.length > 3).map(w => w.toLowerCase()))]
  let si = -1, deb
  const sug = $("#sug"), qi = $("#q")
  function suggest() {
    const q = qi.value.trim().toLowerCase()
    const items = q ? [...ARCH.filter(it => it.title.toLowerCase().includes(q)).slice(0, 4).map(it => ["item", it.id, it.title, TYPES[it.type]]), ...WORDS.filter(w => w.startsWith(q) && w !== q).slice(0, 3).map(w => ["word", w, w, "слово"])] : []
    si = -1; sug.hidden = !items.length; qi.setAttribute("aria-expanded", !!items.length)
    sug.innerHTML = items.map(([k, id, t, s], i) => `<li role="option" id="sg${i}" data-k="${k}" data-id="${id}"><span>${hl(t)}</span><span class="small muted">${s}</span></li>`).join("")
    $$("li", sug).forEach(li => li.onpointerdown = e => { e.preventDefault(); choose(li) })
  }
  function choose(li) { sug.hidden = true; if (li.dataset.k === "item") return item(+li.dataset.id); qi.value = li.dataset.id; S.q = li.dataset.id; go() }
  qi.oninput = () => { suggest(); clearTimeout(deb); deb = setTimeout(() => { S.q = qi.value.trim(); go() }, 220) }
  qi.onkeydown = e => {
    const li = $$("li", sug)
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!li.length) return; si = (si + (e.key === "ArrowDown" ? 1 : -1) + li.length) % li.length; li.forEach((x, i) => x.setAttribute("aria-selected", i === si)); qi.setAttribute("aria-activedescendant", "sg" + si) }
    if (e.key === "Enter") { if (si >= 0 && li[si]) { e.preventDefault(); choose(li[si]) } else { sug.hidden = true; S.q = qi.value.trim(); go() } }
    if (e.key === "Escape") sug.hidden = true
  }
  qi.onblur = () => setTimeout(() => sug.hidden = true, 120)
  const kb = e => { if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); qi.focus() } }
  addEventListener("keydown", kb); onLeave(() => removeEventListener("keydown", kb))

  // ---------- карточка материала ----------
  function item(id) {
    const it = ARCH.find(x => x.id === id); if (!it) return
    const rel = ARCH.filter(x => x.id !== id && (x.place === it.place || x.era === it.era)).sort((a, b) => (b.place === it.place) - (a.place === it.place)).slice(0, 4)
    const idx = list().findIndex(x => x.id === id), L = list()
    const vid = it.media && it.type === "video", aud = it.media && it.type === "audio"
    const media = aud ? `<div class="pl2"><button class="play" id="ip" aria-label="Слушать">${IC.play}</button><canvas class="viz" id="iv" aria-hidden="true" style="height:36px;flex:1"></canvas></div>` : ""
    const chap = it.chapters && it.media ? `<h3 class="sh">Части записи</h3><ol class="chs">${it.chapters.map(([s, t]) => `<li><button class="link" data-cs="${s}"><span class="mono small">${fmt(s)}</span> ${esc(t)}</button></li>`).join("")}</ol>` : ""
    const big = vid ? `<video id="ivid" controls playsinline preload="metadata" poster="${it.thumb || ""}" src="${it.media}"></video>` : art(it.full || ART_OF[it.type], it.seed, it.title)
    openSheet(`<span class="label">${TYPES[it.type]} · № ${String(it.id + 1).padStart(3, "0")}</span><h2 id="sheet-t">${esc(it.title)}</h2>
      <div class="ph big${vid ? " vid" : ""}">${big}${it.status === "check" ? `<span class="stamp">на проверке</span>` : ""}</div>${media}
      <p>${esc(it.text || "")}</p>${chap}
      <dl class="meta"><dt>Когда</dt><dd>${esc(it.date || it.era)}</dd><dt>Источник</dt><dd>${esc(it.source || "")}${it.link ? ` · <a href="${it.link}" target="_blank" rel="noopener">открыть оригинал</a>` : ""}</dd><dt>Про место</dt><dd>${it.about.map(id => `<a href="#/?place=${id}">${placeById(id).name}</a>`).join(", ")}</dd><dt>Статус</dt><dd>${it.status === "ok" ? "Проверено" : "Ждёт проверки"}</dd></dl>
      ${it.shot ? shotBlock("ishot", it.shot) : ""}
      <div class="row2"><a class="btn sm ghost" href="#/?place=${it.about[0]}">Всё о месте «${placeById(it.about[0]).name}»</a><button class="btn sm ghost" id="cp">Скопировать ссылку</button></div>
      ${rel.length ? `<h3 class="sh">Рядом в архиве</h3><div class="rel">${rel.map(r => `<button data-r="${r.id}"><span class="ph">${art(thumbOf(r), r.seed, r.title)}</span><span class="small"><b>${esc(r.title)}</b><br><span class="muted">${r.place === it.place ? r.place : r.era}</span></span></button>`).join("")}</div>` : ""}
      <div class="row2 snav"><button class="btn sm ghost" id="pv" ${idx > 0 ? "" : "disabled"}>${IC.prev}Предыдущий</button><span class="small muted">${idx + 1} из ${L.length}</span><button class="btn sm ghost" id="nx" ${idx >= 0 && idx < L.length - 1 ? "" : "disabled"}>Следующий${IC.next}</button></div>`, b => {
      $$("[data-r]", b).forEach(x => x.onclick = () => item(+x.dataset.r))
      it.shot && requestAnimationFrame(() => shotMap($("#ishot", b), it.shot, "Где снято: " + it.title))
      $$("[data-cs]", b).forEach(x => x.onclick = () => { const s = +x.dataset.cs; if (vid) { const vv = $("#ivid", b); vv.currentTime = s; vv.play() } else { SND.play("sheet", it.media.split("#")[0], 1, s); $("#ip", b).innerHTML = IC.pause } })
      sheet.addEventListener("close", () => { const vv = $("#ivid", b); vv && vv.pause() }, { once: true })
      $("#pv", b).onclick = () => item(L[idx - 1].id); $("#nx", b).onclick = () => item(L[idx + 1].id)
      $("#cp", b).onclick = () => { const u = location.href.split("#")[0] + "#/archive?item=" + id; navigator.clipboard?.writeText(u).then(() => toast("Ссылка скопирована"), () => toast(u)) }
      if (media) { let stop = viz($("#iv", b), "#3E6B4A"); const ip = $("#ip", b); ip.onclick = () => { const on = SND.playing("sheet"); on ? SND.stop("sheet") : SND.play("sheet", it.media, 1); ip.innerHTML = on ? IC.play : IC.pause; ip.setAttribute("aria-label", on ? "Слушать" : "Пауза") }
        sheet.addEventListener("close", () => stop(), { once: true }) }
    })
  }

  // ---------- добавить материал ----------
  const DRAFT = "gg2-draft"
  function addForm() {
    const d = JSON.parse(sessionStorage.getItem(DRAFT) || "{}")
    if (!d.about && placeById(Q.get("place"))) d.about = Q.get("place")
    let step = 0
    const steps = ["Что это", "Где и когда", "О вас"]
    const draw = () => {
      openSheet(`<span class="label">Новый материал</span><h2 id="sheet-t">Поделиться с архивом</h2>
        <ol class="wiz" aria-label="Шаги">${steps.map((s, i) => `<li class="${i < step ? "done" : i === step ? "cur" : ""}" ${i === step ? 'aria-current="step"' : ""}><i>${i + 1}</i>${s}</li>`).join("")}</ol>
        <form id="af" novalidate>${[
          `<fieldset><legend class="small">Тип материала <span class="req">*</span></legend><div class="tpick">${Object.entries(TYPES).map(([k, t]) => `<label><input type="radio" name="type" value="${k}" ${d.type === k ? "checked" : ""} required><span>${art(ART_OF[k], 5, t)}<b>${t}</b></span></label>`).join("")}</div><p class="err" id="e-type"></p></fieldset>
           <label class="fld"><span>Название <span class="req">*</span></span><input name="title" value="${esc(d.title || "")}" maxlength="80" required aria-describedby="e-title h-title" placeholder="Например: бабушкин сад весной"><span class="small muted" id="h-title">Коротко, как вы бы подписали фото в альбоме</span><span class="err" id="e-title"></span></label>
           <div class="drop" id="drop" tabindex="0" role="button" aria-label="Выбрать файл"><b>Перетащите файл сюда</b><span class="small muted">или нажмите, чтобы выбрать</span><span class="fname" id="fname">${esc(d.file || "")}</span><input type="file" id="file" hidden></div>`,
          `<label class="fld"><span>Время <span class="req">*</span></span><select name="era" required aria-describedby="e-era"><option value="">Выберите период</option>${ERA_Y.map(y => `<option ${d.era === y ? "selected" : ""}>${y}</option>`).join("")}<option ${d.era === "Не знаю" ? "selected" : ""}>Не знаю</option></select><span class="err" id="e-era"></span></label>
           <fieldset class="fld pickf"><legend>Про какое место этот материал</legend><span class="small muted" id="h-pick">Отметьте место, о котором он рассказывает, даже если сняли или нашли его в другом месте. Можно выбрать несколько. Если нужного места нет, нажмите на карту, и мы добавим новую точку.</span>
             <div class="pickmap" id="pick" aria-describedby="h-pick"></div><div class="chips" id="picked" aria-label="Места из списка"></div>
             <input type="hidden" name="about" value="${esc(d.about || "")}"><input type="hidden" name="newll" value="${esc(d.newll || "")}">
             <label class="fld" id="nn" ${d.newll ? "" : "hidden"}>Как называется новое место<input name="newname" value="${esc(d.newname || "")}" maxlength="60" placeholder="Например: колонка у дома 12"></label></fieldset>
           <label class="fld">Расскажите, что здесь<textarea name="story" rows="4" maxlength="600" placeholder="Кто на фото, кто говорит, откуда этот документ">${esc(d.story || "")}</textarea><span class="small muted"><span id="cnt">${(d.story || "").length}</span> из 600</span></label>`,
          `<label class="fld"><span>Как вас подписать <span class="req">*</span></span><input name="name" value="${esc(d.name || "")}" required autocomplete="name" aria-describedby="e-name"><span class="err" id="e-name"></span></label>
           <label class="fld">Почта для ответа<input name="mail" type="email" value="${esc(d.mail || "")}" autocomplete="email" aria-describedby="e-mail h-mail"><span class="small muted" id="h-mail">Напишем, когда материал проверят. Можно оставить пустым.</span><span class="err" id="e-mail"></span></label>
           <label class="chk"><input type="checkbox" name="ok" ${d.ok ? "checked" : ""} required aria-describedby="e-ok"> Это мой материал, или у меня есть согласие людей на нём <span class="req">*</span></label><span class="err" id="e-ok"></span>
           <div class="note small">Перед публикацией материал посмотрит кто-то из команды. Обычно это занимает несколько дней.</div>`][step]}
        <div class="row2 wnav"><button type="button" class="btn ghost" id="wb">${step ? "Назад" : "Отмена"}</button><button class="btn" id="wn">${step < 2 ? "Дальше" : "Отправить на проверку"}</button></div></form>`, b => {
        const f = $("#af", b), F = f.elements
        const keep = () => { const fd = new FormData(f); for (const [k, x] of fd) d[k] = x; if (step === 2) d.ok = F.ok.checked; sessionStorage.setItem(DRAFT, JSON.stringify(d)) }
        f.oninput = () => { keep(); if (F.story) $("#cnt", b).textContent = F.story.value.length }
        const err = (n, t) => { const e = $("#e-" + n, b); if (e) e.textContent = t || ""; const i = f.elements[n]; if (i && i.setAttribute) i.setAttribute("aria-invalid", !!t) }
        $$("input,select", f).forEach(i => i.addEventListener("blur", () => check(i.name, true)))
        function check(n, soft) {
          const val = f.elements[n]
          if (n === "type" && !f.querySelector("[name=type]:checked")) return soft ? true : (err("type", "Выберите, что вы добавляете"), false)
          if (n === "title" && !F.title.value.trim()) return soft ? true : (err("title", "Добавьте название, хотя бы пару слов"), false)
          if (n === "era" && !F.era.value) return soft ? true : (err("era", "Выберите период или «Не знаю»"), false)
          if (n === "name" && !F.name.value.trim()) return soft ? true : (err("name", "Напишите имя или как вас подписать"), false)
          if (n === "mail" && F.mail.value && !/^\S+@\S+\.\S+$/.test(F.mail.value)) return err("mail", "Похоже, в адресе опечатка. Проверьте символ @ и точку"), false
          if (n === "ok" && !F.ok.checked) return soft ? true : (err("ok", "Без согласия мы не сможем опубликовать материал"), false)
          err(n); return true
        }
        const need = [["type", "title"], ["era"], ["name", "mail", "ok"]][step]
        if (step === 1) {
          const st = { about: (d.about || "").split(",").filter(id => placeById(id)), newll: d.newll ? d.newll.split(",").map(Number) : null }
          placePicker($("#pick", b), $("#picked", b), st, () => { F.about.value = st.about.join(","); F.newll.value = st.newll ? st.newll.join(",") : ""; $("#nn", b).hidden = !st.newll; keep() })
        }
        if (step === 0) {
          const dz = $("#drop", b), fi = $("#file", b), setF = file => { if (!file) return; d.file = file.name; $("#fname", b).textContent = file.name + " · " + Math.max(1, Math.round(file.size / 1024)) + " КБ"; keep() }
          dz.onclick = () => fi.click(); dz.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fi.click() } }
          fi.onchange = () => setF(fi.files[0])
          dz.ondragover = e => { e.preventDefault(); dz.classList.add("over") }; dz.ondragleave = () => dz.classList.remove("over")
          dz.ondrop = e => { e.preventDefault(); dz.classList.remove("over"); setF(e.dataTransfer.files[0]) }
          $$("[name=type]", f).forEach(r => r.onchange = () => { err("type"); keep() })
        }
        $("#wb", b).onclick = () => { if (!step) return sheet.close(); keep(); step--; draw() }
        f.onsubmit = e => {
          e.preventDefault(); keep()
          const bad = need.filter(n => !check(n)); if (bad.length) { const first = f.elements[bad[0]]; (first instanceof RadioNodeList ? first[0] : first).focus(); return }
          if (step < 2) { step++; return draw() }
          const btn = $("#wn", b); btn.disabled = true; btn.textContent = "Отправляем…"
          fetch("/api/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...d, ok: !!d.ok }) })
            .then(r => r.ok ? r.json() : Promise.reject(r.status)).then(row => {
            queue.unshift({ id: +row.id, title: d.title, type: d.type, era: d.era, stage: 0, at: Date.now() }); saveQ(); sessionStorage.removeItem(DRAFT)
            openSheet(`<div class="sent"><svg viewBox="0 0 64 64" class="tick" aria-hidden="true"><circle cx="32" cy="32" r="28"/><path d="M20 33l8 8 16-18"/></svg><h2 id="sheet-t">Спасибо!</h2><p>«${esc(d.title)}» ушёл на проверку. Статус можно смотреть в панели фильтров, в блоке «Ваши материалы».</p><div class="row2" style="justify-content:center"><button class="btn" id="more2">Добавить ещё</button><button class="btn ghost" id="cl2">Вернуться в архив</button></div></div>`, b2 => { $("#more2", b2).onclick = addForm; $("#cl2", b2).onclick = () => sheet.close() })
            mine(); toast("Материал отправлен на проверку")
          }).catch(() => { btn.disabled = false; btn.textContent = "Отправить на проверку"; toast("Не получилось отправить. Проверьте интернет и попробуйте ещё раз") })
        }
        const first = $("input:not([type=hidden]),select", f); first && first.focus({ preventScroll: true })
      })
    }
    draw()
  }
  $("#addb").onclick = addForm

  // ---------- ваши материалы и их статус ----------
  const STAGES = ["Получено", "Смотрим", "Опубликовано"]
  // статусы своих материалов берём из базы
  const STAGE_OF = { new: 0, review: 1, published: 2 }
  function syncQ() {
    const ids = queue.map(x => x.id).filter(n => n < 1e12); if (!ids.length) return
    fetch("/api/submit?ids=" + ids.join(",")).then(r => r.ok ? r.json() : []).then(rows => { let ch = false; rows.forEach(r => { const x = queue.find(q => q.id === +r.id), s = STAGE_OF[r.status]; if (x && s != null && x.stage !== s) { x.stage = s; ch = true } }); if (ch) { saveQ(); mine() } }).catch(() => {})
  }
  function mine() {
    $("#mine").innerHTML = queue.length ? `<span class="label">Ваши материалы</span>${queue.map((x, i) => `<div class="qi"><b class="small">${esc(x.title)}</b><ol class="stages">${STAGES.map((s, k) => `<li class="${k <= x.stage ? "on" : ""}">${s}</li>`).join("")}</ol>
      <div class="row2"><button class="link sm" data-del="${i}">Убрать из списка</button></div></div>`).join("")}` : ""
    $$("[data-adv]", v).forEach(b => b.onclick = () => { const x = queue[+b.dataset.adv]; x.stage++; saveQ(); mine(); toast(x.stage === 2 ? "Материал опубликован" : "Материал взяли на проверку") })
    $$("[data-del]", v).forEach(b => b.onclick = () => { const i = +b.dataset.del, x = queue.splice(i, 1)[0]; saveQ(); mine(); toast("Убрали «" + x.title + "»") })
  }

  go(); mine(); syncQ()
  if (Q.has("item")) item(clamp(+Q.get("item") || 0, 0, ARCH.length - 1))
  if (Q.get("add") === "1") addForm()
}

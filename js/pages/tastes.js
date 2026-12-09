// вкусы: к чему тянется то, что растёт во дворах. Соседи посчитаны заранее по моделям Epicure (data/epicure-tastes.json).
// прежняя страница (круг сезонов, карточки, карта): js/pages/tastes.before-epicure.js
PAGES.tastes = v => {
  const MON = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"]
  // known: слово, которое модель знает; без него это сорт, которого у неё нет
  const THINGS = [
    { key: "apple", name: "яблоко", known: "apple" },
    { key: "aport", name: "апорт", dish: "d4", maybe: [["apple", "яблоко"]] },
    { key: "limonka", name: "лимонка", dish: "d5", maybe: [["apple", "яблоко"], ["lemon", "лимон?"]] },
    { key: "grape", name: "виноград", known: "grape", dish: "d1" },
    { key: "walnut", name: "орех", known: "walnut", dish: "d3" },
    { key: "bell_pepper", name: "перец", known: "bell_pepper", dish: "d2" },
    { key: "cabbage", name: "капуста", known: "cabbage", dish: "d6", noPhoto: true }, // на снимке люди за столом, а не капуста: он внутри карточки
  ]
  const SIDES = [["kitchen", "на кухне"], ["molecules", "в молекулах"]]
  const D = id => DISHES.find(d => d.id === id)
  let data = null, cur = "apple", alive = true
  onLeave(() => alive = false)

  v.innerHTML = `<div class="wrap">${head("Вкусы", "Вкусы", "", `<a class="btn ghost" href="#/archive?add=1">${IC.plus}Добавить вкус</a>`)}
    <div class="tpk" role="group" aria-label="Что растёт">${THINGS.map(t => `<button data-key="${t.key}"${t.known ? "" : ` class="nw"`}>${t.name}</button>`).join("")}</div>
    <div class="pull" id="pull" aria-live="polite"></div>
    <p class="tcredit"><a href="https://huggingface.co/Kaikaku" target="_blank" rel="noopener">Epicure · Kaikaku · CC BY 4.0</a></p></div>`
  $$(".tpk button", v).forEach(b => b.onclick = () => show(b.dataset.key))

  function show(key) {
    cur = key
    // «лимон?» открывается только из «лимонки»: это другое слово, не яблоко
    const wrong = key === "lemon"
    const t = wrong ? { key, name: "лимон", known: "lemon", dish: "d5" } : THINGS.find(x => x.key === key)
    $$(".tpk button", v).forEach(b => b.setAttribute("aria-pressed", b.dataset.key === (wrong ? "limonka" : key)))
    const d = t.dish && D(t.dish), item = t.known && data.items[t.known]
    const photo = d && d.shots.length && !t.noPhoto ? `<button class="pphoto" aria-label="${d.name}"><span class="ph">${art(d.big, 1, d.name)}</span></button>` : ""
    const mid = `<div class="pmid"><h2>${t.name}</h2>${photo}
      ${item ? "" : `<span class="pnone">нет такого слова</span>`}
      ${t.maybe ? `<span class="pmaybe">${t.maybe.map(([k, n]) => `<button data-key="${k}">${n}</button>`).join("")}</span>` : ""}
      ${wrong ? `<span class="pmaybe"><button data-key="limonka">не то</button></span>` : ""}
      ${d ? `<button class="pdish">${d.where.toLowerCase().replace("ивановых", "Ивановых").replace("ноны", "Ноны")}</button>` : ""}</div>`
    const el = $("#pull")
    el.className = "pull" + (item ? "" : " none") + (wrong ? " wrong" : "")
    el.innerHTML = SIDES.map(([s, label]) => `<section class="pside ${s}" aria-label="${label}"><h3>${label}</h3>${item ? words(item, s) : blanks(s)}</section>`).join(mid)
    $$("[data-key]", el).forEach(b => b.onclick = () => show(b.dataset.key))
    $$(".pdish,.pphoto", el).forEach(b => b.onclick = () => dish(d))
    $$("[data-id]", el).forEach(w => {
      const on = x => $$(`[data-id="${w.dataset.id}"]`, el).forEach(y => y.classList.toggle("hot", x))
      w.onpointerenter = () => on(true); w.onpointerleave = () => on(false)
    })
  }
  // чем ближе, тем крупнее и тем ближе к середине
  function words(item, side) {
    const list = item[side], other = new Set(item[side === "kitchen" ? "molecules" : "kitchen"].map(x => x.id))
    const hi = list[0].s, lo = list[list.length - 1].s
    return `<ul>${list.map(x => {
      const k = ((x.s - lo) / (hi - lo || 1)).toFixed(3), go = x.id !== cur && THINGS.some(t => t.known === x.id)
      const tag = go ? "button" : "span"
      return `<li style="--k:${k}"><${tag} data-id="${x.id}"${go ? ` data-key="${x.id}"` : ""} class="${other.has(x.id) ? "both" : ""}" title="${x.id.replace(/_/g, " ")} · ${x.s.toFixed(2)}">${x.ru}</${tag}></li>`
    }).join("")}</ul>`
  }
  const blanks = side => `<ul aria-hidden="true">${[7, 5, 9, 4, 8, 6, 3, 7, 5].map((n, i) => `<li style="--k:${(1 - i / 8).toFixed(3)}"><i style="width:${side === "kitchen" ? n : 12 - n}ch"></i></li>`).join("")}</ul>`

  function dish(d) {
    const T = id => TASTES.find(t => t.id === id)
    const i = DISHES.indexOf(d), shots = d.shots.map(x => M(x + ".webp"))
    const ms = [...new Set(d.uses.flatMap(u => T(u).m))].sort((a, b) => a - b)
    openSheet(`<span class="label">${d.uses.map(u => T(u).name).join(", ")}</span><h2 id="sheet-t">${d.name}</h2>
      <div class="ph big" id="dbig">${art(d.big || d.kind, i * 3 + 40, d.name)}</div>
      <div class="thumbs"${shots.length > 1 ? "" : " hidden"}>${shots.map((k, n) => `<button class="${n ? "" : "on"}" data-k="${k}" aria-label="Фото ${n + 1}"><span class="ph">${art(k, 0, "")}</span></button>`).join("")}</div>
      <p>${d.uses.map(u => T(u).story).join(" ")}</p>
      <dl class="meta"><dt>Где</dt><dd>${d.where}</dd><dt>Кто</dt><dd>${d.who}</dd><dt>Сезон</dt><dd>${ms.map(x => MON[x - 1]).join(", ")}</dd></dl>
      ${d.shot ? shotBlock("wmap", d.shot) : `<p class="small muted">Где это снято, пока неизвестно.</p>`}`, b => {
      $$(".thumbs button", b).forEach(t => t.onclick = () => { $("#dbig", b).innerHTML = art(t.dataset.k, 0, d.name); $$(".thumbs button", b).forEach(x => x.classList.toggle("on", x === t)) })
      d.shot && requestAnimationFrame(() => shotMap($("#wmap", b), d.shot, "Где снято: " + d.where))
    })
  }

  fetch("data/epicure-tastes.json").then(r => { if (!r.ok) throw r.status; return r.json() })
    .then(j => { if (alive) { data = j; show(cur) } })
    .catch(() => { if (alive) $("#pull").textContent = "Не открылось." })
}

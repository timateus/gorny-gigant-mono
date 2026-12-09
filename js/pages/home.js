// главная: один случайный артефакт без контекста; клик открывает его карточку в архиве
let homeBag = [], homeCur = null
function homeNext() {
  if (!homeBag.length) { // колода: пока не показаны все, повторов нет
    homeBag = ARCH.map(it => it.id)
    for (let i = homeBag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[homeBag[i], homeBag[j]] = [homeBag[j], homeBag[i]] }
    if (homeBag.length > 1 && homeBag[homeBag.length - 1] === homeCur) homeBag.unshift(homeBag.pop())
  }
  return homeCur = homeBag.pop()
}

// случайный артефакт: бывшая главная, теперь по адресу #/random
PAGES.random = v => {
  v.innerHTML = `<div class="rnd"><div class="rnd-stage" id="rnd"></div><button class="link rnd-next" id="rnd-next">другой</button></div>`
  let stop = () => {}
  onLeave(() => stop())

  function show(id) {
    stop(); stop = () => {}
    const it = ARCH[id], box = $("#rnd"), href = "#/archive?item=" + id
    const link = (cls, inner) => `<a class="rnd-a ${cls}" href="${href}" aria-label="Изучить">${inner}</a>`
    if (it.type === "video" && it.media) box.innerHTML = link("pic", `<video muted playsinline preload="auto" poster="${it.thumb || ""}"></video>`)
    else if (it.type === "audio" && it.media) box.innerHTML = `<div class="rnd-snd"><button class="play" id="rnd-play" aria-label="Слушать">${IC.play}</button>${link("wave", `<canvas class="viz" aria-hidden="true"></canvas>`)}</div>`
    else if (it.full) box.innerHTML = link("pic", `<img src="${it.full}" alt="">`)
    else box.innerHTML = `<a class="rnd-a txt" href="${href}">${esc(it.text || it.title)}</a>` // факт без картинки: сам текст и есть артефакт

    $(".rnd-a", box).onclick = e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return
      // закрыли карточку: назад к тому же артефакту
      addEventListener("hashchange", () => sheet.addEventListener("close", () => { if (location.hash === href) history.back() }, { once: true }), { once: true })
    }

    const vid = $("video", box)
    if (vid) {
      const [src, fr] = it.media.split("#t="), [a, b] = (fr || "").split(",").map(Number)
      const again = () => { vid.currentTime = a || 0; vid.play().catch(() => {}) }
      vid.muted = true
      vid.onloadedmetadata = () => { vid.currentTime = a || 0; if (!calm()) vid.play().catch(() => {}) }
      vid.ontimeupdate = () => { if (b && vid.currentTime >= b) again() }
      vid.onended = again
      vid.src = src
      stop = () => { vid.pause(); vid.removeAttribute("src"); vid.load() }
    }

    const btn = $("#rnd-play", box)
    if (btn) {
      const unviz = viz($("canvas", box), "#000")
      const state = on => { btn.innerHTML = on ? IC.pause : IC.play; btn.setAttribute("aria-label", on ? "Пауза" : "Слушать") }
      btn.onclick = () => {
        if (SND.playing("home")) return SND.stop("home")
        const rec = SND.play("home", it.media, 1); state(true); if (rec) rec.onstop = () => state(false)
      }
      stop = () => { unviz(); SND.stop("home") }
    }
  }

  $("#rnd-next").onclick = () => show(homeNext())
  show(homeCur ?? homeNext()) // возврат из карточки показывает тот же артефакт
}

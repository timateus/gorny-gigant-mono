// Тихий фон из звуков аудиокарты: играет на всех страницах, замолкает, когда на сайте звучит что-то другое.
// Браузер не даёт включить звук сам, поэтому он начинается с первого клика или нажатия клавиши.
const AMBIENT = (() => {
  const LEVEL = .12, FADE = 2.5, KEY = "gg-ambient"
  let on = true; try { on = localStorage.getItem(KEY) !== "off" } catch (e) {}
  let ctx, bus, master, queue = [], last = "", want = null, wantVol = 1
  const live = new Set(), mine = new WeakSet(), others = new Set()

  // следим за любым другим звуком и видео на сайте
  const play0 = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () { if (!mine.has(this)) others.add(this); return play0.apply(this, arguments) }
  document.addEventListener("play", e => others.add(e.target), true)
  const busy = () => SND.count > 0 || [...others].some(m => !m.paused && !m.ended && !m.muted && m.volume > 0)
  const wanted = () => on && !document.hidden

  function pick() {
    if (!queue.length) queue = SOUNDS.map(s => s.src).sort(() => Math.random() - .5)
    if (queue.length > 1 && queue[queue.length - 1] === last) queue.unshift(queue.pop())
    return (last = queue.pop())
  }
  function track(src, vol = 1) {
    const a = new Audio(src || pick()), g = ctx.createGain(), t = { a, g, leaving: false, vol, src: src || "" }
    mine.add(a); live.add(t)
    ctx.createMediaElementSource(a).connect(g); g.connect(bus)
    g.gain.value = 0
    const fadeLen = () => Math.min(FADE, (a.duration || 9) / 3)
    const leave = () => { if (t.leaving) return; t.leaving = true; g.gain.setTargetAtTime(0, ctx.currentTime, fadeLen() / 3); track(want, wantVol) }
    const drop = () => { live.delete(t); g.disconnect() }
    a.onplaying = () => { if (!t.leaving) g.gain.setTargetAtTime(t.vol, ctx.currentTime, fadeLen() / 3) }
    a.ontimeupdate = () => { if (a.duration - a.currentTime < fadeLen()) leave() }
    a.onended = () => { leave(); drop() }
    a.onerror = () => { drop(); setTimeout(() => { if (!live.size) track() }, 5000) }
    if (wanted()) a.play().catch(() => {})
  }
  function update() {
    if (!ctx) return
    if (!wanted()) { live.forEach(t => t.a.pause()); return }
    if (ctx.state === "suspended") ctx.resume()
    live.forEach(t => { if (t.a.paused && !t.a.ended) t.a.play().catch(() => {}) })
    master.gain.setTargetAtTime(busy() ? 0 : LEVEL, ctx.currentTime, .35)
  }
  function start() {
    if (ctx || !on) return
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    bus = ctx.createDynamicsCompressor(); bus.threshold.value = -28; bus.ratio.value = 6 // чтобы машины не выскакивали
    master = ctx.createGain(); master.gain.value = 0
    bus.connect(master); master.connect(ctx.destination)
    track(want, wantVol); update()
  }
  // главная карта подсказывает, какой звук ближе: плавно меняем фон на него (src = null: снова случайный)
  function steer(src, vol = 1) {
    src = src || null
    if (src === want) { wantVol = vol; live.forEach(t => { if (!t.leaving && t.src === src) t.vol = vol }); return }
    want = src; wantVol = vol
    if (!ctx) return // пока тишина: начнём с нужного после первого клика
    live.forEach(t => {
      if (t.leaving) return
      t.leaving = true; t.g.gain.setTargetAtTime(0, ctx.currentTime, .7)
      setTimeout(() => { t.a.pause(); live.delete(t); t.g.disconnect() }, 4000)
    })
    track(want, wantVol)
  }

  const btn = document.createElement("button")
  btn.type = "button"; btn.id = "amb"; btn.textContent = "звук"
  const paint = () => { btn.setAttribute("aria-pressed", on); btn.setAttribute("aria-label", on ? "Выключить фоновый звук" : "Включить фоновый звук") }
  btn.onclick = () => {
    if (on && !ctx) return start()
    on = !on; try { localStorage.setItem(KEY, on ? "on" : "off") } catch (e) {}
    paint(); start(); update()
  }
  paint()
  document.head.insertAdjacentHTML("beforeend", `<style>#amb{position:fixed;top:max(6px,env(safe-area-inset-top));right:10px;z-index:60;font-size:14px;min-height:40px;padding:0 8px;color:#555}#amb[aria-pressed=false]{color:#999;text-decoration:line-through}</style>`)
  document.body.append(btn)

  const first = e => { if (e.target !== btn) start() }
  addEventListener("pointerdown", first, true); addEventListener("keydown", first, true)
  document.addEventListener("visibilitychange", update)
  setInterval(update, 300)

  return { steer, get source() { return ctx ? bus : null }, get state() { return { on, started: !!ctx, ctx: ctx?.state, gain: master ? +master.gain.value.toFixed(3) : 0, playing: [...live].filter(t => !t.a.paused).map(t => t.a.src.split("/").pop()), want: want && want.split("/").pop(), busy: busy() } } }
})()

// История по шагам: карта летит за прокруткой. Факты взяты из data.js (интервью, альбомы, выезды).
const STORY = [
  { ll: [76.9478, 43.2162], z: 14.5, line: "Здесь был сад." },
  { when: "1930-е", ll: [76.95661, 43.20375], z: 16, line: "Саженцы уезжали очень далеко.", img: "book_4", sound: "ivan_gardens_1930s.mp3", by: "Ивановы" },
  { when: "1939", ll: [76.951, 43.221], z: 17, line: "«Было ваше, стало наше». Дом из камыша и глины.", img: "iv_conversation", sound: "ivan_collective_farm.mp3", by: "Ивановы" },
  { when: "война", ll: [76.93839, 43.22428], z: 16, line: "Карточки. Дорогу, по его словам, строили пленные.", img: "book_5", sound: "ivan_road.mp3", by: "Ивановы" },
  { when: "школьные годы", ll: [76.94903, 43.21788], z: 17, line: "После линейки в сад.", img: "f4_135228", sound: "a_interview.mp3#t=1044,1079", by: "Ятахун" },
  { when: "школьные годы", ll: [76.94537, 43.22716], z: 17, line: "Через забор, полные пазухи яблок. Сторож отпускал.", img: "f1_09", by: "по рассказу Ноны" },
  { when: "2026", ll: [76.9493, 43.2157], z: 17, line: "Старый дом напротив нового.", img: "f1_00", img2: "f1_03", sound: "snd_birds_street.mp3" },
  { when: "2026", ll: [76.94936, 43.21985], z: 18, line: "Грецкие орехи на асфальте.", img: "f3_151509" },
  { when: "2026", ll: [76.9507, 43.2209], z: 18, line: "Звали уехать. Остались: здесь земля.", img: "iv_garden", sound: "ivan_why_stay.mp3", by: "Ивановы" },
]

PAGES.story = v => {
  const photo = f => f ? `<img src="${M(f + ".webp")}" alt="" loading="lazy" decoding="async">` : ""
  v.innerHTML = `<h1 class="sr">История</h1><div class="st">
    <div class="st-map" id="stmap"></div>
    <div class="st-steps">${STORY.map((s, i) => `<section class="st-step" data-i="${i}"><div class="st-card">
      ${s.when ? `<span class="st-when">${s.when}</span>` : ""}<p class="st-line">${s.line}</p>${photo(s.img)}${photo(s.img2)}
      ${s.by ? `<span class="st-by">${s.by}</span>` : ""}
      <button class="link st-next">${i === STORY.length - 1 ? "сначала" : "дальше"}</button></div></section>`).join("")}</div></div>`

  const steps = $$(".st-step", v), at = s => [s.ll[1], s.ll[0]]
  const m = osmMap($("#stmap"))
  let trail, dot, cur = -1
  if (m) {
    m.setMaxBounds(null); m.dragging.disable(); m.off("click focus")
    trail = L.polyline([], { color: "#000", weight: 2, dashArray: "2 6", interactive: false }).addTo(m)
    dot = L.circleMarker(at(STORY[0]), { radius: 10, color: "#fff", weight: 3, fillColor: "#000", fillOpacity: 1, interactive: false }).addTo(m)
  }
  // точка встаёт в свободную часть экрана: справа от текста, а на телефоне над ним
  const center = s => {
    const size = m.getSize(), narrow = size.x < 760
    return m.unproject(m.project(at(s), s.z).add(narrow ? [0, size.y * .27] : [-Math.min(size.x * .2, 230), 0]), s.z)
  }
  function show(i) {
    if (i === cur) return
    const first = cur < 0, s = STORY[i]; cur = i
    steps.forEach((x, k) => x.classList.toggle("on", k === i))
    if (m) {
      first || calm() ? m.setView(center(s), s.z, { animate: false }) : m.flyTo(center(s), s.z, { duration: 1.8 })
      dot.setLatLng(at(s)); trail.setLatLngs(STORY.slice(1, i + 1).map(at))
    }
    SND.stop("story")
    if (s.sound && !first && AMBIENT.state.on) SND.play("story", M(s.sound), .9)
  }
  // активен тот шаг, что пересекает середину экрана
  const pick = () => { const mid = innerHeight * .55; let i = 0; steps.forEach((x, k) => { if (x.getBoundingClientRect().top < mid) i = k }); show(i) }
  const go = i => steps[i].scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" })
  $$(".st-next", v).forEach((b, i) => b.onclick = () => go((i + 1) % STORY.length))
  const key = e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (d && !e.metaKey && !e.altKey) go(clamp(cur + d, 0, STORY.length - 1))
  }
  addEventListener("scroll", pick, { passive: true }); addEventListener("keydown", key)
  onLeave(() => { removeEventListener("scroll", pick); removeEventListener("keydown", key); SND.stop("story"); m && m.remove() })
  requestAnimationFrame(() => { m && m.safeSize(); pick() })
}

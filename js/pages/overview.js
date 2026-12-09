const SECTIONS = [
  ["audio", "Аудиокарта", "Как звучат улицы и дворы", "media/v_birds_s.webp", "#3E6B4A"],
  ["geo", "Географические изменения", "Сады, дома и дороги по эпохам", "media/book_5_s.webp", "#B7832B"],
  ["walks", "Маршруты", "Четыре выезда по району", "media/f1_02_s.webp", "#B23A2E"],
  ["tree", "Дерево событий", "Личное, район и страна", "media/f4_135236_s.webp", "#8A5A3B"],
  ["talks", "Интервью", "Голоса жителей", "media/iv_conversation_s.webp", "#3F6F8A"],
  ["surfaces", "Поверхности", "Кора, плитка, орехи на тротуаре", "media/f3_151352_s.webp", "#4E5A50"],
  ["tastes", "Вкусы", "Что растёт и что едят в районе", "media/iv_garden_s.webp", "#B23A2E"],
  ["archive", "Архив", "Всё собранное в одном месте", "media/f4_131953_s.webp", "#3E6B4A"],
]
const OVERVIEW = [
  ["media/book_4.webp", 3, "Сады у подножия гор", "0:00"], ["media/f1_02.webp", 5, "Улицы и дворы", "0:10"], ["media/f1_00.webp", 7, "Дома, которые помнят", "0:20"],
  ["media/iv_ivanovs_table.webp", 9, "Люди района", "0:30"], ["media/v_birds_s.webp", 11, "Как здесь звучит", "0:40"], ["media/f1_01.webp", 13, "Что меняется сейчас", "0:50"],
]
// прежняя главная (обзор, карта мест, разделы): #/overview
PAGES.overview = v => {
  v.innerHTML = `
  <section class="wrap hero2">
    <div><h1>Горный Гигант</h1>
      <div class="row2" style="margin-top:22px"><a class="btn" href="#ov">Смотреть обзор</a><a class="btn ghost" href="#places" id="tomap">Карта мест</a></div></div>
  </section>
  <section class="wrap" id="ov" aria-labelledby="ov-h">
    <div class="sechead"><div><h2 id="ov-h">Горный Гигант за минуту</h2></div></div>
    <div class="ovw">
      <div class="film" id="film">
        <div class="slides">${OVERVIEW.map(([k, s, t], i) => `<figure class="slide${i ? "" : " on"}" data-i="${i}">${art(k, s, t)}</figure>`).join("")}</div>
        <button class="bigplay" id="bp" aria-label="Смотреть обзор">${IC.play}<span>Смотреть обзор</span></button>
        <div class="fctl"><button class="ib sm" id="fp" aria-label="Смотреть">${IC.play}</button><div class="fbar" id="fbar" role="slider" tabindex="0" aria-label="Перемотка" aria-valuemin="0" aria-valuemax="60">${OVERVIEW.map((_, i) => `<i style="left:${i / 6 * 100}%"></i>`).join("")}<b id="ffill"></b></div><span class="mono small" id="ft">0:00 / 1:00</span></div>
      </div>
      <ol class="chap" id="chap">${OVERVIEW.map(([k, s, t, tm], i) => `<li><button data-i="${i}" class="${i ? "" : "on"}"><span class="ph">${art(k, s, "")}</span><span><span class="mono small">${tm}</span><b>${t}</b></span></button></li>`).join("")}</ol>
    </div>
  </section>
  <section class="wrap wide" id="places" aria-labelledby="pmh">
    <div class="sechead"><div><h2 id="pmh">Что мы знаем о каждом месте</h2></div></div>
    <div id="pmroot"></div></section>
  <section class="wrap" aria-labelledby="idx-h"><div class="sechead"><h2 id="idx-h">Разделы</h2></div>
    <div class="index">${SECTIONS.map(([k, t, d, a, c], i) => `<a class="icard reveal" href="#/${k}" style="--c:${c}"><span class="ph">${art(a, i + 2, "")}</span><span class="it"><b>${t}</b></span></a>`).join("")}</div></section>
  <section class="wrap"><div class="cta card reveal"><div><h2>Есть фото, письмо или история?</h2></div><a class="btn" href="#/archive?add=1">Добавить материал</a></div></section>`
  const Q = new URLSearchParams(location.hash.split("?")[1] || "")
  placesMap($("#pmroot"), Q.get("place"))
  if (Q.get("place")) requestAnimationFrame(() => $("#places").scrollIntoView())
  $(".hero2 .btn").onclick = e => { e.preventDefault(); $("#ov").scrollIntoView({ behavior: calm() ? "auto" : "smooth" }) }
  $("#tomap").onclick = e => { e.preventDefault(); $("#places").scrollIntoView({ behavior: calm() ? "auto" : "smooth" }) }

  // подборка: в покое кадры сменяются сами, по кнопке идёт «фильм» со звуком
  const DUR = 60, slides = $$(".slide", v), chap = $$("#chap button", v)
  let cur = 0, idle = 0
  const show = i => { if (i === cur) return; cur = i; slides.forEach((s, k) => s.classList.toggle("on", k === i)); chap.forEach((c, k) => c.classList.toggle("on", k === i)) }
  const track = fakeTrack("overview", "birds", DUR, (t, on) => {
    if (on) show(Math.min(5, Math.floor(t / 10)))
    $("#ffill").style.width = t / DUR * 100 + "%"; $("#ft").textContent = fmt(t) + " / 1:00"; $("#fbar").setAttribute("aria-valuenow", Math.round(t))
    const p = on ? IC.pause : IC.play; if ($("#fp").dataset.on !== String(on)) { $("#fp").innerHTML = p; $("#fp").dataset.on = on; $("#fp").setAttribute("aria-label", on ? "Пауза" : "Смотреть"); $("#film").classList.toggle("playing", on) }
  })
  const play = () => { clearInterval(idle); track.toggle(); $("#film").classList.add("started") }
  $("#bp").onclick = play; $("#fp").onclick = play
  chap.forEach(c => c.onclick = () => { const i = +c.dataset.i; track.seek(i * 10 + .01); show(i); if (!track.on) play() })
  const seek = e => { const r = $("#fbar").getBoundingClientRect(), t = clamp((e.clientX - r.left) / r.width, 0, 1) * DUR; track.seek(t); show(Math.min(5, Math.floor(t / 10))) }
  $("#fbar").addEventListener("pointerdown", e => { seek(e); $("#fbar").setPointerCapture(e.pointerId); $("#fbar").onpointermove = seek }); $("#fbar").addEventListener("pointerup", () => $("#fbar").onpointermove = null)
  $("#fbar").onkeydown = e => { const d = { ArrowRight: 5, ArrowLeft: -5 }[e.key]; if (d) { track.seek(track.t + d); show(Math.min(5, Math.floor(track.t / 10))) } }
  if (!calm()) idle = setInterval(() => { if (!document.hidden) show((cur + 1) % 6) }, 4200)
  onLeave(() => { clearInterval(idle); track.kill() })
}

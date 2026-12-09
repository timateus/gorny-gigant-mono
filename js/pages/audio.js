// аудиокарта: только карта, волна и спектрограмма того, что сейчас звучит
PAGES.audio = v => {
  v.innerHTML = `<div class="wrap wide amx"><h1 class="sr">Аудиокарта</h1>
    <div id="map" class="amx-map"></div>
    <canvas id="wave" class="amx-wave" role="img" aria-label="Форма волны"></canvas>
    <canvas id="spec" class="amx-spec" role="img" aria-label="Спектрограмма"></canvas></div>`
  const map = makeMap($("#map"), { label: "Аудиокарта" })
  const ripple = el("circle", { r: 0, fill: "none", stroke: "#000", "stroke-width": 2, opacity: 0 }, map.under)
  let cur = null
  requestAnimationFrame(() => map.fit(SOUNDS.map(s => s.at), 60, 1))
  const pins = SOUNDS.map((s, i) => ({ s, g: map.pin(s.at, { color: "#000", size: 9, label: `${CATS[s.cat].t}, звук ${i + 1}`, click: () => toggle(s) }) }))
  function toggle(s) {
    if (cur === s && SND.playing("one")) return SND.stop("one")
    cur = s; SND.play("one", s.src, .9)
    ripple.setAttribute("cx", s.at[0]); ripple.setAttribute("cy", s.at[1])
  }

  // что слушаем: выбранную точку, а если ничего не выбрано, фоновый звук
  let from = null, an = null, time, freq
  function listen() {
    const node = SND.count ? SND.analyser : AMBIENT.source
    if (node === from) return
    if (from && an) try { from.disconnect(an) } catch (e) {}
    from = node; an = null
    if (!node) return
    an = node.context.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = .5; an.minDecibels = -95; an.maxDecibels = -25
    node.connect(an); time = new Float32Array(an.fftSize); freq = new Uint8Array(an.frequencyBinCount)
  }

  const wave = $("#wave"), spec = $("#spec"), w = wave.getContext("2d"), g = spec.getContext("2d")
  const fit = c => { const d = devicePixelRatio || 1, W = Math.round(c.clientWidth * d), H = Math.round(c.clientHeight * d); if (c.width !== W || c.height !== H) { c.width = W; c.height = H } }
  let raf = 0, peak = .05, before = 0, owed = 0
  function draw(now) {
    listen(); fit(wave); fit(spec)
    const W = wave.width, H = wave.height
    if (an) { an.getFloatTimeDomainData(time); an.getByteFrequencyData(freq) }
    // волна: тихие записи растягиваются по высоте
    let max = 0; if (an) for (const x of time) max = Math.max(max, Math.abs(x))
    peak = Math.max(.05, max, peak * .97)
    w.clearRect(0, 0, W, H); w.beginPath(); w.lineWidth = devicePixelRatio || 1; w.strokeStyle = "#000"
    for (let x = 0; x < W; x++) { const y = H / 2 - (an ? time[Math.floor(x / W * time.length)] / peak : 0) * H * .46; x ? w.lineTo(x, y) : w.moveTo(x, y) }
    w.stroke()
    // спектрограмма: время идёт влево, снизу низкие частоты (60 Гц), сверху высокие (12 кГц), чем темнее, тем громче
    // скорость 80 пикселей в секунду при любой частоте кадров
    owed += Math.min(now - (before || now), 1000) * .08 * (devicePixelRatio || 1); before = now
    const step = Math.floor(owed); owed -= step
    const sw = spec.width, sh = spec.height
    if (step) g.drawImage(spec, -step, 0)
    g.fillStyle = "#fff"; g.fillRect(sw - step, 0, step, sh)
    if (an && step) for (let y = 0; y < sh; y += 2) {
      const hz = 60 * Math.pow(200, 1 - y / sh), val = freq[Math.min(freq.length - 1, Math.round(hz / (an.context.sampleRate / an.fftSize)))]
      if (val) { g.fillStyle = `rgba(0,0,0,${Math.pow(val / 255, 1.6)})`; g.fillRect(sw - step, y, step, 2) }
    }
    const on = SND.playing("one"), r = (now / 25) % 60
    ripple.setAttribute("opacity", on ? 1 - r / 60 : 0); ripple.setAttribute("r", 10 + r)
    pins.forEach(p => $(".ring", p.g).setAttribute("r", on && p.s === cur ? 14 : 9))
    raf = requestAnimationFrame(draw)
  }
  raf = requestAnimationFrame(draw)
  onLeave(() => { cancelAnimationFrame(raf); if (from && an) try { from.disconnect(an) } catch (e) {} })
}

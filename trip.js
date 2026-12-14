'use strict'
;(() => {
  const glyphsExtra = {
    Target:
      '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3" fill="currentColor" stroke="none"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>',
    Scooter:
      '<circle cx="5" cy="18" r="3"/><circle cx="19" cy="18" r="3"/><path d="M2 13h8l2 4h2c0-4 2-6 5-6L16 4h-3M2 11h6V6H2zM16 4l3 1M16 14l3 4"/>',
    ArrowTurn: '<path stroke-width="2.7" d="M18 21V11q0-3-3-3H4M10 2L4 8l6 6"/>',
    Hand: '<path d="M7 14V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8q0 6-7 6-3 0-5-2l-5-7q1-3 3-1Z"/>',
  }
  function ic(i, n = 20) {
    if (!glyphsExtra[i]) return icon(i, n)
    return `<svg aria-hidden="true" class="icon" width="${n}" height="${n}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round">${glyphsExtra[i]}</svg>`
  }

  const view = document.createElement('dialog')
  view.setAttribute('aria-label', 'Delivery location')
  view.className = 'trip-host'
  view.style.cssText =
    'position:fixed;inset:0;border:0;width:100%;height:100dvh;max-width:100vw;max-height:100dvh;margin:0;padding:0;overflow:hidden;border-radius:0;background:#fff8ee;color:#321b12;animation:none'
  document.body.append(view)
  const host = document.createElement('div')
  view.append(host)
  const root = host.attachShadow({ mode: 'open' })
  const q = (sel) => root.querySelector(sel)
  const panel = document.createElement('section')
  const loaded = Promise.all(
    ['leaflet.css', 'trip.css'].map(
      (file) =>
        new Promise((resolve) => {
          const l = document.createElement('link')
          l.rel = 'stylesheet'
          l.href = base + file
          l.onload = () => resolve(true)
          l.onerror = () => resolve(false)
          root.append(l)
        }),
    ),
  )
  root.append(panel)
  let current,
    cache,
    loading = 0
  const connections = new Map()
  const toLL = (p) => [p.lat, p.lng]
  const scale = (n) => (n >= 1000 ? (n / 1000).toFixed(1) + ' km' : Math.round(n) + ' m')
  const spotIcon = `<svg viewBox="0 0 44 59" width="44" height="59"><ellipse cx="22" cy="54" rx="11" ry="4" fill="#582807" opacity=".22"/><path d="M22 55 C17 45 2 35 2 22 A20 20 0 1 1 42 22 C42 35 27 45 22 55Z" stroke="white" stroke-width="3" stroke-linejoin="round" fill="#ef6b05"/><g transform="translate(11,10)" color="white">${ic('House', 22)}</g></svg>`
  const north = `<div class="circle compass"><svg width="22" height="26" viewBox="0 0 22 26"><path d="M11 0L17 13H5Z" fill="#da4133"/><path d="M11 26L5 13H17Z" fill="#67676e"/></svg></div>`
  const controls = (small) =>
    `<div class="controls">${small ? '' : '<div class="box"><button aria-label="Zoom in" data-z="1">' + ic('Plus', 18) + '</button><hr><button data-z="-1" aria-label="Zoom out">' + ic('Minus', 18) + '</button></div>'}<button aria-label="Recenter" class="circle home">${ic(small ? 'Maximize' : 'Target', 22)}</button></div>`
  const pull = '<div class="pull"></div>'
  const tileMap = (overlay) =>
    `<div class="map"><div class="geo" aria-label="Delivery map"></div>${overlay}<button class="tilewarn" hidden>Map unavailable · Retry</button></div>`
  const action = (text, i, cls) => `<button class="btn ${cls}">${ic(i)}${text}</button>`
  function header(title, id) {
    const who = rider ? 'Delivery' : 'Customer'
    return `<header><div class="brand">${photo(S.settings.logo, 'mark')}<div class="word">${h(S.settings.brand || 'BOBA & SLICE')}</div></div><div class="barrole">${who}</div><div class="circle">${ic(rider ? 'Scooter' : 'CircleUserRound')}</div></header><div class="spread subhead"><div class="row"><button aria-label="Back" class="circle back" autofocus>${ic('ArrowLeft', 19)}</button><h1>${title}</h1></div>${id ? '<span class="id">' + number(id) + '</span>' : ''}</div>`
  }
  async function settings() {
    if (cache?.branch === branchId) return cache
    const branch = branchId
    const config = await api('delivery-map')
    if (branch !== branchId || !token) throw Error('Sign in again to use the map.')
    return (cache = { ...config, branch })
  }
  function leave() {
    ++loading
    if (!current) return
    const v = current
    current = null
    clearTimeout(v.search)
    panel.onclick = null
    v.observer?.disconnect()
    v.map?.remove()
    if (v.frame) cancelAnimationFrame(v.frame)
    if (v.sub && customer) {
      v.sub.socket.disconnect()
      connections.delete(v.id)
    }
    panel.replaceChildren()
    if (view.open) view.close()
  }
  view.addEventListener('cancel', (e) => {
    e.preventDefault()
    leave()
  })
  view.addEventListener('close', () => {
    if (!view.open) leave()
  })
  function open(kind, html, config, o) {
    leave()
    const v = (current = { kind, config, id: o?.id, follow: true })
    panel.className = 'screen ' + kind
    panel.innerHTML = html
    view.setAttribute('aria-label', q('h1').textContent)
    view.showModal()
    panel.scrollTop = 0
    q('.back').onclick = leave
    if (!window.L) {
      leave()
      throw Error('Map library unavailable. Refresh the app.')
    }
    const m = (v.map = L.map(q('.geo'), {
      zoomControl: false,
      attributionControl: false,
      zoomSnap: 0.05,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
    }))
    L.control.attribution({ prefix: false }).addTo(m)
    const tiles = L.tileLayer(config.tileUrl, {
      maxZoom: 19,
      keepBuffer: 0,
      updateWhenIdle: true,
      referrerPolicy: 'strict-origin-when-cross-origin',
      attribution:
        '© <a rel="noopener" target="_blank" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> ' +
        h(config.tileCredit),
    })
    const warn = q('.tilewarn')
    tiles.on('tileerror', () => (warn.hidden = false))
    warn.onclick = () => {
      warn.hidden = true
      tiles.redraw()
    }
    v.tiles = tiles
    v.observer = new ResizeObserver(() => {
      if (current === v) {
        m.invalidateSize({ pan: false })
        if (v.follow) v.fit?.()
      }
    })
    v.observer.observe(q('.geo'))
    m.on('dragstart zoomstart', () => {
      if (!v.fitting) v.follow = false
    })
    for (const b of root.querySelectorAll('[data-z]'))
      b.onclick = () => m.setZoom(m.getZoom() + Number(b.dataset.z))
    for (const b of root.querySelectorAll('.home'))
      b.onclick = () => {
        v.follow = true
        v.fit?.()
      }
    return v
  }
  function dest(v, p, movable) {
    if (v.dest) return v.dest.setLatLng(p)
    const icon = L.divIcon({
      className: 'dest',
      iconSize: [44, 59],
      iconAnchor: [22, 55],
      html: spotIcon + (movable ? '<span class="pinlabel">Drop-off pin</span>' : ''),
    })
    return (v.dest = L.marker(p, { draggable: movable, icon, title: 'Drop-off pin', autoPan: movable }).addTo(
      v.map,
    ))
  }
  function zone(f) {
    return f.elements.zone?.value || S.settings.zones[0]?.name
  }
  function field() {
    const p = S.me.profile
    const saved =
      p.dropoff && p.pinBranch === branchId && p.address
        ? JSON.stringify({ dropoff: p.dropoff, landmark: p.landmark, address: p.address })
        : ''
    return `<div class="stack" data-pin="${h(saved)}">${btn(saved ? 'Review drop-off' : 'Choose drop-off on map', 'dropoff', '', 'primary wide', 'MapPin')}<small class="pin-info">${saved ? h(p.landmark || 'Saved delivery pin') : 'Drag a pin or use your current location.'}</small></div>`
  }
  function fields(f, required) {
    const el = $('[data-pin]', f)
    if (el?.dataset.pin) {
      const data = JSON.parse(el.dataset.pin)
      if (data.address === f.elements.address.value.trim() && (!data.zone || zone(f) === data.zone))
        return { dropoff: data.dropoff, landmark: data.landmark }
    }
    if (required) throw Error('Choose and confirm a drop-off pin for this address and zone.')
    return {}
  }
  document.addEventListener('input', (e) => {
    const f = e.target.form
    if (!f || !['zone', 'address'].includes(e.target.name)) return
    const el = $('[data-pin]', f)
    if (!el) return
    el.dataset.pin = ''
    $('.pin-info', el).textContent = 'Confirm a pin for this address and zone.'
    $('button', el).innerHTML = ic('MapPin') + 'Choose drop-off on map'
  })
  clicks.dropoff = async (_, button) => {
    const f = button.form,
      tag = button.closest('[data-pin]'),
      seq = ++loading
    const cfg = await settings()
    if (!(await loaded).every(Boolean)) throw Error('Reload the app to load map styles.')
    if (!button.isConnected || seq !== loading || !modal.open) return
    const old = JSON.parse(tag.dataset.pin || 'null')
    const area = cfg.zones[zone(f)] || {},
      center = area.center || cfg.center,
      radius = area.radiusKm ?? cfg.radiusKm
    const fee = S.settings.zones.find((z) => z.name === zone(f))?.fee
    const v = open(
      'place',
      header('Delivery location') +
        `
   <div class="field search">${ic('Search', 19)}<input aria-label="Delivery address" maxlength="300" autocomplete="off" placeholder="Search or type your address" value="${h(f.elements.address.value)}"><button aria-label="Clear address">${ic('X', 16)}</button><div class="choices"></div></div>
   ${tileMap(controls(false) + '<button class="floating">' + ic('Target', 19) + 'Use my location</button>')}
   <div class="under">${pull}<div class="instruction">${ic('Hand', 17)}Drag the pin to your gate or entrance.</div>
    <div class="line"></div>
    <div class="row spot"><div class="box">${ic('MapPin', 24)}</div><div class="grow"><b></b><small></small></div><span class="pinmode"></span></div>
    <label><span class="label">House number or landmark <em>· optional</em></span><input class="field note" maxlength="180" value="${h(old?.landmark)}" placeholder="House no., gate or nearby landmark"></label>
    <div class="spread"><b>Delivery fee</b><strong>${cash(fee)}</strong></div>
    <div class="alert" role="status"></div>${action('Confirm drop-off', 'Check', 'action')}
   </div>`,
      cfg,
    )
    const input = q('.search input'),
      list = q('.choices'),
      note = q('.note'),
      status = q('.alert'),
      m = v.map
    let point = old?.dropoff ? L.latLng(toLL(old.dropoff)) : null,
      rev = 0
    const set = (pos, acc = 0, recenter = true) => {
      rev++
      status.textContent = ''
      point = L.latLng(pos)
      if (!v.dest) dest(v, point, true).on('dragend', (e) => set(e.target.getLatLng(), 0, false))
      else v.dest.setLatLng(point)
      if (recenter) v.fit()
      const out = radius > 0 && point.distanceTo(center) > radius * 1000
      q('.pinmode').classList.toggle('out', out)
      q('.pinmode').textContent = out ? 'Outside zone' : acc ? 'GPS ±' + Math.ceil(acc) + ' m' : 'Manual pin'
      if (out) status.textContent = 'Outside this zone. Move the pin or choose a different delivery zone.'
      q('.action').disabled = out
      showAddress()
    }
    function showAddress() {
      const [a, ...b] = input.value
        .trim()
        .split(',')
        .map((x) => x.trim())
      q('.spot b').textContent = a || 'Select a drop-off'
      q('.spot small').textContent =
        b.join(', ') ||
        (point ? point.lat.toFixed(5) + ', ' + point.lng.toFixed(5) : 'Search or tap a location on the map')
    }
    v.fit = () => {
      v.fitting = true
      m.setView(point || center, point ? 17 : area.zoom || cfg.zoom || 13, { animate: false })
      v.fitting = false
    }
    if (point) set(point)
    else {
      v.fit()
      showAddress()
      q('.pinmode').textContent = 'No pin'
      q('.action').disabled = true
    }
    if (radius > 0)
      L.circle(center, {
        radius: radius * 1000,
        color: '#d55d05',
        fill: false,
        weight: 2,
        dashArray: '6 8',
        interactive: false,
      }).addTo(m)
    v.tiles.addTo(m)
    m.on('click', (e) => {
      list.replaceChildren()
      set(e.latlng, 0, m.getZoom() < 14)
    })
    v.query = 0
    input.oninput = () => {
      list.replaceChildren()
      showAddress()
      const query = input.value.trim().toLowerCase()
      if (query.length < 2) return
      clearTimeout(v.search)
      const rev = ++v.query
      v.search = setTimeout(async () => {
        let matches
        try {
          matches = await api('find-place', { query: query.slice(0, 120) })
        } catch {
          if (current === v) status.textContent = 'Search unavailable. Tap the map and enter the address.'
          return
        }
        if (current !== v || rev !== v.query || input.value.trim().toLowerCase() !== query) return
        for (const [name, lat, lng] of matches.slice(0, 7)) {
          const b = document.createElement('button')
          b.textContent = name
          b.onclick = () => {
            input.value = name
            list.replaceChildren()
            input.blur()
            set([lat, lng])
          }
          list.append(b)
        }
        const source = document.createElement('small')
        source.className = 'sources'
        source.innerHTML =
          (matches.length ? 'Local results · ' : 'No match. Tap the map. · ') +
          '<a target="_blank" rel="noopener" href="https://www.geonames.org/">GeoNames</a> · © OpenStreetMap'
        list.append(source)
      }, 250)
    }
    q('.search>button').onclick = () => {
      input.value = ''
      input.oninput()
      input.focus()
    }
    input.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        const item = list.querySelector('button')
        if (item) item.click()
        else input.blur()
      }
    }
    panel.onclick = (e) => {
      if (!e.target.closest('.search')) list.replaceChildren()
    }
    q('.floating').onclick = () => {
      if (!navigator.geolocation) {
        status.textContent = 'GPS unavailable. Tap the map to place the pin.'
        return
      }
      const ticket = ++rev
      status.textContent = 'Getting your location…'
      navigator.geolocation.getCurrentPosition(
        ({ coords: c }) => {
          if (current !== v || rev !== ticket) return
          set([c.latitude, c.longitude], c.accuracy)
          if (c.accuracy > cfg.maxAccuracyMeters && !q('.action').disabled)
            status.textContent = 'Weak GPS signal. Adjust the pin at your entrance before confirming.'
        },
        (err) => {
          if (current === v && rev === ticket)
            status.textContent =
              (err.code === 1 ? 'Location permission denied. ' : 'GPS unavailable. ') +
              'Search or tap the map instead.'
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 },
      )
    }
    q('.action').onclick = async () => {
      if (!point) return
      const address =
        input.value.trim() ||
        note.value.trim() ||
        'Pinned drop-off · ' + point.lat.toFixed(6) + ', ' + point.lng.toFixed(6)
      const data = {
        dropoff: { lat: point.lat, lng: point.lng },
        address,
        zone: zone(f),
        landmark: note.value.trim(),
      }
      const snapshot = rev,
        b = q('.action')
      b.disabled = true
      try {
        await api('validate-pin', data)
        if (current !== v || !tag.isConnected || snapshot !== rev) return
        f.elements.address.value = address
        tag.dataset.pin = JSON.stringify(data)
        button.innerHTML = ic('MapPin') + 'Edit drop-off'
        $('.pin-info', tag).textContent = 'Pin confirmed · ' + (data.landmark || address)
        leave()
      } catch (e) {
        if (current === v) status.textContent = e.status ? e.message : 'Reconnect to confirm this pin.'
      } finally {
        b.disabled = false
      }
    }
  }

  let watch = null,
    lastFix = null,
    issue = '',
    attempted = false,
    extra = false,
    generation = 0,
    lastRequest = 0,
    readFix
  const active = (o) =>
    !!(
      o &&
      o.mode === 'Delivery' &&
      o.delivery === 'On the way' &&
      o.state === 'Ready' &&
      !o.blocked &&
      (!rider || o.mine)
    )
  function stopWatch() {
    if (watch !== null) navigator.geolocation.clearWatch(watch)
    generation++
    watch = null
    lastFix = null
    attempted = false
    extra = false
    readFix = null
  }
  function watchRider() {
    if (!rider || attempted || document.hidden || !connections.size) return
    attempted = true
    if (!navigator.geolocation) {
      issue = 'GPS unavailable'
      return
    }
    issue = 'Acquiring GPS…'
    const epoch = ++generation
    lastRequest = Date.now()
    readFix = (p) => {
      if (
        document.hidden ||
        !connections.size ||
        epoch !== generation ||
        (lastFix && p.timestamp <= lastFix.timestamp)
      )
        return
      if (!Number.isFinite(p.coords.accuracy) || p.coords.accuracy > (cache?.maxAccuracyMeters || 80)) {
        issue = 'Weak GPS · ±' + Math.round(p.coords.accuracy) + ' m'
        lastFix = null
      } else {
        issue = ''
        lastFix = p
        transmit()
      }
      update()
    }
    watch = navigator.geolocation.watchPosition(
      readFix,
      (err) => {
        if (epoch !== generation) return
        issue = err.code === 1 ? 'GPS denied · Tap to retry' : 'No GPS · Tap to retry'
        if (err.code === 1) readFix = null
        lastFix = null
        update()
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    )
  }
  function transmit() {
    if (!rider || !lastFix || document.hidden || Date.now() - lastFix.timestamp > 14000) return
    for (const s of connections.values()) {
      if (!s.socket.connected || !s.ready || s.sent === lastFix.timestamp || Date.now() - s.last < 3800)
        continue
      const { latitude: lat, longitude: lng, accuracy, heading } = lastFix.coords
      s.sent = lastFix.timestamp
      s.last = Date.now()
      s.socket.volatile.emit(
        'fix',
        { lat, lng, accuracy, heading, at: Math.round(s.sent + s.delta) },
        (r) => {
          if (r?.error) s.error = r.error
          if (r?.ok) {
            s.ack = Date.now()
            s.error = ''
          }
        },
      )
    }
  }
  // Some browsers only call the watcher after movement. Request a fresh
  // measurement when stationary. Never re-date or extrapolate the last fix.
  function refreshFix() {
    if (
      !rider ||
      !readFix ||
      extra ||
      document.hidden ||
      !connections.size ||
      Date.now() - Math.max(lastRequest, lastFix?.timestamp || 0) < 4000
    )
      return
    lastRequest = Date.now()
    const epoch = generation
    extra = true
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (epoch !== generation) return
        extra = false
        readFix?.(p)
      },
      (err) => {
        if (epoch !== generation) return
        extra = false
        if (err.code === 1) {
          readFix = null
          issue = 'GPS denied · Tap to retry'
          lastFix = null
        }
      },
      { maximumAge: 0, enableHighAccuracy: true, timeout: 8000 },
    )
  }
  function connect(id) {
    if (connections.has(id)) return connections.get(id)
    const socket = io(API, {
      forceNew: true,
      autoConnect: false,
      auth: { token, branch: branchId, id },
      transports: ['websocket', 'polling'],
      tryAllTransports: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 6000,
    })
    const s = { socket, id, ready: false, delta: 0, last: 0, sent: 0, ack: 0 }
    connections.set(id, s)
    socket.on('watching', (x) => {
      s.delta = x.now - Date.now()
      s.ready = true
      s.last = s.sent = 0
      transmit()
      update()
    })
    socket.on('location', (msg) => {
      if (!s.ready || !msg?.fix || s.record?.fix.at > msg.fix.at) return
      s.record = msg
      s.delta = msg.now - Date.now()
      if (current?.id === id) draw(current, msg)
      update()
    })
    socket.on('disconnect', () => {
      s.ready = false
      s.ack = 0
      update()
    })
    socket.on('connect_error', (err) => {
      s.ready = false
      if (err.data?.access === false) s.denied = true
      update()
    })
    socket.on('ended', () => {
      s.record = null
      s.ready = false
      s.denied = true
      if (current?.id === id) leave()
      connections.delete(id)
      if (!connections.size) stopWatch()
      schedule()
    })
    socket.connect()
    return s
  }
  function stop() {
    leave()
    for (const s of connections.values()) s.socket.disconnect()
    connections.clear()
    stopWatch()
    cache = null
  }
  function sync() {
    if (!token || !S.me) return stop()
    if (current?.id && (!order(current.id) || (current.sub && !active(order(current.id))))) leave()
    if (!rider) return
    const ids = new Set((S.orders || []).filter(active).map((o) => o.id))
    for (const [id, s] of connections)
      if (!ids.has(id)) {
        s.socket.disconnect()
        connections.delete(id)
      }
    if (!ids.size) {
      stopWatch()
      return
    }
    if (!cache) settings().catch(() => {})
    for (const id of ids) connect(id)
    watchRider()
  }
  document.addEventListener('visibilitychange', () => {
    if (!rider) return
    if (document.hidden) stopWatch()
    else sync()
  })
  window.addEventListener('pagehide', stop)
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) sync()
  })
  setInterval(() => {
    if (!token || document.hidden) return
    for (const s of connections.values()) {
      if (!s.socket.active && !s.socket.connected && Date.now() - (s.retry || 0) > 8000) {
        s.retry = Date.now()
        s.socket.connect()
      }
    }
    refreshFix()
    transmit()
    update()
  }, 1000)
  function contact(phone, asIcon) {
    const value = String(phone || '').replace(/[^\d+]/g, '')
    const valid = /^\+?\d{7,15}$/.test(value)
    return [
      ['tel', 'Call', 'Phone'],
      ['sms', 'SMS', 'MessageCircle'],
    ]
      .map(
        ([type, label, i]) =>
          `<a class="${asIcon ? 'box' : 'btn'}" aria-label="${label}" ${valid ? 'href="' + type + ':' + value + '"' : 'aria-disabled="true" title="Phone number unavailable"'}>${ic(i)}${asIcon ? '' : label}</a>`,
      )
      .join('')
  }
  function info(o) {
    const cod = o.method === 'COD'
    const payment = cod ? (rider ? 'COD to collect' : 'Cash on delivery') : o.method + ' · ' + o.payment
    const spot = `<div class="row spot">${rider ? '<div class="box">' + ic('House', 22) + '</div>' : ic('MapPin')}<div><b style="${rider ? '' : 'font-size:15px'}">${h(o.address)}</b><small>${h(o.landmark || o.instructions || o.zone)}</small></div></div>`
    const warn = '<div class="alert" role="status"></div>'
    if (rider)
      return `<div class="under">${pull}
   <div class="tripstats"><div><b>—</b><small>Time left</small></div><div><b>—</b><small>Distance</small></div><div><b>—</b><small>Arrival</small></div></div>
   <div class="line"></div>${spot}
   <div class="rail">${contact(o.phone, false)}${action('Recenter', 'Target', 'home')}</div>${warn}
   <div class="spread"><b>${h(payment)}</b><strong>${cash(o.total)}</strong></div>
   ${active(o) ? action('Complete delivery', 'CircleCheck', 'good') : o.delivery === 'Picked up' && !o.blocked ? action('Start delivery', 'Bike', 'good') : ''}</div>`
    const name = o.driver?.name || 'Assigned rider',
      mobile = o.driver?.phone
    const initials = name
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0])
      .join('')
      .toUpperCase()
    const support = /^\+?[\d ()-]{7,26}$/.test(S.settings.support) ? S.settings.support : ''
    return `<div class="under">${pull}
    <div class="progress">${[
      ['Check', 'Picked up', 'done'],
      ['Scooter', 'On the way', 'go'],
      ['House', 'Delivered', ''],
    ]
      .map(
        ([i, t, c]) =>
          '<div class="stage ' + c + '"><div class="circle">' + ic(i, 19) + '</div>' + t + '</div>',
      )
      .join('')}</div>
    <div class="line"></div>
    <div class="person"><div class="circle">${h(initials)}</div><div class="grow"><b>${h(name)}</b><small>${mobile ? 'Your delivery rider' : support ? 'Contact the store' : 'Rider number unavailable'}</small></div>${contact(mobile || support, true)}</div>${spot}${warn}
    <div class="spread cod">${h(payment)}<b>${cash(o.total)}</b></div></div>`
  }
  clicks.navigateTrip = clicks.trackRider = async (id) => {
    const seq = ++loading
    const cfg = await settings()
    if (!(await loaded).every(Boolean)) throw Error('Reload the app to load map styles.')
    const o = order(id)
    if (seq !== loading || !o || (customer && !active(o)) || (rider && (!o.mine || !o.address))) return
    const banner = rider
      ? ''
      : `<div class="statuspack"><div class="spread"><h1 class="bigeta">Finding rider</h1><span class="pill old"></span></div><p>Waiting for a GPS fix</p></div>`
    const overlay = rider
      ? `<div class="tip"></div>${north}${controls(false)}<button class="fresh old"></button>`
      : `<div class="fresh"></div>${controls(true)}`
    const v = open(
      rider ? 'ride' : 'track',
      header(rider ? 'Delivery route' : 'Order tracking', o.id) + banner + tileMap(overlay) + info(o),
      cfg,
      o,
    )
    v.point = o.dropoff
    if (o.dropoff) dest(v, toLL(o.dropoff), false)
    v.fit = () => {
      v.fitting = true
      const path = v.sub?.record?.road?.path || []
      const bounds = [...path]
      if (v.point) bounds.push(toLL(v.point))
      if (v.marker) bounds.push(v.marker.getLatLng())
      if (v.focus && v.marker) v.map.setView(v.marker.getLatLng(), 17, { animate: false })
      else if (bounds.length > 1)
        v.map.fitBounds(bounds, {
          maxZoom: 17,
          paddingTopLeft: [60, rider ? 101 : 72],
          paddingBottomRight: [65, 76],
          animate: false,
        })
      else v.map.setView(bounds[0] || cfg.center, bounds.length ? 17 : cfg.zoom || 5, { animate: false })
      v.fitting = false
    }
    if (active(o)) v.sub = connect(o.id)
    v.fit()
    v.tiles.addTo(v.map)
    if (rider) {
      for (const b of root.querySelectorAll('.home'))
        b.onclick = () => {
          v.follow = true
          v.focus = !!v.marker
          v.fit()
        }
      if (q('.good'))
        q('.good').onclick = () => {
          const o = order(id)
          leave()
          if (active(o)) clicks.deliver(id)
          else if (o.delivery === 'Picked up' && !o.blocked) clicks.depart(id)
        }
      q('.fresh').onclick = () => {
        if (!v.sub) return
        if (!v.sub.socket.connected) v.sub.socket.connect()
        stopWatch()
        watchRider()
        update()
      }
    }
    if (v.sub?.record) draw(v, v.sub.record)
    update()
  }
  function draw(v, msg) {
    const { fix, road } = msg
    const dest = L.latLng(toLL(fix)),
      m = v.map
    const heading = fix.heading ?? road?.heading
    const symbol = rider
      ? heading == null
        ? '<div class="gpsdot"></div>'
        : `<svg width="58" height="58" viewBox="-29 -29 58 58"><g transform="rotate(${Number(heading)})"><path d="M0-22 L18 18 0 10 -18 18Z" fill="#1b65e5" stroke="white" stroke-width="3.5" stroke-linejoin="round"/></g></svg>`
      : '<div class="scooter">' + ic('Scooter', 25) + '</div>'
    const html = '<div class="beacon">' + symbol + '</div>'
    if (!v.marker) {
      v.marker = L.marker(dest, {
        icon: L.divIcon({ className: 'pos', iconSize: [96, 96], iconAnchor: [48, 48], html }),
        interactive: false,
        zIndexOffset: 200,
      }).addTo(m)
    } else {
      v.marker.getElement().innerHTML = html
      if (v.frame) cancelAnimationFrame(v.frame)
      const start = v.marker.getLatLng(),
        t = performance.now()
      const smooth =
        fix.at - v.lastAt < 14000 &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches &&
        start.distanceTo(dest) < 220
      const animate = (now) => {
        if (current !== v) return
        const a = smooth ? Math.min(1, Math.max(0, (now - t) / 960)) : 1
        v.marker.setLatLng([start.lat + (dest.lat - start.lat) * a, start.lng + (dest.lng - start.lng) * a])
        if (v.focus && v.follow) m.panTo(v.marker.getLatLng(), { animate: false })
        if (a < 1) v.frame = requestAnimationFrame(animate)
      }
      animate(t)
    }
    v.lastAt = fix.at
    if (road) {
      if (!v.layers)
        v.layers = [
          ['#fff', 11],
          ['#1555c3', 8],
          ['#438bff', 5],
        ].map(([color, weight]) =>
          L.polyline(road.path, { color, weight, interactive: false, smoothFactor: 0 }).addTo(m),
        )
      else v.layers.forEach((layer) => layer.setLatLngs(road.path))
    } else {
      v.layers?.forEach((layer) => layer.remove())
      v.layers = null
    }
    if (v.follow && !v.focus) v.fit()
  }
  function guidance(r) {
    if (r.endGap > 35 && r.meters < 70)
      return ['Check the pin', 'Road ends ' + scale(r.endGap) + ' from the pin', 'MapPin']
    const n = r.next,
      modifier = n?.turn || '',
      meters = n?.meters
    if (!n || n.type === 'arrive')
      return [
        r.meters < 25 ? 'Near drop-off' : 'Continue for ' + scale(r.meters),
        r.street || 'Follow the blue route',
        'Navigation',
      ]
    const words = modifier.includes('left') ? 'left' : modifier.includes('right') ? 'right' : ''
    const direction =
      modifier === 'uturn'
        ? 'Make a U-turn'
        : n.type.includes('roundabout')
          ? 'Roundabout'
          : words
            ? (n.type === 'fork' || modifier.startsWith('slight') ? 'Keep ' : 'Turn ') + words
            : 'Continue'
    return [
      direction + (meters > 0 ? ' in ' + scale(meters) : ''),
      n.name || 'Follow the blue route',
      words ? 'ArrowTurn' : 'Navigation',
      words === 'left',
    ]
  }
  function update() {
    const v = current
    if (!v || v.kind === 'place') return
    const s = v.sub,
      rec = s?.record,
      fix = rec?.fix
    const age = fix ? Math.max(0, Date.now() + s.delta - fix.at) : Infinity
    const stale = age > 22000,
      live = !!(s?.ready && !stale)
    const shared = live && Date.now() - s.ack < 22000 && !issue
    const route = live && (!rider || shared) ? rec.road : null
    const mins = route ? Math.ceil(route.seconds / 60) : 0,
      duration = route ? (mins ? mins + ' min' : '<1 min') : '—',
      dist = route ? scale(route.meters) : '—'
    const eta = route ? timeText(fix.at + route.seconds * 1000).toUpperCase() : '—'
    const reason = !s
      ? 'Start delivery to share GPS.'
      : s.denied
        ? 'Tracking unavailable. Refresh orders.'
        : !s.ready
          ? 'Reconnecting…'
          : stale && fix
            ? 'Showing last position. Waiting for fresh GPS.'
            : !fix
              ? 'Waiting for the rider’s GPS.'
              : rec.preparing
                ? 'Preparing regional roads…'
                : rec.pending
                  ? 'Calculating route…'
                  : !route
                    ? 'Route unavailable. Retrying with the next GPS fix.'
                    : ''
    const text = !v.point ? 'No confirmed pin for this order. Check the address by phone.' : reason
    const warning = q('.alert')
    warning.textContent =
      !v.point || route?.endGap > 35 || s?.error
        ? !v.point
          ? text
          : s?.error || 'Nearest road ends ' + scale(route.endGap) + ' from the pin. Check the entrance.'
        : ''
    if (v.marker) v.marker.getElement().style.opacity = live ? '1' : '.6'
    v.layers?.forEach((line) => line.setStyle({ opacity: live ? 1 : 0.44 }))
    if (rider) {
      const g = route ? guidance(route) : [s ? 'Delivery route' : 'Drop-off preview', text, 'Navigation']
      q('.tip').innerHTML =
        `<span class="turn ${g[3] ? 'left' : ''}">${ic(g[2], 31)}</span><div><b>${h(g[0])}</b><small>${h(g[1])}</small></div>`
      const badge = q('.fresh')
      badge.classList.toggle('old', !shared)
      badge.innerHTML = shared
        ? '<i class="dot"></i>Sharing live · GPS ±' + Math.ceil(fix.accuracy) + ' m'
        : ic('Navigation', 16) +
          h(!s ? 'Sharing off' : !s.ready ? 'Reconnecting…' : issue || 'Waiting for GPS')
      const cells = root.querySelectorAll('.tripstats b')
      cells[0].textContent = duration
      cells[1].textContent = dist
      cells[2].innerHTML = h(eta).replace(/ (AM|PM)$/, ' <em>$1</em>')
    } else {
      q('.bigeta').innerHTML = route
        ? 'Arriving in <b>' + h(duration) + '</b>'
        : live
          ? 'On the way'
          : fix
            ? 'Last location'
            : 'Finding rider'
      q('.pill').classList.toggle('old', !live)
      q('.pill').innerHTML =
        '<i class="dot"></i>' + (live ? 'Live GPS' : s?.ready ? (fix ? 'GPS stale' : 'Waiting') : 'Offline')
      q('.statuspack p').innerHTML = route
        ? 'Estimated arrival <strong>' + h(eta) + '</strong> &nbsp;·&nbsp; ' + h(dist) + ' away'
        : h(text)
      q('.fresh').innerHTML =
        ic('Clock', 15) +
        (fix
          ? 'Updated ' + h(dateText(fix.at, { hour: 'numeric', minute: '2-digit', second: '2-digit' }))
          : 'No GPS update yet')
    }
  }
  window.deliveryMap = { sync, stop, field, fields }
})()

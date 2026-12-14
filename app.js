let live = false,
  retryTimer,
  loadingForm = false
async function refresh() {
  const seq = ++serial
  try {
    if (queueMode) {
      queueRows = await api('queue', null, { Authorization: 'Display ' + (get('queue') || '') })
      if (seq === serial) render()
      return
    }
    const next = await api('state')
    if (seq !== serial) return
    if (S.branch && kitchen && next.orders?.some((o) => o.state === 'Confirmed' && !byId(S.orders, o.id)))
      buzz()
    if (
      S.role === role &&
      S.branch === next.branch &&
      JSON.stringify({ ...S, now: 0 }) === JSON.stringify({ ...next, now: 0 }) &&
      el.children.length &&
      !busy
    )
      return
    S = next
    branchId = S.branch
    window.deliveryMap?.sync()
    if (modal.open && $('.order-alerts', modal)) $('.order-alerts', modal).innerHTML = alertsBody()
    if (rider && modal.open && modal.classList.contains('delivery-proof')) {
      const job = order(Number($('form', modal).dataset.form.split('|')[1]))
      if (!job?.mine || job.delivery !== 'On the way' || job.blocked) modal.close()
    }
    put('branch', branchId)
    if (!token && customer && ['Account', 'Orders', 'Favorites', 'Rewards'].includes(page)) page = home
    render()
    updateClocks()
  } catch (e) {
    if (e.status === 401) {
      if (queueMode) el.innerHTML = empty('Display expired', 'Open a new queue window from POS.')
      return
    }
    if (e.status === 404 && branchId !== 1) {
      branchId = 1
      put('branch', 1)
      return refresh()
    }
    if (!S.settings && !queueMode)
      el.innerHTML =
        '<main class="offline">' +
        brand() +
        empty('Store unavailable', h(e.message), 'CloudOff') +
        btn('Retry', 'refresh', '', 'primary', 'RefreshCw') +
        '</main>'
    if (online) problem(e)
    if (e instanceof TypeError || e instanceof ReferenceError) console.error(e)
  }
}
clicks.refresh = refresh
function schedule() {
  clearTimeout(updateTimer)
  updateTimer = setTimeout(refresh, 140)
}
async function listen() {
  clearTimeout(retryTimer)
  stream?.abort()
  if (!token || queueMode) return
  const controller = new AbortController()
  stream = controller
  try {
    const r = await fetch(API + '/api/events', {
      headers: headers(),
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!r.ok) throw Error('Stream unavailable')
    live = true
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer = ''
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += value
      let boundary
      while ((boundary = buffer.indexOf('\n\n')) >= 0) {
        if (buffer.slice(0, boundary).includes('event:')) schedule()
        buffer = buffer.slice(boundary + 2)
      }
    }
  } catch {
  } finally {
    if (stream === controller) {
      live = false
      if (token) {
        retryTimer = setTimeout(listen, 4000)
        schedule()
      }
    }
  }
}
clicks.changeBranch = async (id) => {
  const change = async () => {
    branchId = Number(id)
    put('branch', branchId)
    cart = []
    modal.close()
    page = home
    category = 0
    search = ''
    heroIndex = 0
    await refresh()
  }
  if (cart.length) return ask('Switch branch?', 'Your current cart will be cleared.', change)
  await change()
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]')
  if (!b || busy || loadingForm) return
  try {
    await clicks[b.dataset.act](b.dataset.key, b)
  } catch (e) {
    problem(e)
  }
})
document.addEventListener('submit', async (e) => {
  e.preventDefault()
  if (busy || loadingForm) return
  const f = e.target,
    [name, ...args] = f.dataset.form.split('|')
  if (!forms[name]) return
  loadingForm = true
  if (e.submitter) e.submitter.disabled = true
  try {
    await forms[name](Object.fromEntries(new FormData(f)), f, ...args)
  } catch (e) {
    problem(e)
  } finally {
    loadingForm = false
    if (e.submitter) e.submitter.disabled = false
  }
})
document.addEventListener('input', (e) => {
  const v = e.target,
    f = v.form
  if (v.id === 'search') {
    search = v.value
    render()
    return
  }
  if (!f) return
  const [a, k] = f.dataset.form.split('|')
  if (a === 'checkout' && !['mode', 'method', 'discount'].includes(v.name)) updateTotals(f)
  if (a === 'release' || a === 'deliver') showChange(f, order(k).total)
})
document.addEventListener('change', async (e) => {
  const v = e.target,
    f = v.form
  if (v.id === 'branch') return clicks.changeBranch(v.value)
  if (v.id === 'jump' && nav.some(([p]) => p === v.value)) return go(v.value)
  if (v.id === 'reportDate' && v.value) {
    reportDate = v.value
    render()
  }
  if (v.id === 'period') {
    period = +v.value
    render()
  }
  if (!f) return
  if (f.dataset.form === 'custom') readChoices(f)
  if (f.dataset.form === 'checkout') {
    if (v.name === 'mode') selectMode(f)
    if (v.name === 'method') selectPayment(f)
    if (v.name === 'discount')
      $('#manual').innerHTML =
        (v.value === 'Manual' ? numeric('Discount %', 'manual', 0, 1, 100) : '') +
        (v.value ? field('Reason or eligibility confirmation', 'reason') : '')
    updateTotals(f)
  }
})
function updateClocks() {
  if ($('#clock')) $('#clock').textContent = timeText(Date.now())
  for (const t of $$('[data-time]')) {
    const sec = Math.max(0, Math.floor((Date.now() - Number(t.dataset.time)) / 1000))
    t.textContent = [Math.floor(sec / 60), sec % 60].map((x) => String(x).padStart(2, '0')).join(':')
  }
}
window.addEventListener('online', () => {
  refresh()
  listen()
})
window.addEventListener('offline', () => {
  linkStatus(false)
  stream?.abort()
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    refresh()
    if (!live) listen()
  }
})
setInterval(updateClocks, 1000)
setInterval(() => {
  if (!document.hidden && (!live || queueMode || !online)) refresh()
}, 6500)
setInterval(() => {
  if (!document.hidden && live) refresh()
}, 45000)
if ('serviceWorker' in navigator)
  navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .catch(() => toast('App installation unavailable on this browser'))
refresh().then(listen)

'use strict'
const role = document.body.dataset.role,
  base = role === 'customer' ? './' : '../'
const API = ['localhost', '127.0.0.1'].includes(location.hostname)
  ? location.origin
  : 'https://milktea.mdmsportal.uk'
const $ = (q, el = document) => el.querySelector(q),
  $$ = (q, el = document) => Array.from(el.querySelectorAll(q))
const el = $('#app'),
  modal = $('#modal'),
  more = $('#more')
const key = 'boba:' + new URL(base, location).pathname + ':' + role
const get = (k) => sessionStorage.getItem(key + k),
  put = (k, v) => sessionStorage.setItem(key + k, v)
const h = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const icon = (i, size = 20) =>
  i
    ? `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${glyphs[i] || glyphs.CircleHelp}</svg>`
    : ''
const cash = (n) =>
  '₱' + (Number(n || 0) / 100).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const cents = (v) => Math.round(Number(v || 0) * 100)
const sum = (rows, fn) => rows.reduce((t, x) => t + fn(x), 0)
const day = (t) => new Date((t ?? Date.now()) + 28800000).toISOString().slice(0, 10)
const dateText = (t, style = { dateStyle: 'medium', timeStyle: 'short' }) =>
  t ? new Date(t).toLocaleString('en-PH', { timeZone: 'Asia/Manila', ...style }) : '—'
const timeText = (t) => dateText(t, { hour: 'numeric', minute: '2-digit' })
const number = (id) => '#BS-' + String(id).padStart(4, '0')
const img = (id) =>
  !id
    ? base + 'assets/mark.svg'
    : /^[1-9]$/.test(id)
      ? base + 'assets/' + id + '.webp'
      : API + '/media/' + encodeURIComponent(id)
const photo = (id, cl = 'thumb', alt = '') => `<img class="${cl}" src="${img(id)}" alt="${h(alt)}">`
const attr = (a, k = '') => `data-act="${a}" data-key="${h(k)}"`
const btn = (label, a, k = '', cl = 'soft', i = '', title = '') =>
  `<button type="button" class="${cl}" ${attr(a, k)} ${title ? 'aria-label="' + h(title) + '" title="' + h(title) + '"' : ''}>${icon(i)}${label}</button>`
const tap = (i, a, k = '', title = a, cl = 'square') => btn('', a, k, cl, i, title)
const navTo = (label, p, i, cl = 'soft') => btn(label, 'nav', p, cl, i)
const submit = (title, i = 'Check', cl = 'primary wide') =>
  `<button class="${cl}" type="submit">${icon(i)}${title}</button>`
const field = (label, k, v = '', type = 'text', extra = 'required') =>
  `<label>${label}<input type="${type}" name="${k}" value="${h(v)}" ${extra}></label>`
const moneyField = (label, k, v = '', extra = 'required min="0"') =>
  field(label, k, v === '' ? '' : (v / 100).toFixed(2), 'number', 'step="0.01" ' + extra)
const numeric = (label, k, v = '', min = 0, max = 100000000) =>
  field(label, k, v, 'number', `required min="${min}" max="${max}" step="1"`)
const fileField = (label, k, required = false) =>
  field(label, k, '', 'file', `accept="image/png,image/webp,image/jpeg" ${required ? 'required' : ''}`)
const area = (label, k, v = '', extra = '') =>
  `<label>${label}<textarea name="${k}" rows="3" ${extra}>${h(v)}</textarea></label>`
const options = (items, v = '') =>
  items
    .map((x) => {
      let [k, t] = Array.isArray(x) ? x : typeof x === 'object' ? [x.id, x.name] : [x, x]
      return `<option value="${h(k)}" ${String(k) === String(v) ? 'selected' : ''}>${h(t)}</option>`
    })
    .join('')
const select = (label, k, items, v = '', extra = 'required') =>
  `<label>${label}<select name="${k}" ${extra}>${options(items, v)}</select></label>`
const tick = (label, k, on = false, required = false) =>
  `<label class="tick"><input name="${k}" type="checkbox" ${on ? 'checked' : ''} ${required ? 'required' : ''}>${label}</label>`
const grid = (...parts) => '<div class="fields">' + parts.join('') + '</div>'
const row = (left, right = '', cl = '') =>
  `<div class="row ${cl}"><div>${left}</div><div>${right}</div></div>`
const stack = (s, cl = '') => `<div class="stack ${cl}">${s}</div>`
const bar = (s) => `<div class="bar">${s}</div>`
const titleRow = (t, controls = '') => row('<h2>' + t + '</h2>', controls, 'title')
const tile = (title, body, tools = '', cl = '') =>
  `<section class="panel ${cl}">${title ? titleRow(title, tools) : ''}${body}</section>`
const badge = (label, cl = '') =>
  `<span class="badge ${cl || (['Completed', 'Ready', 'Paid', 'Delivered', 'Approved', 'Received', 'Online'].includes(label) ? 'green' : ['Rejected', 'Cancelled', 'Failed', 'Returned', 'Low stock', 'Refunded'].includes(label) ? 'red' : ['Preparing', 'On the way'].includes(label) ? 'blue' : 'amber')}">${h(label)}</span>`
const empty = (title, desc = '', i = 'PackageOpen') =>
  `<div class="empty">${icon(i, 36)}<b>${title}</b><small>${desc}</small></div>`
const table = (heads, rows) =>
  rows.length
    ? `<div class="scroll"><table><thead><tr>${heads.map((x) => '<th>' + x + '</th>').join('')}</tr></thead><tbody>${rows.map((r) => '<tr>' + r.map((x) => '<td>' + x + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`
    : empty('No entries yet')
const metric = (name, value, i, cl = 'orange', extra = '') =>
  `<article class="metric ${cl}"><span class="bubble">${icon(i, 24)}</span><div><small>${name}</small><strong>${value}</strong>${extra}</div></article>`
const byId = (rows, id) => rows?.find((r) => r.id === Number(id))
const order = (id) => byId(S.orders, id)
const product = (id) => byId(S.products, id)
const titles = {
  customer: 'Order online',
  admin: 'Admin',
  pos: 'Cashier POS',
  delivery: 'Delivery',
  kitchen: 'Kitchen',
}
const navs = {
  customer: [
    ['Home', 'House'],
    ['Menu', 'NotebookText'],
    ['Orders', 'ClipboardList'],
    ['Account', 'CircleUserRound'],
    ['Cart', 'ShoppingCart'],
    ['Favorites', 'Heart'],
    ['Rewards', 'Gift'],
    ['Support', 'Headphones'],
  ],
  admin: [
    ['Dashboard', 'LayoutDashboard'],
    ['Products', 'ShoppingBag'],
    ['Inventory', 'Boxes'],
    ['Employees', 'Users'],
    ['Finance', 'Wallet'],
    ['Reports', 'ChartColumn'],
    ['Settings', 'Settings'],
    ['Orders', 'ClipboardList'],
    ['Approvals', 'ShieldCheck'],
    ['Purchasing', 'Truck'],
    ['Promotions', 'TicketPercent'],
    ['Branches', 'Store'],
    ['Audit', 'History'],
    ['Backups', 'Database'],
  ],
  pos: [
    ['POS', 'ShoppingCart'],
    ['Orders', 'ClipboardList'],
    ['Kitchen', 'ChefHat'],
    ['Delivery', 'Bike'],
    ['Payments', 'CreditCard'],
    ['Shift', 'Wallet'],
    ['Reports', 'ChartColumn'],
    ['Held carts', 'History'],
    ['Queue', 'MonitorPlay'],
  ],
  kitchen: [
    ['Kitchen Queue', 'ChefHat'],
    ['Pizza Station', 'Pizza'],
    ['Milk Tea Station', 'CupSoda'],
    ['History', 'History'],
    ['Recipe Guide', 'NotebookText'],
    ['Stock', 'Boxes'],
  ],
  delivery: [
    ['Home', 'House'],
    ['My Deliveries', 'ShoppingBag'],
    ['Remittance', 'Wallet'],
    ['Profile', 'CircleUserRound'],
    ['History', 'History'],
  ],
}
const nav = navs[role],
  home = nav[0][0],
  customer = role === 'customer',
  pos = role === 'pos',
  kitchen = role === 'kitchen',
  admin = role === 'admin',
  rider = role === 'delivery'
let token = get('token') || '',
  branchId = Number(get('branch') || 1),
  page = home,
  S = {},
  cart = [],
  category = 0,
  search = '',
  orderFilter = '',
  busy = false,
  online = navigator.onLine
let confirmModal,
  toastTimer,
  installPrompt,
  stream,
  updateTimer,
  serial = 0,
  queueMode = pos && location.hash === '#queue',
  pending = null
const clicks = {},
  forms = {}
function toast(msg, bad = false) {
  const t = $('#toast')
  t.textContent = msg
  t.className = 'show' + (bad ? ' error' : '')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (t.className = ''), 3700)
}
function problem(e) {
  if (modal.open && $('.errorline', modal)) {
    $('.errorline', modal).textContent = e.message
    $('.errorline', modal).scrollIntoView({ block: 'nearest' })
  } else toast(e.message, true)
}
function pop(title, body, form = '', cl = '') {
  if (more.open) more.close()
  modal.className = cl
  modal.innerHTML = `<div class="dialog-head"><h2 id="modalTitle">${title}</h2>${tap('X', 'dismiss', '', 'Close')}</div><form data-form="${form}" class="stack">${body}<div class="errorline" role="alert"></div></form>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function ask(title, detail, fn, action = 'Confirm', cl = 'primary') {
  confirmModal = fn
  pop(title, '<p>' + detail + '</p>' + submit(action, 'Check', cl + ' wide'), 'confirm')
}
forms.confirm = async () => {
  await confirmModal()
}
clicks.dismiss = () => modal.close()
clicks.theme = () => {
  document.documentElement.classList.toggle('dark')
  localStorage.setItem('boba-theme', document.documentElement.classList.contains('dark') ? 'dark' : 'light')
}
document.documentElement.classList.toggle('dark', localStorage.getItem('boba-theme') === 'dark')
function linkStatus(ok) {
  online = ok
  $('#connection').innerHTML = ok
    ? ''
    : icon('CloudOff') + 'Offline · Changes need a connection. Reconnecting…'
}
const headers = () => ({
  'X-Branch': String(branchId),
  ...(token ? { Authorization: 'Bearer ' + token } : {}),
})
async function api(path, data, extras = {}, blob = false) {
  let res
  const upload = data instanceof File
  try {
    res = await fetch(API + '/api/' + path, {
      headers: {
        ...headers(),
        ...(data ? { 'Content-Type': upload ? data.type : 'application/json' } : {}),
        ...extras,
      },
      method: data ? 'POST' : 'GET',
      body: data ? (upload ? data : JSON.stringify(data)) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(upload ? 60000 : 20000),
    })
  } catch {
    linkStatus(false)
    throw new Error('Connection lost. Check order history before retrying.')
  }
  linkStatus(true)
  if (blob && res.ok) return res.blob()
  const x = await res.json().catch(() => ({ error: 'Unexpected server response' }))
  if (!res.ok || x.error) {
    if (res.status === 401 && token && !queueMode) {
      reset()
      refresh()
    }
    throw Object.assign(new Error(x.error || 'Request failed'), { status: res.status })
  }
  return x
}
async function send(action, data = {}, message = 'Saved', after) {
  if (busy) return
  busy = true
  document.body.classList.add('busy')
  try {
    const payload = { ...data, action },
      signature = JSON.stringify(payload)
    if (pending && pending.signature !== signature) throw new Error('Resolve the previous submission first.')
    pending = pending || { key: crypto.randomUUID(), signature, payload, message, after }
    const r = await api('do', payload, { 'Idempotency-Key': pending.key })
    pending = null
    modal.close()
    if (after) after(r)
    toast(typeof message === 'function' ? message(r) : message)
    await refresh()
    return r
  } catch (e) {
    if (e.status && e.status < 500) pending = null
    if (pending)
      pop(
        'Submission unconfirmed',
        '<p>The server has not acknowledged this request. Retry with the same request ID to check the result.</p>' +
          btn('Retry safely', 'retryPending', '', 'primary', 'RefreshCw'),
      )
    throw e
  } finally {
    busy = false
    document.body.classList.remove('busy')
  }
}
clicks.retryPending = () => {
  if (pending) return send(pending.payload.action, pending.payload, pending.message, pending.after)
}
async function upload(file, purpose, old = '') {
  if (!file?.size) return old
  if (file.size > 5242880) throw Error('Choose a photo smaller than 5 MB')
  return (await api('upload/' + purpose, file)).id
}
function reset() {
  serial++
  window.deliveryMap?.stop()
  token = ''
  put('token', '')
  S = {}
  pending = null
  cart = []
  page = home
  stream?.abort()
  more.close()
  modal.close()
  el.innerHTML = ''
}
function go(p) {
  if (pending)
    return pop(
      'Submission unconfirmed',
      '<p>Check the original request safely before continuing.</p>' +
        btn('Retry safely', 'retryPending', '', 'primary', 'RefreshCw'),
    )
  if (customer && !token && ['Orders', 'Account', 'Favorites', 'Rewards'].includes(p)) return authDialog()
  if (p === 'Queue') {
    const tab = window.open('about:blank', '_blank')
    if (!tab) return toast('Allow the queue display window.', true)
    tab.opener = null
    for (const k of Object.keys(tab.sessionStorage))
      if (k.startsWith('boba:')) tab.sessionStorage.removeItem(k)
    return api('queue-link', {})
      .then((r) => {
        tab.sessionStorage.setItem(key + 'queue', r.token)
        tab.location.replace(new URL('./#queue', location).href)
      })
      .catch((e) => {
        tab.close()
        throw e
      })
  }
  if (p === 'Account' || p === 'Profile') {
    if (!customer && !rider) return accountDialog()
  }
  page = p
  category = 0
  search = ''
  orderFilter = ''
  more.close()
  modal.close()
  render()
  window.scrollTo(0, 0)
}
clicks.nav = go
function branchSelect() {
  return `<select id="branch" aria-label="Branch">${options(S.branches, branchId)}</select>`
}
function brand() {
  return `<div class="brand">${photo(S.settings?.logo, 'logo')}<div><strong>${h(S.settings?.brand || 'BOBA & SLICE')}</strong><small>${admin ? 'Restaurant Management' : titles[role]}</small></div></div>`
}
function authForm(signup = false) {
  return `${signup ? field('Name', 'name', '', 'text', 'required autocomplete="name"') : ''}
 ${field('Username or email', 'login', '', 'text', 'required autocomplete="username"')}
 ${field('Password', 'password', '', 'password', `required minlength="12" maxlength="128" autocomplete="${signup ? 'new' : 'current'}-password"`)}
 ${submit(signup ? 'Create account' : 'Sign in', 'ArrowRight')}
 ${customer ? btn(signup ? 'I already have an account' : 'Create a customer account', 'auth', signup ? '' : 'new', 'text') : ''}
 ${S.demo ? '<small>Demo only · ' + { pos: 'cashier', kitchen: 'chef', delivery: 'rider or rider2', admin: 'owner', customer: 'mia' }[role] + ' · Use the password from local setup.</small>' : ''}`
}
function authDialog(mode = '') {
  pop(mode ? 'Create account' : 'Welcome back', authForm(!!mode), mode ? 'signup' : 'login')
}
clicks.auth = authDialog
function loginPage() {
  return `<main class="login"><section class="login-hero">${brand()}<div><small>BOBA &amp; SLICE</small><h1>${titles[role]}</h1></div></section><section class="login-body stack">${brand()}<h1>Staff sign in</h1><form data-form="login" class="stack">${authForm()}</form>${btn('Install app', 'install', '', 'text', 'Download')}</section></main>`
}
forms.login = async (d, f) => {
  const r = await api('auth', { ...d, role, signup: f.dataset.form === 'signup', branch: branchId })
  token = r.token
  put('token', token)
  if (!customer) {
    branchId = r.branch
    put('branch', branchId)
  }
  modal.close()
  await refresh()
  listen()
}
forms.signup = forms.login
clicks.logout = async () => {
  try {
    await api('logout', {})
  } finally {
    reset()
    await refresh()
  }
}
clicks.switch = async (k) => {
  const r = await api('switch', { role: k }),
    url = new URL(base + (k === 'customer' ? '' : k + '/'), location)
  const other = 'boba:' + new URL(base, location).pathname + ':' + k
  sessionStorage.setItem(other + 'token', r.token)
  sessionStorage.setItem(other + 'branch', r.branch)
  location.assign(url)
}
function preferences() {
  return bar(
    btn('Theme', 'theme', '', 'soft', 'Moon') +
      btn('Install', 'install', '', 'soft', 'Download') +
      (token
        ? btn('Sign out', 'logout', '', 'soft', 'LogOut')
        : btn('Sign in', 'auth', '', 'soft', 'CircleUserRound')),
  )
}
function accountBody() {
  const u = S.me
  return stack(
    row('<b>' + h(u.name) + '</b><small>' + h(u.login) + '</small>', badge(titles[role])) +
      (S.branches.length > 1 ? branchSelect() : '') +
      btn('Edit profile & password', 'profile', '', 'soft', 'Pencil') +
      u.roles
        .filter((k) => k !== role)
        .map((k) => btn('Switch to ' + titles[k], 'switch', k, 'soft', 'ArrowRight'))
        .join('') +
      preferences(),
  )
}
function accountDialog() {
  if (!token) return authDialog()
  pop('My account', accountBody())
}
clicks.account = accountDialog
clicks.profile = () => {
  const u = S.me,
    p = u.profile
  pop(
    'Edit profile',
    field('Name', 'name', u.name) +
      field('Phone', 'phone', p.phone, 'tel', '') +
      area('Address', 'address', p.address) +
      (customer && S.settings.zones.length ? window.deliveryMap.field() : '') +
      (rider ? field('Vehicle', 'vehicle', p.vehicle, 'text', '') : '') +
      field('Current password to change', 'old', '', 'password', 'autocomplete="current-password"') +
      field('New password', 'password', '', 'password', 'minlength="12" autocomplete="new-password"') +
      submit('Save profile'),
    'profile',
  )
}
forms.profile = (d, f) =>
  send('profile', customer ? { ...d, ...window.deliveryMap.fields(f, false) } : d, 'Profile updated')
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installPrompt = e
})
clicks.install = async () => {
  if (installPrompt) {
    await installPrompt.prompt()
    installPrompt = null
  } else
    pop(
      'Install ' + titles[role],
      '<p>On iPhone or iPad, open this page in Safari, tap Share and choose Add to Home Screen. On Android or desktop, open the browser menu and choose Install app or Add to Home screen when available.</p>',
    )
}
// Approval pauses fulfillment. Only POS execution closes the financial record.
const pendingExecution = (o) => !!o.awaitingExecution || o.exception?.status === 'Approved'
const needsReturn = (o) => ['Picked up', 'On the way', 'Failed'].includes(o.delivery)
const isOpenOrder = (o) => !['Completed', 'Cancelled'].includes(o.state)
const fulfillmentActive = (o) => isOpenOrder(o) && !pendingExecution(o)
const riderJob = (o) =>
  isOpenOrder(o) &&
  o.delivery !== 'Returned' &&
  (!o.blocked || o.mine) &&
  (!pendingExecution(o) || needsReturn(o))
const kitchenJob = (o) =>
  ['Confirmed', 'Preparing', 'Ready'].includes(o.state) &&
  !pendingExecution(o) &&
  !needsReturn(o) &&
  o.delivery !== 'Returned'
function pendingText(o) {
  if (needsReturn(o)) return 'Approved · Awaiting return to store'
  if (['Submitted', 'Pending'].includes(o.remit)) return 'Approved · Settle COD first'
  return 'Approved · Awaiting cashier'
}
function orderStatus(o) {
  return pendingExecution(o) ? badge(pendingText(o), 'amber') : badge(o.state)
}
function currentAlerts() {
  return (S.orders || []).filter((o) =>
    rider ? riderJob(o) : pos ? fulfillmentActive(o) || pendingExecution(o) : fulfillmentActive(o),
  )
}
function countFor(n) {
  const orders = S.orders || []
  if (n === 'Orders')
    return orders.filter((o) => fulfillmentActive(o) && (!pos || (o.state === 'New' && !o.blocked))).length
  if (n === 'Cart') return sum(cart, (x) => x.qty)
  if (n === 'Approvals') return S.exceptions.filter((x) => x.status === 'Requested').length
  if (n === 'Payments')
    return orders.filter((x) => (x.payment === 'Review' && !x.blocked) || x.remit === 'Submitted').length
  if (n === 'My Deliveries') return orders.filter((x) => x.mine && riderJob(x)).length
  if (n === 'Held carts') return S.holds.length
  if (kitchen && n.includes('Station'))
    return orders.filter(
      (x) =>
        kitchenJob(x) &&
        !x.blocked &&
        x.state !== 'Ready' &&
        x.lines.some((l) => l.tasks.includes(n.startsWith('Pizza') ? 'Pizza' : 'Milk tea')),
    ).length
  return 0
}
function navItem([n, i], dock = false) {
  const count = countFor(n)
  const label = dock
    ? {
        'Kitchen Queue': 'Queue',
        'Pizza Station': 'Pizza',
        'Milk Tea Station': 'Milk tea',
        'My Deliveries': 'My jobs',
        Remittance: 'Remit',
      }[n] || n
    : n
  return btn(
    '<span>' + label + '</span>' + (count ? '<em>' + count + '</em>' : ''),
    'nav',
    n,
    'navitem ' + (page === n ? 'active' : ''),
    i,
  )
}
function summary() {
  const a = (S.orders || []).filter(kitchenJob)
  return (
    '<hr><h3>Order Summary</h3>' +
    ['Confirmed', 'Preparing', 'Ready']
      .map((s, i) =>
        row(
          '<i class="dot d' + i + '"></i>' + ['New Orders', 'Preparing', 'Ready'][i],
          a.filter((o) => o.state === s).length,
        ),
      )
      .join('') +
    row('Total Orders', a.length, 'sumrow')
  )
}
function shell(body) {
  const active = S.branches.find((x) => x.id === S.branch)
  const counter = customer ? countFor('Cart') : 0
  const side = nav.map((n, i) => navItem(n) + (kitchen && i === 2 ? summary() : '')).join('')
  const dock = nav
    .slice(0, 4)
    .map(
      (n, i) =>
        (i === 2
          ? `<div class="center-slot">${btn((counter ? '<em>' + counter + '</em>' : '') + '<span>' + (customer ? 'Cart' : 'More') + '</span>', customer ? 'nav' : 'more', customer ? 'Cart' : '', 'raised', customer ? 'ShoppingCart' : 'Plus', customer ? 'Cart' : 'More')}</div>`
          : '') + navItem(n, true),
    )
    .join('')
  const kTools = kitchen
    ? bar(
        ['Kitchen Queue', 'Pizza Station', 'Milk Tea Station']
          .map((p, i) =>
            navTo(
              ['All Orders', 'Pizza', 'Milk Tea'][i],
              p,
              ['ClipboardList', 'Pizza', 'CupSoda'][i],
              page === p ? 'primary' : 'glass',
            ),
          )
          .join(''),
      )
    : ''
  const account = btn(
    '<span>' + h(S.me?.name || 'Sign in') + '</span>',
    'account',
    '',
    'account',
    'CircleUserRound',
    'Account',
  )
  const customerHead = customer
    ? `<div class="greeting"><span class="avatar">${S.me ? h(S.me.name[0]) : icon('CircleUserRound', 24)}</span><div><b>Hi, ${h(S.me?.name || 'there')}! 👋</b><small>Craving something delicious?</small></div></div>`
    : ''
  const top = `<header>${customer ? customerHead : admin ? '<div class="header-title"><h1>' + (page === home ? greeting() + ', ' + h(S.me.name) + '! 👋' : page) + '</h1><small>' + (page === home ? 'Here’s what’s happening at ' + h(S.settings.brand) + ' today.' : h(active?.name)) + '</small></div>' : brand()}
 ${kTools}<div class="tools">${S.demo ? '<span class="demo">DEMO</span>' : ''}
 ${pos ? '<span class="status-pill">● ' + (online ? 'Online' : 'Offline') + '</span><span class="branch-pill">' + h(active?.name) + '</span>' : ''}
 ${admin ? '<div class="top-search">' + icon('Search') + '<input id="jump" list="modules" placeholder="Search workspaces…" aria-label="Search workspaces"><datalist id="modules">' + options(nav.map((x) => x[0])) + '</datalist></div>' : ''}
 ${customer && S.branches.length > 1 ? branchSelect() : ''}
 ${kitchen ? tap(sound ? 'Volume2' : 'VolumeX', 'sound', '', 'Sound alerts') + tap('Maximize', 'full', '', 'Full screen') + '<div class="now"><b id="clock">' + timeText(Date.now()) + '</b><small>' + dateText(Date.now(), { weekday: 'short', month: 'short', day: 'numeric' }) + '</small></div>' : tap('Bell', 'notifications', '', 'Notifications', currentAlerts().length ? 'square bell has-alerts' : 'square bell')}
 ${customer ? tap('Ellipsis', 'more', '', 'More', 'square mobile-more') : ''}${account}</div></header>`
  return `<div class="workspace ${role}">${top}<aside>${customer || admin ? brand() : ''}<nav>${side}</nav><div class="sidefoot">${admin || customer ? branchSelect() : ''}${btn('Preferences', 'account', '', 'glass', 'Settings')}</div></aside>
 <main class="main">${body}</main><nav class="dock" aria-label="Primary">${dock}</nav></div>`
}
function greeting() {
  const hour = new Date(Date.now() + 28800000).getUTCHours()
  return 'Good ' + (hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening')
}
clicks.more = () => {
  const items = nav.slice(4).filter((n) => n[0] !== 'Cart')
  more.innerHTML = `<div class="more-body"><div class="more-grid">${items.map(([n, i]) => btn('<span>' + n + '</span>', 'nav', n, 'shortcut', i)).join('')}${btn('Account', 'account', '', 'shortcut', 'CircleUserRound')}</div>${preferences()}${tap('X', 'closeMore', '', 'Close menu', 'raised')}</div>`
  more.showModal()
}
clicks.closeMore = () => {
  more.classList.add('closing')
  setTimeout(() => {
    more.close()
    more.classList.remove('closing')
  }, 160)
}
more.addEventListener('click', (e) => {
  if (e.target === more) clicks.closeMore()
})
function alertsBody() {
  return (
    currentAlerts()
      .map((o) =>
        row(
          '<b>' + number(o.id) + '</b><small>' + h(o.mode) + ' · ' + timeText(o.created) + '</small>',
          orderStatus(o) +
            (o.blocked && !pendingExecution(o) ? badge('Under review') : '') +
            (pos && pendingExecution(o)
              ? btn('View order', 'viewException', o.id, 'soft', 'ClipboardList')
              : ''),
        ),
      )
      .join('') || empty('All caught up')
  )
}
clicks.viewException = (id) => {
  if (pending) return go('Orders')
  go('Orders')
  orderFilter = 'Exceptions'
  search = number(id)
  render()
}
clicks.notifications = () =>
  pop('Notifications', '<div class="stack order-alerts">' + alertsBody() + '</div>')
clicks.full = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
function download(data, name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.download = name + '.json'
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function render() {
  if (!S.settings && !queueMode) return
  if (queueMode) {
    el.innerHTML = queueScreen()
    return
  }
  if (!token && !customer) {
    el.innerHTML = loginPage()
    return
  }
  const active = document.activeElement
  const focus = active?.id && el.contains(active) ? { id: active.id, at: active.selectionStart } : null
  const scrolls = $$('.chips,aside,.main .scroll,.bag-body').map((x) => [x.scrollLeft, x.scrollTop])
  el.innerHTML = shell(
    customer
      ? storefront()
      : admin
        ? management()
        : pos
          ? counterPage()
          : kitchen
            ? kitchenPage()
            : riderPage(),
  )
  $$('.chips,aside,.main .scroll,.bag-body').forEach((x, i) => {
    if (scrolls[i]) x.scrollTo(...scrolls[i])
  })
  if (focus) {
    const f = document.getElementById(focus.id)
    if (f) {
      f.focus({ preventScroll: true })
      if (focus.at != null) f.setSelectionRange(focus.at, focus.at)
    }
  }
}

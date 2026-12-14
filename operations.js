let sound = false,
  audioCtx,
  queueRows = []
const openShift = () => S.shifts?.find((s) => !s.closed)
function counterPage() {
  const opened = openShift()
  if (page === 'POS') {
    return `<div class="pos-header"><h1>POS · New Order</h1><div class="chips">${['Dine-in', 'Takeaway', 'Pickup', 'Delivery'].map((m, i) => btn(m, 'mode', m, service === m ? 'primary' : 'soft', ['Utensils', 'ShoppingBag', 'Store', 'Truck'][i])).join('')}</div>${opened ? navTo('On shift', 'Shift', 'Wallet', 'text') : btn('Open shift', 'shift', 'open', 'success', 'Wallet')}</div>
  <div class="pos-grid"><div class="product-list">${menuContent()}</div>${bag()}</div><div class="cart-float">${btn('Cart (' + countFor('Cart') + ') · ' + cash(subtotal()), 'seeBag', '', 'primary', 'ShoppingCart')}</div>`
  }
  if (page === 'Shift' || page === 'Reports') return cashierSummary()
  if (page === 'Held carts')
    return (
      titleRow('Held carts') +
      stack(
        S.holds
          .map((x) =>
            tile(
              h(x.name),
              row(x.lines.length + ' items · ' + h(x.mode), btn('Resume', 'resume', x.id, 'primary')),
            ),
          )
          .join('') || empty('No held carts'),
      )
    )
  let rows = S.orders
  if (page === 'Orders') {
    const f = orderFilter || 'All'
    if (f !== 'All')
      rows = rows.filter((o) =>
        f === 'Exceptions'
          ? o.blocked
          : f === 'History'
            ? ['Completed', 'Cancelled'].includes(o.state)
            : o.state === f,
      )
  }
  if (page === 'Kitchen') rows = rows.filter((o) => ['Confirmed', 'Preparing', 'Ready'].includes(o.state))
  if (page === 'Delivery')
    rows = rows.filter(
      (o) =>
        o.mode === 'Delivery' &&
        (orderFilter === 'History'
          ? ['Completed', 'Cancelled'].includes(o.state)
          : !['Completed', 'Cancelled'].includes(o.state)),
    )
  if (page === 'Payments')
    rows = rows.filter(
      (o) =>
        ['Review', 'Rejected'].includes(o.payment) || ['Submitted', 'Pending'].includes(o.remit) || o.blocked,
    )
  rows = rows.filter((o) =>
    [number(o.id), o.name, o.phone].join(' ').toLowerCase().includes(search.toLowerCase()),
  )
  return (
    titleRow(
      page === 'Delivery' ? 'Delivery Dispatch' : page,
      opened ? badge('On shift', 'green') : btn('Open shift', 'shift', 'open', 'primary'),
    ) +
    '<label class="search">' +
    icon('Search') +
    '<input id="search" placeholder="Order number or customer…" aria-label="Filter orders" value="' +
    h(search) +
    '"></label>' +
    (page === 'Orders'
      ? filters(['All', 'New', 'Confirmed', 'Preparing', 'Ready', 'Exceptions', 'History'])
      : page === 'Delivery'
        ? filters(['Active', 'History'])
        : '') +
    '<div class="cards orders">' +
    (rows.map(posOrder).join('') || empty('No matching orders')) +
    '</div>'
  )
}
clicks.seeBag = () => $('.bag').scrollIntoView({ behavior: 'smooth' })
clicks.resume = (k) => {
  if (cart.length) throw Error('Hold or clear the current cart first')
  const hold = byId(S.holds, k)
  return send('resume', { id: +k }, 'Order resumed', () => {
    cart = hold.lines
    service = hold.mode
    pay = hold.method
    page = 'POS'
  })
}
function posOrder(o) {
  let actions = ''
  if (o.remit === 'Submitted') actions += btn('Accept COD', 'remit', o.id, 'success', 'Wallet')
  if (o.blocked) {
    actions += badge(o.exception.type + ' · ' + o.exception.status)
    if (o.exception.status === 'Approved')
      actions += btn('Execute ' + o.exception.type, 'execute', o.id, 'danger')
  } else {
    if (o.state === 'New') {
      if (o.payment !== 'Rejected')
        actions += btn(
          o.payment === 'Review' ? 'Verify payment' : 'Accept & send to kitchen',
          'confirmOrder',
          o.id,
          'primary',
          'Check',
        )
      actions += btn('Decline', 'decline', o.id, 'text')
    }
    if (['Available', 'Assigned'].includes(o.delivery))
      actions += btn(o.rider ? 'Reassign' : 'Assign rider', 'assign', o.id, 'primary', 'Bike')
    if (o.state === 'Ready' && o.mode !== 'Delivery')
      actions += btn('Handover', 'release', o.id, 'success', 'PackageCheck')
    if (!['New', 'Cancelled'].includes(o.state) && o.payment !== 'Refunded')
      actions += btn(o.payment === 'Paid' ? 'Request refund' : 'Request void', 'request', o.id, 'text')
  }
  return tile(
    number(o.id) + ' ' + badge(o.state),
    stack(
      row(
        '<b>' +
          h(o.name) +
          '</b><small>' +
          h(o.source) +
          ' · ' +
          h(o.mode) +
          ' · ' +
          timeText(o.created) +
          '</small>',
        '<b>' + cash(o.total) + '</b>',
      ) +
        row(h(o.method), badge(o.payment)) +
        (o.mode === 'Delivery'
          ? row(
              h(byId(S.riders, o.rider)?.name || o.zone),
              badge(o.delivery) + (o.remit !== '—' ? badge(o.remit) : ''),
            )
          : '') +
        (o.scheduled ? badge('Scheduled ' + dateText(o.scheduled)) : '') +
        (o.reason ? '<small>' + h(o.reason) + '</small>' : '') +
        '<details><summary>' +
        sum(o.lines, (l) => l.qty) +
        ' items · Details</summary>' +
        receipt(o) +
        '<p>' +
        h(o.address) +
        ' ' +
        h(o.phone) +
        '</p>' +
        bar(
          (o.proof ? btn('Payment proof', 'proof', o.id) : '') +
            (o.pod ? btn('Delivery proof', 'proof', o.id + '|pod') : ''),
        ) +
        '</details>' +
        bar(actions),
    ),
    tap('Printer', 'print', o.id, 'Print invoice'),
  )
}
async function showProof(k, dest) {
  const [id, pod] = String(k).split('|'),
    b = await api('proof/' + id + (pod ? '?delivery=1' : ''), null, {}, true),
    url = URL.createObjectURL(b)
  const target = $(dest, modal)
  if (target) target.src = url
  modal.addEventListener('close', () => URL.revokeObjectURL(url), { once: true })
}
clicks.proof = async (k) => {
  pop('Proof', '<img class="proof" alt="Submitted evidence">')
  await showProof(k, '.proof')
}
clicks.print = (k) =>
  pop(
    'Invoice · ' + h(S.settings.brand),
    receipt(order(k)) +
      '<small>Order record • Not a BIR-certified tax invoice.</small>' +
      btn('Print', 'printNow', '', 'primary', 'Printer'),
    '',
    'printable',
  )
clicks.printNow = () => window.print()
clicks.confirmOrder = async (k) => {
  if (!openShift()) return shiftDialog('open')
  const o = order(k)
  if (o.payment !== 'Review')
    return ask(
      'Send ' + number(o.id) + ' to kitchen?',
      o.method + ' · ' + cash(o.total) + ' due at handover.',
      () => send('confirm', { id: +k }, 'Kitchen notified'),
    )
  pop(
    'Payment verification',
    row(h(o.method), '<strong>' + cash(o.total) + '</strong>') +
      row('Reference', h(o.reference)) +
      '<img class="proof" alt="Customer payment proof">' +
      tick('I verified the actual funds received in our account', 'verified', false, true) +
      submit('Verify & accept', 'CircleCheck', 'success wide') +
      btn('Reject payment', 'reject', k, 'outline-red'),
    'confirmOrder|' + k,
  )
  await showProof(k, '.proof')
}
forms.confirmOrder = (d, f, k) =>
  send('confirm', { id: +k, verified: !!d.verified }, 'Verified and sent to kitchen')
for (const a of ['reject', 'decline', 'fail']) {
  clicks[a] = (id) =>
    pop(
      { reject: 'Reject payment', decline: 'Decline order', fail: 'Report failed delivery' }[a],
      field('Reason', 'reason') + submit('Submit', 'Check', 'danger wide'),
      a + '|' + id,
    )
  forms[a] = (d, f, id) => send(a, { ...d, id: +id }, 'Recorded')
}
clicks.assign = (id) => {
  const riders = S.riders.filter((r) => r.duty && r.id !== order(id).rider)
  pop(
    'Assign rider',
    riders.length
      ? select('Available riders', 'rider', riders) + submit('Assign')
      : empty('No other on-duty riders'),
    'assign|' + id,
  )
}
forms.assign = (d, f, id) => send('assign', { id: +id, rider: +d.rider }, 'Rider assigned')
clicks.execute = (id) =>
  pop(
    'Execute ' + order(id).exception.type,
    receipt(order(id)) +
      field('Execution note or refund reference', 'note') +
      tick('I have completed any required refund to the customer', 'confirmed', false, true) +
      submit('Record execution', 'Check', 'danger wide'),
    'execute|' + id,
  )
forms.execute = (d, f, id) => send('execute', { id: +id, note: d.note, confirmed: !!d.confirmed }, 'Recorded')
clicks.release = (id) => {
  const o = order(id)
  pop(
    'Release ' + number(o.id),
    row('Total', cash(o.total)) +
      (o.payment === 'Paid' ? badge('Paid') : splitFields()) +
      tick('Order and customer checked', 'handover', false, true) +
      submit('Complete handover', 'Check', 'success wide'),
    'release|' + id,
  )
  showChange($('form', modal), o.total)
}
forms.release = async (d, f, id) => send('release', { id: +id, ...(await cashData(d)) }, 'Order completed')
clicks.remit = (id) =>
  pop(
    'Accept COD remittance',
    row(number(id), cash(order(id).total)) +
      moneyField('Cash received', 'amount') +
      submit('Accept cash', 'Banknote'),
    'remit|' + id,
  )
forms.remit = (d, f, id) => send('receiveRemit', { id: +id, amount: cents(d.amount) }, 'COD remitted')
function shiftDialog(a) {
  const s = openShift()
  pop(
    { open: 'Open shift', close: 'Close shift', cash: 'Cash movement' }[a],
    (a !== 'open' ? row('Expected drawer', cash(s.expected)) : '') +
      (a === 'cash'
        ? select('Direction', 'sign', [
            [1, 'Cash in'],
            [-1, 'Cash out'],
          ]) + field('Reason', 'note')
        : '') +
      moneyField({ open: 'Opening float', close: 'Counted drawer', cash: 'Amount' }[a] + ' (₱)', 'amount') +
      submit(a === 'close' ? 'Reconcile & close' : 'Save'),
    'shift|' + a,
  )
}
clicks.shift = shiftDialog
forms.shift = (d, f, a) =>
  send(
    a,
    { amount: cents(d.amount) * Number(d.sign || 1), note: d.note },
    a === 'close' ? 'Shift closed' : 'Saved',
  )
function cashierSummary() {
  const s = openShift() || S.shifts[0],
    ledger = S.ledger.filter((x) => x.shift === s?.id)
  return (
    titleRow(
      page === 'Reports' ? 'Cashier reports' : 'Shift summary',
      openShift()
        ? bar(
            btn('Cash movement', 'shift', 'cash') + btn('Close shift', 'shift', 'close', 'success', 'Wallet'),
          )
        : btn('Open shift', 'shift', 'open', 'primary', 'Wallet'),
    ) +
    (s
      ? '<div class="metrics">' +
        metric('Opening', cash(s.opening), 'Wallet') +
        metric('Expected cash', cash(s.expected), 'Banknote', 'green') +
        metric(
          'Payments',
          cash(
            sum(
              ledger.filter((x) => x.type === 'Payment'),
              (x) => x.amount,
            ),
          ),
          'CreditCard',
        ) +
        metric(
          'COD received',
          cash(
            sum(
              ledger.filter((x) => x.type === 'Remittance'),
              (x) => x.amount,
            ),
          ),
          'Bike',
          'green',
        ) +
        '</div>' +
        tile('Shift #' + s.id, ledgerTable(ledger)) +
        tile('Reconciliation', shiftTable(S.shifts))
      : empty('Open a shift to start selling'))
  )
}
const shiftTable = (rows) =>
  table(
    ['Shift', 'User', 'Opened', 'Closed', 'Expected', 'Counted', 'Variance'],
    rows.map((x) => [
      x.id,
      x.user,
      dateText(x.opened),
      dateText(x.closed),
      cash(x.expected),
      x.closed ? cash(x.counted) : '—',
      x.closed ? cash(x.counted - x.expected) : '—',
    ]),
  )
const ledgerTable = (rows) =>
  table(
    ['Time', 'Order', 'Type', 'Method', 'Amount', 'Note'],
    rows.map((x) => [
      dateText(x.time),
      x.orderId ? number(x.orderId) : '—',
      h(x.type),
      h(x.method),
      cash(x.amount),
      h(x.note),
    ]),
  )
function queueScreen() {
  return (
    '<main class="queue">' +
    ['Preparing', 'Ready']
      .map((s, i) =>
        tile(
          s,
          queueRows
            .filter((o) => (o.state === 'Ready') === !!i)
            .map((o) => '<strong>' + number(o.id) + '</strong>')
            .join('') || '—',
          '',
          'q' + i,
        ),
      )
      .join('') +
    '</main>'
  )
}
function buzz() {
  if (!sound || !audioCtx) return
  const osc = audioCtx.createOscillator(),
    vol = audioCtx.createGain()
  osc.connect(vol)
  vol.connect(audioCtx.destination)
  osc.frequency.value = 880
  vol.gain.value = 0.14
  vol.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6)
  osc.start()
  osc.stop(audioCtx.currentTime + 0.6)
}
clicks.sound = async () => {
  if (!audioCtx) audioCtx = new AudioContext()
  await audioCtx.resume()
  sound = !sound
  buzz()
  render()
  toast(sound ? 'Sound alerts on' : 'Sound alerts off')
}
function ticket(o) {
  const station = page === 'Pizza Station' ? 'Pizza' : page === 'Milk Tea Station' ? 'Milk tea' : ''
  const done = o.lines.every((l) => l.done.length === l.tasks.length)
  const items = o.lines
    .map((l, i) => {
      const tasks = l.tasks.filter((t) => !station || t === station)
      if (!tasks.length) return ''
      return (
        `<div class="line">${photo(l.image)}<div><b>${h(l.name)}</b><small>${h(l.options.join(' · '))}</small><b class="accent">${h(l.note)}</b></div>${badge('×' + l.qty)}</div>` +
        (o.state === 'Preparing'
          ? bar(
              tasks
                .map((t) =>
                  l.done.includes(t)
                    ? badge(t + ' ✓', 'green')
                    : btn('Finish ' + t, 'finishItem', [o.id, i, t].join('|'), 'soft', 'Check'),
                )
                .join(''),
            )
          : '')
      )
    })
    .join('')
  const ts = o.startedAt || o.confirmedAt
  const prep = o.state === 'Preparing'
  const controls = o.blocked
    ? badge('Under review')
    : o.state === 'Confirmed'
      ? btn('Start preparation', 'start', o.id, 'primary wide', 'Check')
      : prep
        ? done
          ? btn('Mark as ready', 'ready', o.id, 'success wide', 'CircleCheck')
          : row(
              'Items complete',
              o.lines.filter((l) => l.done.length === l.tasks.length).length + '/' + o.lines.length,
            )
        : badge(o.state === 'Completed' ? 'Completed' : 'For handover', 'green')
  return tile(
    number(o.id),
    stack(
      row(
        prep ? 'Started ' + timeText(ts) : timeText(ts),
        o.readyAt ? badge(timeText(o.readyAt), 'green') : `<span class="timer" data-time="${ts}"></span>`,
      ) +
        (o.scheduled ? badge('Scheduled ' + dateText(o.scheduled)) : '') +
        items +
        (o.table ? badge('Table ' + o.table) : '') +
        controls,
    ),
    ' <small>' + h(o.source) + ' · ' + h(o.mode) + '</small>',
    'ticket',
  )
}
function kitchenPage() {
  if (page === 'Recipe Guide')
    return (
      titleRow(page) +
      '<div class="cards">' +
      S.guide
        .map((p) =>
          tile(
            h(p.name),
            recipeText(p.recipe) + p.extras.map((x) => row(h(x.name), recipeText(x.recipe))).join(''),
          ),
        )
        .join('') +
      '</div>'
    )
  if (page === 'Stock')
    return (
      titleRow(
        'Stock reports',
        bar(
          btn('Report shortage', 'shortage', '', 'primary', 'TriangleAlert') +
            btn('Record waste', 'inventory', 'waste', 'soft', 'Trash2'),
        ),
      ) +
      inventoryList() +
      shortageList()
    )
  const rows = S.orders.filter(
    (o) =>
      !page.includes('Station') ||
      o.lines.some((l) => l.tasks.includes(page.startsWith('Pizza') ? 'Pizza' : 'Milk tea')),
  )
  if (page === 'History')
    return (
      titleRow('Completed tickets') +
      '<div class="cards">' +
      (rows
        .filter((o) => o.state === 'Completed')
        .map(ticket)
        .join('') || empty('No completed tickets')) +
      '</div>'
    )
  return (
    '<div class="board">' +
    ['Confirmed', 'Preparing', 'Ready']
      .map((s, i) => {
        const tickets = rows.filter((o) => o.state === s).reverse()
        return `<section class="lane lane-${i}">${titleRow(icon(['Bell', 'ChefHat', 'CircleCheck'][i], 25) + ['New Orders', 'Preparing', 'Ready'][i], badge(tickets.length, ['amber', 'blue', 'green'][i]))}${tickets.map(ticket).join('') || empty('No tickets', '', ['Bell', 'ChefHat', 'CircleCheck'][i])}</section>`
      })
      .join('') +
    '</div>'
  )
}
clicks.shortage = () =>
  pop(
    'Report shortage',
    area('Ingredient and details', 'note', '', 'required') + submit('Send to admin'),
    'shortage',
  )
forms.shortage = (d) => send('shortage', d, 'Shortage reported')
clicks.finishItem = (k) => {
  const [id, line, station] = k.split('|')
  return send('item', { id: +id, line: +line, station }, 'Item finished')
}
clicks.start = (id) => send('start', { id: +id }, 'Preparation started')
clicks.ready = (id) =>
  pop(
    'Ready for handover',
    tick('Quality and customizations checked', 'quality', false, true) +
      tick('All items packed and labeled', 'packed', false, true) +
      submit('Mark ready', 'CircleCheck', 'success wide'),
    'ready|' + id,
  )
forms.ready = (d, f, id) =>
  send('ready', { id: +id, quality: !!d.quality, packed: !!d.packed }, 'Ready for handover')
function deliveryCard(o) {
  let controls = ''
  if (o.blocked && o.delivery !== 'Failed') controls = badge('Under review')
  else if (!o.mine) controls = btn('Accept delivery', 'accept', o.id, 'success wide', 'Check')
  else if (o.delivery === 'Assigned')
    controls =
      o.state === 'Ready'
        ? btn('Confirm pickup', 'pickup', o.id, 'primary wide', 'PackageCheck')
        : badge('Waiting for kitchen')
  else if (o.delivery === 'Picked up')
    controls = btn('Start delivery', 'depart', o.id, 'success wide', 'Bike')
  else if (o.delivery === 'On the way')
    controls = btn('Complete delivery', 'deliver', o.id, 'success wide', 'Check')
  else if (o.delivery === 'Failed')
    controls = btn('Confirm return to store', 'return', o.id, 'primary wide', 'Store')
  if (['On the way', 'Picked up'].includes(o.delivery))
    controls += btn('Report failure', 'fail', o.id, 'text')
  if (o.remit === 'Pending')
    controls += btn('Submit remittance', 'submitRemit', o.id, 'primary wide', 'Wallet')
  if (o.pod) controls += btn('Delivery proof', 'proof', o.id + '|pod')
  const contact = o.address
    ? stack(
        '<b>' +
          h(o.name) +
          '</b><p>' +
          h(o.address) +
          (o.landmark ? '<br>' + h(o.landmark) : '') +
          '</p><small>' +
          h(o.instructions) +
          '</small>' +
          bar(
            `<a class="button soft" href="tel:${h(o.phone)}">${icon('Phone')} Call</a><a class="button soft" href="sms:${h(o.phone)}">${icon('MessageCircle')} SMS</a>${btn('Navigate', 'navigateTrip', o.id, 'primary', 'Navigation')}`,
          ),
      )
    : ''
  return tile(
    number(o.id),
    stack(
      row(icon('MapPin', 17) + ' ' + h(o.zone), o.mine ? badge(o.delivery) : timeText(o.created)) +
        (o.scheduled ? badge('Scheduled ' + dateText(o.scheduled)) : '') +
        '<details><summary>Order items (' +
        sum(o.lines, (l) => l.qty) +
        ')</summary>' +
        ticketLines(o, false) +
        '</details>' +
        row('Delivery fee', cash(o.fee)) +
        row(
          o.method === 'COD' ? (o.payment === 'Paid' ? 'COD collected' : 'COD to collect') : 'Prepaid',
          cash(o.total),
          'total',
        ) +
        (o.remit && o.remit !== '—' ? row('Remittance', badge(o.remit)) : '') +
        contact +
        controls,
    ),
    badge(o.state),
  )
}
function riderPage() {
  const s = S.me,
    all = S.orders,
    available = all.filter((o) => !o.mine),
    own = all.filter((o) => o.mine)
  const completed = own.filter((o) => o.state === 'Completed'),
    today = completed.filter((o) => day(o.completedAt) === day())
  const active = own.filter((o) => !['Completed', 'Cancelled'].includes(o.state))
  const remit = own.filter((o) => ['Pending', 'Submitted'].includes(o.remit))
  const rows =
    page === 'Home'
      ? available
      : page === 'My Deliveries'
        ? active
        : page === 'Remittance'
          ? remit
          : own.filter((o) => ['Completed', 'Cancelled'].includes(o.state))
  if (page === 'Profile')
    return tile(
      'Profile',
      accountBody() + row('Vehicle', h(s.profile.vehicle)) + row('Completed deliveries', completed.length),
    )
  const head =
    page === 'Home'
      ? titleRow(
          greeting() + ', ' + h(s.name) + '!',
          btn(s.duty ? '● Online' : '○ Offline', 'duty', '', s.duty ? 'success' : 'soft'),
        ) +
        '<div class="metrics two">' +
        metric('Today’s deliveries', today.length, 'ShoppingBag') +
        metric('Delivery fees', cash(sum(today, (o) => o.fee)), 'Wallet', 'green') +
        '</div>'
      : ''
  return (
    head +
    '<div class="chips">' +
    [
      ['Available', 'Home'],
      ['My Deliveries', 'My Deliveries'],
      ['History', 'History'],
    ]
      .map(([n, p]) => navTo(n, p, '', page === p ? 'primary' : 'soft'))
      .join('') +
    '</div>' +
    (page === 'Remittance'
      ? tile('Pending remittance', '<h1>' + cash(sum(remit, (o) => o.total)) + '</h1>', '', 'remit-banner')
      : '') +
    titleRow((page === 'Home' ? 'Available Deliveries' : page) + ' (' + rows.length + ')') +
    '<div class="cards">' +
    (rows.map(deliveryCard).join('') ||
      empty(
        page === 'Home' && !s.duty ? 'Go online to see deliveries' : 'No deliveries here yet',
        '',
        'Bike',
      )) +
    '</div>'
  )
}
clicks.duty = () => send('duty', { active: !S.me.duty }, S.me.duty ? 'Now offline' : 'You are on duty')
for (const [a, t] of Object.entries({
  accept: 'Accept delivery',
  pickup: 'Confirm pickup',
  depart: 'Start delivery',
  return: 'Confirm item return',
  submitRemit: 'Submit COD remittance',
})) {
  clicks[a] = (id) =>
    ask(
      t + '?',
      number(id) +
        ' · ' +
        cash(order(id).total) +
        (a === 'depart'
          ? '<br>Share your GPS location with this customer during delivery. Keep the app open and the screen on.'
          : ''),
      () =>
        send(a, { id: +id }, t + ' recorded', () => {
          if (a === 'accept') page = 'My Deliveries'
        }),
    )
}
clicks.deliver = (id) => {
  const o = order(id)
  pop(
    'Complete delivery',
    (o.method === 'COD'
      ? row('Collect COD', cash(o.total)) +
        moneyField('Cash received', 'tender') +
        '<div id="change" class="total"></div>'
      : badge('Paid')) +
      fileField('Proof of delivery', 'pod', true) +
      submit('Mark delivered', 'Check', 'success wide'),
    'deliver|' + id,
  )
}
forms.deliver = async (d, f, id) =>
  send(
    'deliver',
    { id: +id, pod: await upload(d.pod, 'delivery'), tender: cents(d.tender) },
    'Delivery complete',
  )

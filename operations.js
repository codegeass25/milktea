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
            : o.state === f && !pendingExecution(o),
      )
  }
  if (page === 'Kitchen') rows = rows.filter(kitchenJob)
  if (page === 'Delivery')
    rows = rows.filter(
      (o) =>
        o.mode === 'Delivery' &&
        (orderFilter === 'History'
          ? ['Completed', 'Cancelled'].includes(o.state)
          : isOpenOrder(o) && o.delivery !== 'Returned' && (!pendingExecution(o) || needsReturn(o))),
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
    if (pendingExecution(o)) {
      if (needsReturn(o) || ['Pending', 'Submitted'].includes(o.remit)) actions += badge(pendingText(o))
      else actions += btn('Execute ' + o.exception.type, 'execute', o.id, 'danger')
    }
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
    number(o.id) + ' ' + orderStatus(o),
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
      tick(
        order(id).exception.type === 'Void'
          ? 'I confirm this unpaid order should be voided'
          : 'I have completed the required customer refund',
        'confirmed',
        false,
        true,
      ) +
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
        (o.state === 'Preparing' && !o.blocked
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
  const rows = S.orders
    .filter((o) => page === 'History' || kitchenJob(o))
    .filter(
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
  if (o.blocked && o.delivery !== 'Failed')
    controls = pendingExecution(o) ? badge(pendingText(o)) : badge('Under review')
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
  const contact =
    o.address && riderJob(o) && !o.blocked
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
          o.payment === 'Refunded'
            ? 'Refunded'
            : o.payment === 'Voided'
              ? 'Voided · No cash due'
              : o.method === 'COD'
                ? o.payment === 'Paid'
                  ? 'COD collected'
                  : o.blocked || ['Returned', 'Failed'].includes(o.delivery)
                    ? 'COD on hold'
                    : 'COD to collect'
                : 'Prepaid',
          cash(o.payment === 'Voided' ? 0 : o.total),
          'total',
        ) +
        (o.remit && o.remit !== '—' ? row('Remittance', badge(o.remit)) : '') +
        contact +
        controls,
    ),
    orderStatus(o),
  )
}
function riderPage() {
  const s = S.me,
    all = S.orders,
    available = all.filter((o) => !o.mine && !o.blocked && riderJob(o)),
    own = all.filter((o) => o.mine)
  const completed = own.filter((o) => o.state === 'Completed'),
    today = completed.filter((o) => day(o.completedAt) === day())
  const active = own.filter(riderJob)
  const remit = own.filter((o) => ['Pending', 'Submitted'].includes(o.remit))
  const rows =
    page === 'Home'
      ? available
      : page === 'My Deliveries'
        ? active
        : page === 'Remittance'
          ? remit
          : own.filter((o) => !riderJob(o))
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
// Proof belongs to one delivery dialog. No camera stream survives it.
const proofCameraIcon =
  '<svg class="icon" aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="4"/></svg>'
clicks.deliver = (id) => {
  const o = order(id)
  if (!o?.mine || o.blocked || o.delivery !== 'On the way')
    throw Error('This delivery has changed. Refresh and check your jobs.')
  pop(
    'Complete delivery',
    '<div class="pod-order"><div class="line">' +
      photo(o.lines[0].image) +
      '<div><b>' +
      o.lines[0].qty +
      ' × ' +
      h(o.lines[0].name) +
      (o.lines.length > 1 ? ' + ' + (o.lines.length - 1) + ' more' : '') +
      '</b><small>' +
      h(o.address || o.zone) +
      '</small></div><b>' +
      number(id) +
      '</b></div>' +
      (o.method === 'COD'
        ? row('COD to collect', '<strong>' + cash(o.total) + '</strong>') +
          moneyField(
            'Cash received',
            'tender',
            '',
            'inputmode="decimal" placeholder="0.00" required min="' + (o.total / 100).toFixed(2) + '"',
          ) +
          '<div id="change" class="total"></div>'
        : row('Prepaid', badge('Paid'))) +
      '</div>' +
      `<div class="pod-box">
      <div class="row"><b>Proof of delivery</b><small class="pod-required">Required</small></div>
      <input type="file" name="pod" hidden accept="image/jpeg,image/png,image/webp" aria-label="Upload delivery photo">
      <div class="pod-preview" hidden>
        <img alt="Delivery photo preview">
        <div class="row"><b>${icon('CircleCheck', 18)} Photo ready</b><button type="button" class="text" data-proof="remove">Remove</button></div>
      </div>
      <div class="pod-options">
        <button type="button" data-proof="open" class="primary">${proofCameraIcon}<div><span>Take photo</span><small>Rear camera only</small></div></button>
        <button type="button" data-proof="upload" class="soft"><svg class="icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 4-5 5 6"/></svg><span>Upload photo</span></button>
        <small class="pod-hint">JPG, PNG or WebP · Large photos are resized</small>
      </div>
      <div class="pod-camera" hidden>
        <video playsinline muted autoplay aria-label="Rear camera preview"></video>
        <div class="pod-options">
          <button type="button" class="soft" data-proof="cancel">Cancel</button>
          <button type="button" class="primary" data-proof="capture" disabled>${proofCameraIcon} Capture</button>
        </div>
      </div>
      <small role="status" aria-live="polite" class="pod-message"></small>
    </div>
    <small class="pod-privacy">${icon('ShieldCheck', 18)} Photograph the package at the drop-off. Avoid faces and private details.</small>` +
      submit('Mark delivered', 'Check', 'success wide'),
    'deliver|' + id,
    'delivery-proof',
  )
  attachProof($('form', modal), o)
}

function attachProof(f, o) {
  const q = (selector) => $(selector, f)
  const camera = q('.pod-camera'),
    video = q('video'),
    picker = f.elements.pod
  const preview = q('.pod-preview'),
    message = q('.pod-message'),
    capture = q('[data-proof=capture]')
  const submitBtn = q('[type=submit]')
  const state = (f.deliveryProof = { file: null, uploaded: '', saving: false })
  let stream,
    attempt = 0,
    url = '',
    opening = false,
    reading = false,
    timer
  const visible = () => modal.open && f.isConnected
  const current = (id) => visible() && id === attempt
  const stop = (s) => s?.getTracks().forEach((t) => t.stop())
  function ready() {
    return (
      state.file &&
      !opening &&
      !reading &&
      !state.saving &&
      (!f.elements.tender || cents(f.elements.tender.value) >= o.total)
    )
  }
  function sync() {
    camera.hidden = !opening
    preview.hidden = opening || !state.file
    q('.pod-options').hidden = q('.pod-privacy').hidden = q('.pod-order').hidden = submitBtn.hidden = opening
    f.classList.toggle('has-photo', !!state.file)
    if (f.elements.tender) f.elements.tender.readOnly = state.saving
    q('.pod-required').hidden = !!state.file
    q('[data-proof=open] span').textContent = state.file ? 'Retake' : 'Take photo'
    q('[data-proof=upload] span').textContent = state.file ? 'Replace' : 'Upload photo'
    for (const b of $$('[data-proof]', f)) b.disabled = reading || state.saving
    capture.disabled = !stream || video.readyState < 2 || !video.videoWidth || reading
    submitBtn.disabled = !ready()
  }
  function endCamera(note = '') {
    attempt++
    clearTimeout(timer)
    opening = false
    stop(stream)
    stream = null
    video.srcObject = null
    message.textContent = note
    sync()
  }
  function setFile(file) {
    if (url) URL.revokeObjectURL(url)
    state.file = file
    state.uploaded = ''
    url = file ? URL.createObjectURL(file) : ''
    if (url) q('.pod-preview img').src = url
    else q('.pod-preview img').removeAttribute('src')
    picker.value = ''
    q('.errorline').textContent = ''
    message.textContent = ''
    sync()
  }
  async function openCamera() {
    if (
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia ||
      !navigator.mediaDevices.getSupportedConstraints?.().facingMode
    )
      return endCamera('Rear camera unavailable. Open this page over HTTPS on your phone or upload a photo.')
    const id = ++attempt
    opening = true
    message.textContent = 'Allow rear camera access to take a photo.'
    sync()
    camera.scrollIntoView({ block: 'nearest' })
    try {
      const result = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { exact: 'environment' }, width: { ideal: 1600 }, height: { ideal: 1200 } },
      })
      if (!current(id)) return stop(result)
      if (document.hidden) {
        stop(result)
        return pause()
      }
      stream = result
      const track = stream.getVideoTracks()[0]
      const facing = track?.getSettings?.().facingMode
      if (!track || (facing && facing !== 'environment')) throw Error('No rear camera')
      track.onended = () => {
        if (current(id)) endCamera('Camera stopped. Try again or upload a photo.')
      }
      video.muted = true
      video.srcObject = stream
      timer = setTimeout(() => {
        if (current(id) && capture.disabled) endCamera('Camera unavailable. Try again or upload a photo.')
      }, 10000)
      await video.play()
      if (current(id)) {
        message.textContent = 'Rear camera · Keep the package in the frame.'
        sync()
      }
    } catch (e) {
      if (current(id))
        endCamera(
          e.name === 'NotAllowedError'
            ? 'Camera access denied. Allow camera access in your browser settings or upload a photo.'
            : 'Rear camera unavailable. Try again or upload a photo.',
        )
    }
  }
  video.addEventListener('canplay', sync)
  async function choose(file) {
    if (reading || state.saving || opening || !file) return
    reading = true
    const id = ++attempt
    message.textContent = 'Preparing photo…'
    sync()
    let temp
    try {
      if (file instanceof File) {
        if (!/^image\/(png|jpeg|webp)$/.test(file.type) || !file.size || file.size > 25 * 1024 * 1024)
          throw Error('Choose a JPG, PNG or WebP photo up to 25 MB.')
        const image = new Image()
        image.src = temp = URL.createObjectURL(file)
        await image.decode()
        if (!current(id)) return
        if (file.size <= 5242880 && image.naturalWidth * image.naturalHeight <= 20000000) return setFile(file)
        file = photoCanvas(image, image.naturalWidth, image.naturalHeight)
      }
      const blob = await new Promise((resolve) => file.toBlob(resolve, 'image/jpeg', 0.9))
      if (!blob?.size || blob.size > 5242880) throw Error('Choose a smaller image or take a new photo.')
      if (current(id)) setFile(new File([blob], 'delivery.jpg', { type: 'image/jpeg' }))
    } catch (e) {
      if (current(id))
        message.textContent = e.name === 'Error' ? e.message : 'Cannot read that image. Try another photo.'
    } finally {
      if (temp) URL.revokeObjectURL(temp)
      picker.value = ''
      reading = false
      sync()
    }
  }
  function photoCanvas(source, width, height) {
    const canvas = document.createElement('canvas'),
      scale = Math.min(1, 1600 / Math.max(width, height))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height)
    return canvas
  }
  f.addEventListener('click', (e) => {
    const b = e.target.closest('[data-proof]')
    if (!b || b.disabled || state.saving || reading) return
    switch (b.dataset.proof) {
      case 'open':
        return openCamera()
      case 'cancel':
        return endCamera()
      case 'remove':
        return setFile(null)
      case 'upload':
        return picker.click()
      case 'capture':
        if (!stream || !video.videoWidth) return
        try {
          const frame = photoCanvas(video, video.videoWidth, video.videoHeight)
          endCamera()
          return choose(frame)
        } catch {
          endCamera('Could not capture the photo. Try again or upload a photo.')
        }
    }
  })
  picker.addEventListener('change', () => choose(picker.files[0]))
  f.addEventListener('input', sync)
  function pause() {
    if (opening) endCamera('Camera paused. Tap the camera button to resume.')
  }
  function hidden() {
    if (document.hidden) pause()
  }
  function dispose() {
    if (visible()) return
    observer.disconnect()
    modal.removeEventListener('close', dispose)
    document.removeEventListener('visibilitychange', hidden)
    window.removeEventListener('pagehide', pause)
    endCamera()
    setFile(null)
  }
  const observer = new MutationObserver(dispose)
  observer.observe(modal, { childList: true, attributes: true, attributeFilter: ['open'] })
  modal.addEventListener('close', dispose)
  document.addEventListener('visibilitychange', hidden)
  window.addEventListener('pagehide', pause)
  state.ready = ready
  state.sync = sync
  sync()
  showChange(f, o.total)
}
forms.deliver = async (d, f, id) => {
  const proof = f.deliveryProof
  if (!proof.ready()) throw Error('Add a delivery photo and check the amount received.')
  const message = $('.pod-message', f)
  proof.saving = true
  proof.sync()
  try {
    message.textContent = 'Uploading proof…'
    proof.uploaded ||= await upload(proof.file, 'delivery')
    if (!modal.open || !f.isConnected) return
    message.textContent = 'Confirming delivery…'
    await send('deliver', { id: +id, pod: proof.uploaded, tender: cents(d.tender) }, 'Delivery complete')
  } finally {
    proof.saving = false
    message.textContent = ''
    proof.sync()
  }
}

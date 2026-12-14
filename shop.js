let heroIndex = 0,
  editing = -1,
  workingLine,
  service = 'Dine-in',
  pay = 'Cash'
const itemName = (id) => product(id)?.name || 'Unavailable'
const categoryIcon = (n) =>
  /pizza/i.test(n)
    ? 'Pizza'
    : /tea|drink/i.test(n)
      ? 'CupSoda'
      : /combo/i.test(n)
        ? 'TicketPercent'
        : 'Sandwich'
const fav = (id) => S.me?.profile.favorites?.includes(id)
const categoryList = () => S.categories.slice().reverse()
function searchBox() {
  return `<label class="search">${icon('Search')}<input id="search" type="search" placeholder="Search pizza, milk tea, combos…" value="${h(search)}" aria-label="Search menu"></label>`
}
function categories(homeView = false) {
  const cats = categoryList()
  if (homeView) cats.sort((a, b) => Number(!a.name.includes('Pizza')) - Number(!b.name.includes('Pizza')))
  return (
    '<div class="chips ' +
    (homeView ? 'quick' : '') +
    '">' +
    (homeView ? '' : btn('All', 'category', 0, !category ? 'primary' : 'soft')) +
    cats
      .map((x) =>
        btn(
          '<span>' + h(x.name) + '</span>',
          'category',
          x.id,
          category === x.id ? 'primary' : 'soft',
          homeView || pos ? categoryIcon(x.name) : '',
        ),
      )
      .join('') +
    '</div>'
  )
}
function productCard(p) {
  return `<article class="food">
 <button class="food-link" type="button" ${attr('custom', p.id)}>${photo(p.image, 'food-image', p.name)}
 <span class="food-text"><b>${h(p.name)}</b><small>${h(p.description)}</small><strong>${cash(p.price)}</strong></span></button>
 ${pos ? '' : tap('Heart', 'favorite', p.id, 'Toggle favorite ' + p.name, 'heart ' + (fav(p.id) ? 'liked' : ''))}
 ${tap('Plus', 'custom', p.id, 'Customize ' + p.name, 'add')}</article>`
}
function catalog(rows) {
  return rows.length
    ? '<div class="catalog">' + rows.map(productCard).join('') + '</div>'
    : empty('No matching dishes', 'Try another category or search.')
}
function menuContent() {
  const rows = S.products.filter(
    (p) =>
      (!category || p.category === category) &&
      (page !== 'Favorites' || fav(p.id)) &&
      [p.name, p.description].join(' ').toLowerCase().includes(search.toLowerCase()),
  )
  return searchBox() + categories() + catalog(rows)
}
clicks.category = (k) => {
  category = +k
  if (customer && page === home) page = 'Menu'
  render()
}
clicks.favorite = (id) =>
  token
    ? send('favorite', { id: +id }, fav(+id) ? 'Removed from favorites' : 'Saved to favorites')
    : authDialog()
function customerHome() {
  let picks = S.products.filter((p) => p.featured)
  if (!picks.length) picks = S.products.slice(0, 3)
  const p = picks[heroIndex % picks.length],
    s = S.settings
  if (!p) return empty('The menu is being prepared', 'Please check back soon.', 'ChefHat')
  const hero = `<section class="hero">${photo(!heroIndex && s.banner ? s.banner : p.image, 'hero-image', p.name)}
 <div class="hero-copy"><span class="new">FEATURED</span><h1>${h(!heroIndex && s.headline ? s.headline : p.name)}</h1><p>${h(p.description)}</p>${btn('Order now', 'custom', p.id, 'primary order-now', 'ArrowRight')}</div></section>
 <div class="dots">${picks.map((x, i) => btn('', 'slide', i, i === heroIndex % picks.length ? 'selected' : '', '', 'Feature ' + (i + 1))).join('')}</div>`
  const top = S.bestsellers?.map((id) => product(id)).filter(Boolean) || []
  const list = top.length ? top : picks
  return (
    hero +
    categories(true) +
    titleRow(
      icon('Flame', 24) + (top.length ? ' Bestsellers' : ' House favorites'),
      navTo('See all', 'Menu', 'ChevronRight', 'text'),
    ) +
    catalog([...list, ...S.products.filter((p) => !list.includes(p))].slice(0, 6))
  )
}
clicks.slide = (k) => {
  heroIndex = +k
  render()
}
function lineValues(l) {
  const p = product(l.id)
  let price = p?.price || 0,
    labels = []
  l.choices.forEach((ids, i) =>
    ids.forEach((n) => {
      const opt = p?.groups[i]?.options[n]
      if (opt) {
        price += opt.price
        labels.push(opt.name)
      }
    }),
  )
  return { price, total: price * l.qty, labels }
}
const subtotal = () => sum(cart, (l) => lineValues(l).total)
function stepper(n, a, k = '') {
  return `<div class="step">${tap('Minus', a, k + '|-1', 'Decrease')}<b>${n}</b>${tap('Plus', a, k + '|1', 'Increase')}</div>`
}
function customize(id, index = -1) {
  const p = product(id)
  if (!p || !p.active) throw Error('Product unavailable')
  editing = index
  workingLine =
    index >= 0
      ? structuredClone(cart[index])
      : {
          id: p.id,
          qty: 1,
          note: '',
          choices: p.groups.map((g) =>
            g.multi
              ? []
              : [
                  g.name === 'Sugar'
                    ? Math.max(
                        0,
                        g.options.findIndex((o) => o.name === '50%'),
                      )
                    : 0,
                ],
          ),
        }
  const groups = p.groups
    .map(
      (
        g,
        i,
      ) => `<fieldset><legend>${h(g.name)} ${g.multi ? '<small>(Optional)</small>' : ''}</legend><div class="choices">
 ${g.options.map((v, j) => `<label class="choice"><input type="${g.multi ? 'checkbox' : 'radio'}" name="g${i}" value="${j}" ${workingLine.choices[i]?.includes(j) ? 'checked' : ''}><span>${h(v.name)}<small>${v.price ? '+' + cash(v.price) : g.name === 'Size' ? cash(p.price) : ''}</small></span></label>`).join('')}</div></fieldset>`,
    )
    .join('')
  pop(
    h(p.name),
    photo(p.image, 'product-hero', p.name) +
      `<div class="product-intro"><h2>${h(p.name)}</h2><strong>${cash(p.price)}</strong><p>${h(p.description)}</p></div>` +
      groups +
      field(
        'Special instructions',
        'note',
        workingLine.note,
        'text',
        'maxlength="180" placeholder="Optional"',
      ) +
      '<div id="step">' +
      stepper(workingLine.qty, 'step') +
      '</div><div id="addLine" class="sticky">' +
      lineButton() +
      '</div>',
    'custom',
    'product-modal',
  )
}
const lineButton = () =>
  submit(
    (editing < 0 ? 'Add to cart' : 'Update cart') + ' · ' + cash(lineValues(workingLine).total),
    'ShoppingCart',
  )
clicks.custom = (id) => customize(+id)
clicks.editLine = (i) => customize(cart[i].id, +i)
clicks.step = (k) => {
  workingLine.qty = Math.max(1, Math.min(99, workingLine.qty + Number(k.split('|')[1])))
  $('#step').innerHTML = stepper(workingLine.qty, 'step')
  $('#addLine').innerHTML = lineButton()
}
function readChoices(f) {
  workingLine.choices = product(workingLine.id).groups.map((g, i) =>
    new FormData(f).getAll('g' + i).map(Number),
  )
  $('#addLine').innerHTML = lineButton()
}
forms.custom = (d, f) => {
  readChoices(f)
  workingLine.note = d.note
  if (editing < 0) cart.push(workingLine)
  else cart[editing] = workingLine
  modal.close()
  render()
  toast('Cart updated')
}
clicks.quantity = (k) => {
  const [i, n] = k.split('|').map(Number)
  cart[i].qty = Math.min(99, cart[i].qty + n)
  if (!cart[i].qty) cart.splice(i, 1)
  render()
}
clicks.clear = () =>
  ask(
    'Clear cart?',
    'Remove all items in this order?',
    () => {
      cart = []
      modal.close()
      render()
    },
    'Clear cart',
    'danger',
  )
function bag() {
  const n = sum(cart, (l) => l.qty)
  const header = titleRow(
    (pos ? 'Order Cart' : 'My Cart') + ' (' + n + ')',
    cart.length ? btn(pos ? 'Clear all' : '', 'clear', '', 'text', 'Trash2', 'Clear cart') : '',
  )
  const items = cart
    .map((l, i) => {
      const p = product(l.id),
        v = lineValues(l)
      return `<div class="bag-item"><button class="line-link" ${attr('editLine', i)}>${photo(p?.image)}<span><b>${h(itemName(l.id))}</b><small>${h(v.labels.join(' · '))} ${h(l.note)}</small></span></button>${row('<b>' + cash(v.total) + '</b>', stepper(l.qty, 'quantity', i))}</div>`
    })
    .join('')
  const totals =
    row('Subtotal', cash(subtotal())) +
    row('Tax (' + S.settings.tax + '%)', cash(Math.round((subtotal() * S.settings.tax) / 100))) +
    row(
      '<b>Total</b>',
      '<strong>' + cash(subtotal() + Math.round((subtotal() * S.settings.tax) / 100)) + '</strong>',
      'total',
    )
  return `<section class="bag panel">${header}<div class="bag-body">${items || empty('Your cart is empty', 'Choose a dish from the menu.', 'ShoppingCart')}</div>
 ${
   !pos && cart.length
     ? titleRow('You might also like') +
       '<div class="recommend">' +
       S.products
         .filter((p) => !cart.some((l) => l.id === p.id))
         .slice(-2)
         .map((p) =>
           btn(
             photo(p.image) + '<span>' + h(p.name) + '<small>' + cash(p.price) + '</small></span>',
             'custom',
             p.id,
             'soft',
           ),
         )
         .join('') +
       '</div>'
     : ''
 }
 ${cart.length ? '<div class="stack bag-total">' + totals + (pos ? methodsBar() + bar(btn('Hold', 'hold', '', 'soft', 'History') + btn('Pay & confirm', 'checkout', '', 'primary grow', 'ArrowRight')) : btn('Proceed to checkout', 'checkout', '', 'primary wide', 'ArrowRight')) + '</div>' : !pos ? navTo('Explore menu', 'Menu', 'ArrowRight', 'primary wide') : ''}</section>`
}
const validMethods = (mode) =>
  S.settings.methods.filter((m) => m.active && !(mode === 'Delivery' ? m.name === 'Cash' : m.name === 'COD'))
const prepaid = (m) => m !== 'Cash' && m !== 'COD'
function methodsBar() {
  const methods = validMethods(service)
  if (!methods.some((x) => x.name === pay)) pay = methods[0]?.name
  return (
    '<div class="methods">' +
    methods
      .map((m) =>
        btn(
          h(m.name),
          'pay',
          m.name,
          pay === m.name ? 'success' : 'soft',
          m.name === 'Cash' ? 'Banknote' : 'CreditCard',
        ),
      )
      .join('') +
    '</div>'
  )
}
clicks.pay = (k) => {
  pay = k
  render()
}
clicks.mode = (k) => {
  service = k
  render()
}
clicks.hold = () => pop('Hold cart', field('Cart name', 'name') + submit('Hold order'), 'hold')
forms.hold = (d) =>
  send(
    'hold',
    { lines: cart, mode: service, method: pay, zone: S.settings.zones[0]?.name, ...d },
    'Cart held',
    () => {
      cart = []
    },
  )
function splitFields() {
  const names = S.settings.methods.filter((m) => m.active && prepaid(m.name)).map((m) => m.name)
  return (
    moneyField('Cash tendered (₱)', 'tender') +
    '<div id="change" class="total"></div>' +
    (names.length
      ? '<details><summary>Split with a manual payment</summary>' +
        stack(
          moneyField('Non-cash amount (₱)', 'split', 0, 'min="0"') +
            select('Method', 'splitMethod', names) +
            field('Transaction reference', 'reference', '', 'text', '') +
            tick('I verified this portion in our merchant account', 'verified'),
        ) +
        '</details>'
      : '')
  )
}
function methodInfo(m) {
  return (
    `<div class="payment-info"><b>${h(m.name)}</b><p>${h(m.instructions)}</p>${m.qr ? photo(m.qr, 'qr', 'Merchant QR code') : ''}</div>` +
    (prepaid(m.name)
      ? field('Transaction reference', 'reference') +
        (pos
          ? tick('I checked actual funds in the merchant account', 'verified', false, true)
          : fileField('Payment proof · JPG, PNG or WebP', 'proof', true) +
            '<small>Payment remains under review until verified by the cashier.</small>')
      : pos && m.name === 'Cash'
        ? splitFields()
        : '')
  )
}
function modeFields(mode) {
  const p = S.me.profile
  return (
    (mode === 'Delivery'
      ? select(
          'Delivery zone',
          'zone',
          S.settings.zones.map((z) => [z.name, z.name + ' · ' + cash(z.fee)]),
        ) +
        area('Delivery address', 'address', p.address, 'required') +
        (customer ? window.deliveryMap.field() : '') +
        field('Phone', 'phone', p.phone, 'tel')
      : mode === 'Dine-in'
        ? field('Table number', 'table')
        : '') + field('Order instructions', 'instructions', '', 'text', 'maxlength="300"')
  )
}
function selectMode(f, initial = false) {
  const mode = f.elements.mode.value,
    methods = validMethods(mode)
  $('#serviceFields').innerHTML = modeFields(mode)
  $('#paymentSelect').innerHTML = select(
    'Payment method',
    'method',
    methods.map((m) => m.name),
    initial && pos ? pay : '',
  )
  selectPayment(f)
}
function selectPayment(f) {
  const x = validMethods(f.elements.mode.value).find((m) => m.name === f.elements.method.value)
  $('#paymentFields').innerHTML = x ? methodInfo(x) : empty('No enabled payment method')
  updateTotals(f)
}
clicks.checkout = () => {
  if (!token) return authDialog()
  if (pos && !openShift()) return shiftDialog('open')
  if (!cart.length) return go('Menu')
  const modes = pos ? ['Dine-in', 'Takeaway', 'Pickup', 'Delivery'] : ['Delivery', 'Pickup', 'Dine-in']
  const promo = field('Apply voucher', 'code', '', 'text', 'placeholder="Enter code"')
  const reductions = pos
    ? select(
        'Discount',
        'discount',
        [
          ['', 'None'],
          ['Statutory', 'Statutory · ' + S.settings.statutory + '%'],
          ['Manual', 'Manual percentage'],
        ],
        '',
        '',
      ) + '<div id="manual"></div>'
    : S.me.points > 0
      ? numeric('Use rewards · ' + S.me.points + ' available', 'redeem', 0, 0, S.me.points)
      : ''
  pop(
    'Checkout',
    select('Order type', 'mode', modes, pos ? service : S.settings.zones.length ? 'Delivery' : 'Pickup') +
      (pos ? field('Customer', 'name', 'Walk-in') : '') +
      '<div class="stack" id="serviceFields"></div>' +
      field('Scheduled service · Manila time', 'scheduled', '', 'datetime-local', '') +
      promo +
      reductions +
      '<div id="paymentSelect"></div><div id="paymentFields" class="stack"></div><div id="totals"></div>' +
      submit(pos ? 'Confirm & send to kitchen' : 'Place order', 'ArrowRight'),
    'checkout',
  )
  selectMode($('form', modal), true)
}
function totals(d) {
  const s = S.settings,
    subtotalValue = subtotal(),
    fee = d.mode === 'Delivery' ? s.zones.find((z) => z.name === d.zone)?.fee || 0 : 0
  const p = S.promos.find((x) => x.code === d.code?.trim().toUpperCase() && x.minimum <= subtotalValue)
  const percent = d.code ? p?.percent || 0 : d.discount === 'Statutory' ? s.statutory : Number(d.manual || 0)
  const discount = Math.round((subtotalValue * percent) / 100) + Number(d.redeem || 0) * s.pointValue
  const tax = Math.round(((subtotalValue - discount) * s.tax) / 100)
  return { fee, discount, tax, total: subtotalValue + fee + tax - discount, invalid: d.code && !p }
}
function updateTotals(f) {
  const d = Object.fromEntries(new FormData(f)),
    t = totals(d)
  $('#totals').innerHTML =
    row('Subtotal', cash(subtotal())) +
    row('Delivery fee', cash(t.fee)) +
    row('Discount', t.invalid ? 'Check voucher' : '−' + cash(t.discount)) +
    row('Tax', cash(t.tax)) +
    row('<b>Total</b>', '<b>' + cash(t.total) + '</b>', 'total')
  showChange(f, t.total)
}
function showChange(f, total) {
  if (!$('#change', f)) return
  const diff = cents(f.elements.tender.value) + cents(f.elements.split?.value) - total
  if (f.deliveryProof) {
    $('#change', f).innerHTML = row(diff < 0 ? 'Remaining' : 'Change', cash(Math.abs(diff)))
    return
  }
  $('#change', f).textContent = (diff < 0 ? 'Remaining ' : 'Change ') + cash(Math.abs(diff))
}
async function cashData(d) {
  return {
    tender: d.tender != null ? cents(d.tender) : undefined,
    verified: !!d.verified,
    split: cents(d.split),
    splitMethod: d.splitMethod,
    reference: d.reference,
  }
}
forms.checkout = async (d, f) => {
  if (customer && d.mode === 'Delivery') Object.assign(d, window.deliveryMap.fields(f, true))
  const t = totals(d)
  if (t.invalid) throw Error('Check the voucher code or minimum')
  if (d.discount && d.code) throw Error('Choose one discount or voucher')
  if (d.split > 0 && (!d.reference || !d.verified))
    throw Error('Verify the split payment and enter its reference')
  const payload = {
    ...d,
    ...(await cashData(d)),
    proof: await upload(d.proof, 'payment'),
    scheduled: d.scheduled ? Date.parse(d.scheduled + ':00+08:00') : null,
    redeem: Number(d.redeem || 0),
    discount: d.discount === 'Manual' ? Number(d.manual) : d.discount,
    lines: cart,
    total: t.total,
  }
  await send(
    'place',
    payload,
    (r) => 'Order placed · ' + number(r.id),
    (r) => {
      cart = []
      page = 'Orders'
      orderFilter = ''
      search = ''
      window.scrollTo(0, 0)
    },
  )
}
function ticketLines(o, prices = true) {
  return o.lines
    .map(
      (l) =>
        `<div class="line">${photo(l.image)}<div><b>${l.qty} × ${h(l.name)}</b><small>${h(l.options.join(' · '))}</small>${l.note ? '<small class="accent">' + h(l.note) + '</small>' : ''}</div>${prices ? '<b>' + cash(l.price * l.qty) + '</b>' : ''}</div>`,
    )
    .join('')
}
function receipt(o) {
  return stack(
    row('<b>' + number(o.id) + '</b>', dateText(o.created)) +
      row(h(o.name) + ' · ' + h(o.mode), h(o.source)) +
      ticketLines(o) +
      row('Subtotal', cash(o.subtotal)) +
      row('Discount · ' + h(o.discountLabel), cash(o.discount)) +
      row('Tax', cash(o.tax)) +
      row('Delivery', cash(o.fee)) +
      row('<b>Total</b>', '<b>' + cash(o.total) + '</b>', 'total') +
      row(h(o.method), h(o.payment)) +
      (o.split ? row(h(o.split.method), cash(o.split.amount)) : '') +
      (o.tender ? row('Tendered', cash(o.tender)) + row('Change', cash(o.change)) : '') +
      (o.table ? row('Table', h(o.table)) : '') +
      (o.scheduled ? row('Scheduled', dateText(o.scheduled)) : '') +
      '<small>' +
      h(o.instructions) +
      '</small>',
  )
}
function progress(o) {
  const delivery = o.mode === 'Delivery'
  const steps = [
    'Order placed',
    'Confirmed',
    'Preparing your order',
    'Ready for handover',
    ...(delivery ? ['On the way'] : []),
    'Completed',
  ]
  const current =
    o.state === 'Completed'
      ? steps.length - 1
      : o.delivery === 'On the way'
        ? 4
        : ['New', 'Confirmed', 'Preparing', 'Ready'].indexOf(o.state)
  return (
    '<div class="timeline">' +
    steps
      .map(
        (s, i) =>
          `<div class="${i < current || (i === current && o.state === 'Completed') ? 'done' : i === current ? 'current' : ''}">${icon(i <= current ? 'CircleCheck' : 'Clock', 22)}<b>${s}</b></div>`,
      )
      .join('') +
    '</div>'
  )
}
function customerOrder(o) {
  const stopped = ['Completed', 'Cancelled'].includes(o.state)
  return tile(
    number(o.id),
    stack(
      row(
        h(o.mode) + ' · ' + h(o.method) + ' ' + badge(o.payment),
        '<strong>' + cash(o.total) + '</strong>',
      ) +
        '<small>' +
        dateText(o.created) +
        (o.scheduled ? ' · Scheduled ' + dateText(o.scheduled) : '') +
        '</small>' +
        (o.mode === 'Delivery' ? row('Delivery', badge(o.delivery)) : '') +
        (o.delivery === 'On the way' && !stopped && !o.blocked
          ? btn('Track rider', 'trackRider', o.id, 'primary wide', 'Navigation')
          : '') +
        (o.reason ? '<p>' + h(o.reason) + '</p>' : '') +
        (o.exception ? row(h(o.exception.type), badge(o.exception.status)) : '') +
        (!stopped && !o.blocked && !['Returned', 'Failed'].includes(o.delivery) ? progress(o) : '') +
        '<details><summary>Order details</summary>' +
        receipt(o) +
        '</details>' +
        (o.payment === 'Rejected' ? btn('Resubmit payment', 'resubmit', o.id, 'primary', 'Upload') : '') +
        (stopped
          ? btn('Order again', 'reorder', o.id, 'soft', 'RefreshCw')
          : !o.blocked
            ? btn('Request cancellation', 'request', o.id, 'text')
            : ''),
    ),
    orderStatus(o),
  )
}
clicks.request = (id) =>
  pop('Cancellation or refund', field('Reason', 'reason') + submit('Submit request'), 'request|' + id)
forms.request = (d, f, id) => send('request', { ...d, id: +id }, 'Request submitted')
clicks.resubmit = (id) =>
  pop(
    'Resubmit proof',
    methodInfo(S.settings.methods.find((m) => m.name === order(id).method)) + submit('Submit proof'),
    'resubmit|' + id,
  )
forms.resubmit = async (d, f, id) =>
  send(
    'resubmit',
    { id: +id, reference: d.reference, proof: await upload(d.proof, 'payment') },
    'Submitted for review',
  )
clicks.reorder = (id) => {
  const rows = order(id).lines
  if (rows.some((l) => !product(l.id) || product(l.id).groups.length !== l.choices.length))
    throw Error('Menu changed. Please choose from the current menu.')
  cart.push(...rows.map(({ id, choices, qty, note }) => ({ id, choices, qty, note })))
  go('Cart')
}
clicks.filter = (k) => {
  orderFilter = k
  render()
}
function filters(names) {
  return (
    '<div class="chips filters">' +
    names
      .map((x, i) => btn(h(x), 'filter', x, (orderFilter || names[0]) === x ? 'primary' : 'soft'))
      .join('') +
    '</div>'
  )
}
function storefront() {
  switch (page) {
    case 'Home':
      return customerHome()
    case 'Menu':
    case 'Favorites':
      return '<h1>' + page + '</h1>' + menuContent()
    case 'Cart':
      return '<div class="narrow">' + bag() + '</div>'
    case 'Orders': {
      const rows = S.orders.filter(
        (o) => ['Completed', 'Cancelled'].includes(o.state) === (orderFilter === 'History'),
      )
      return (
        '<h1>My Orders</h1>' +
        filters(['Ongoing', 'History']) +
        ('<div class="cards">' + (rows.map(customerOrder).join('') || empty('No orders here yet')) + '</div>')
      )
    }
    case 'Rewards':
      return (
        tile(
          'My rewards',
          metric('Points balance', S.me.points, 'Gift', 'green') +
            row('Earn one point per', S.settings.earn ? cash(S.settings.earn) : 'Disabled') +
            row('Value per point', cash(S.settings.pointValue)),
        ) +
        tile(
          'Vouchers',
          S.promos
            .map((p) =>
              row(
                '<b>' +
                  h(p.code) +
                  '</b><small>Min. ' +
                  cash(p.minimum) +
                  ' · Until ' +
                  p.expiry +
                  '</small>',
                badge(p.percent + '% off', 'green'),
              ),
            )
            .join('') || empty('No active vouchers'),
        )
      )
    case 'Support':
      return tile(
        'Contact the store',
        stack(
          '<p>' +
            h(S.settings.support || 'Please contact your selected branch at the counter.') +
            '</p>' +
            row('Daily · Manila time', S.settings.opens + ' – ' + S.settings.closes) +
            navTo('Manage your orders', 'Orders', 'ClipboardList'),
        ),
      )
    default:
      return tile(
        'Account',
        accountBody() +
          bar(
            navTo('Favorites', 'Favorites', 'Heart') +
              navTo('Rewards', 'Rewards', 'Gift') +
              navTo('Support', 'Support', 'Headphones'),
          ),
      )
  }
}

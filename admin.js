let reportDate = day(),
  period = 7,
  measure = 'Sales'
const ing = (id) => byId(S.ingredients, id)
const labelOf = (a, id) => h(byId(a, id)?.name || '—')
const recipeText = (recipe) =>
  recipe.map((r) => h(ing(r.ingredient)?.name) + ' × ' + r.qty + ' ' + h(ing(r.ingredient)?.unit)).join(', ')
const stock = (id) =>
  sum(
    S.lots.filter((l) => l.ingredient === id && l.expiry >= day()),
    (l) => l.qty - l.held,
  )
const lowStock = () => S.ingredients.filter((i) => stock(i.id) <= i.low)
const costOf = (recipe) =>
  sum(
    recipe,
    (r) =>
      r.qty *
      (S.lots
        .filter((l) => l.ingredient === r.ingredient && l.qty > l.held && l.expiry >= day())
        .sort((x, y) => x.expiry.localeCompare(y.expiry))[0]?.cost || 0),
  )
const editBtn = (kind, x) => tap('Pencil', 'edit', kind + '|' + x.id, 'Edit ' + x.name)
const addBtn = (kind, title) => btn(title, 'edit', kind, 'primary', 'Plus')
function report(start, end) {
  const inRange = (t) => !!t && day(t) >= start && day(t) <= end
  const placed = S.orders.filter((o) => inRange(o.created))
  const sold = S.orders.filter((o) => inRange(o.completedAt)),
    entries = S.ledger.filter((e) => inRange(e.time))
  const sales = sum(sold, (o) => o.total)
  const collected = sum(
    entries.filter((x) => ['Payment', 'COD'].includes(x.type)),
    (x) => x.amount,
  )
  const refunds = -sum(
    entries.filter((x) => x.type === 'Refund'),
    (x) => x.amount,
  )
  const remitted = sum(
    entries.filter((x) => x.type === 'Remittance'),
    (x) => x.amount,
  )
  const outstanding = sum(
    S.orders.filter((x) => ['Pending', 'Submitted'].includes(x.remit)),
    (o) => o.total,
  )
  const costs = sum(sold, (o) => o.cost)
  const expenses = sum(
    S.expenses.filter((x) => x.date >= start && x.date <= end),
    (x) => x.amount,
  )
  const waste = -sum(
    S.movements.filter((x) => ['discard', 'waste'].includes(x.type) && inRange(x.time)),
    (x) => x.cost,
  )
  const reversedSales = S.orders.filter((o) => o.completedAt && inRange(o.refundedAt))
  const taxes = sum(sold, (o) => o.tax) - sum(reversedSales, (o) => o.tax)
  const profit = sales - sum(reversedSales, (o) => o.total) - costs - taxes,
    net = profit - expenses - waste
  return {
    placed,
    sold,
    entries,
    sales,
    collected,
    refunds,
    remitted,
    outstanding,
    costs,
    expenses,
    waste,
    taxes,
    profit,
    net,
    margin: sales ? ((profit / sales) * 100).toFixed(1) + '%' : '—',
  }
}
function dateRange() {
  return Array.from({ length: period }, (_, i) =>
    new Date(Date.parse(reportDate) + (i - period + 1) * 86400000).toISOString().slice(0, 10),
  )
}
function dateControl() {
  return bar(
    field('', 'reportDate', reportDate, 'date', 'id="reportDate" aria-label="Period ending"') +
      select(
        '',
        'period',
        [
          [7, 'Last 7 days'],
          [14, 'Last 14 days'],
          [30, 'Last 30 days'],
        ],
        period,
        'id="period" aria-label="Report period"',
      ),
  )
}
const topProducts = (orders) => {
  const totals = new Map()
  for (const o of orders) for (const l of o.lines) totals.set(l.id, (totals.get(l.id) || 0) + l.qty)
  return [...totals].sort((a, b) => b[1] - a[1])
}
function salesChart(series, dates) {
  const vals = series.map((s) =>
    measure === 'Sales' ? s.sales : measure === 'Orders' ? s.placed.length : s.profit,
  )
  const max = Math.max(1, ...vals.map(Math.abs)),
    total = sum(vals, (n) => n)
  const n = vals.length,
    points = vals.map((v, i) => [((i + 0.5) * 400) / n, 125 - 110 * Math.max(0, v / max)])
  return (
    '<div class="chips mini">' +
    ['Sales', 'Orders', 'Profit']
      .map((x) => btn(x, 'measure', x, x === measure ? 'brown' : 'soft'))
      .join('') +
    '</div><h2>' +
    (measure === 'Orders' ? total : cash(total)) +
    '</h2>' +
    `<svg viewBox="0 0 400 156" class="chart" role="img" aria-label="${measure} by day">
 <defs><linearGradient id="bars" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f88d16"/><stop offset="1" stop-color="#ffd495" stop-opacity=".25"/></linearGradient></defs>
 ${[15, 42, 70, 97, 125].map((y) => `<path d="M0 ${y}h400" stroke="currentColor" opacity=".1"/>`).join('')}
 ${points.map(([x, y], i) => `<rect x="${x - 122 / n}" y="${y}" width="${244 / n}" height="${125 - y}" fill="url(#bars)" rx="3"><title>${dates[i]} · ${measure === 'Orders' ? vals[i] : cash(vals[i])}</title></rect>`).join('')}
 <polyline fill="none" stroke="#af5714" stroke-width="2" points="${points.map((x) => x.join(',')).join(' ')}"/>
 ${points.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3" stroke="#aa4c11" fill="#fff"/>${i % Math.ceil(n / 7) ? '' : `<text x="${x}" y="147" text-anchor="middle" font-size="10" fill="currentColor">${dates[i].slice(5)}</text>`}`).join('')}</svg>`
  )
}
clicks.measure = (k) => {
  measure = k
  render()
}
function ring(rows) {
  const colors = ['#f78314', '#994519', '#a9d665', '#489341'],
    total = rows.length
  let at = 0,
    stops = [],
    labels = []
  ;['Dine-in', 'Takeaway', 'Pickup', 'Delivery'].forEach((mode, i) => {
    const n = rows.filter((x) => x.mode === mode).length,
      pct = total ? (n * 100) / total : 0
    stops.push(colors[i] + ' ' + at + '% ' + (at + pct) + '%')
    at += pct
    labels.push(
      row(
        `<i class="dot" style="background:${colors[i]}"></i>${mode}`,
        '<b>' + n + '</b> · ' + pct.toFixed(0) + '%',
      ),
    )
  })
  return (
    `<div class="ring" style="background:${total ? 'conic-gradient(' + stops.join(',') + ')' : 'var(--line)'}"><div><strong>${total}</strong><small>Orders</small></div></div>` +
    labels.join('')
  )
}
function kpi(series, title, key, symbol, style = 'orange') {
  const values = series
    .slice(-7)
    .map((r) => (key === 'margin' ? parseFloat(r[key]) || 0 : key === 'placed' ? r.placed.length : r[key]))
  const value = values.at(-1),
    previous = values.at(-2),
    up = value >= previous
  const lo = Math.min(...values),
    range = Math.max(1, Math.max(...values) - lo)
  const trend = previous
    ? (((value - previous) / Math.abs(previous)) * 100).toFixed(1) + '%'
    : value
      ? 'New'
      : '—'
  const pts = values.map((v, i) => [i * 12, 25 - ((v - lo) * 21) / range].join(',')).join(' ')
  const extra =
    '<div class="trend">' +
    badge((previous && up ? '+' : '') + trend, up ? 'green' : 'red') +
    '<small>vs. prior day</small><svg viewBox="0 0 74 30" aria-hidden="true"><polyline points="' +
    pts +
    '" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div>'
  return metric(
    title,
    key === 'placed' ? value : key === 'margin' ? series.at(-1).margin : cash(value),
    symbol,
    style,
    extra,
  )
}
function dashboard() {
  const dates = dateRange(),
    series = dates.map((d) => report(d, d)),
    r = series.at(-1),
    all = report(dates[0], reportDate),
    top = topProducts(all.sold)
  const alerts = lowStock(),
    expire = S.lots.filter((x) => x.qty && x.expiry < day(Date.now() + 7 * 86400000)),
    issues = S.shortages.filter((x) => !x.resolved)
  const view = (text, p) => navTo(text, p, 'ChevronRight', 'text small')
  const stats =
    '<div class="metrics">' +
    kpi(series, 'Total Sales', 'sales', 'Wallet') +
    kpi(series, 'Total Orders', 'placed', 'ShoppingBag', 'green') +
    kpi(series, 'Gross Profit', 'profit', 'Banknote') +
    kpi(series, 'Profit Margin', 'margin', 'BadgePercent', 'green') +
    '</div>'
  const topItems = top
    .slice(0, 5)
    .map(([id, n], i) =>
      row(
        bar(badge(i + 1) + photo(product(id)?.image, 'tiny') + '<b>' + h(itemName(id)) + '</b>'),
        n + ' sold',
      ),
    )
    .join('')
  const selling = tile(
    icon('Crown') + ' Top Selling Products',
    topItems || empty('No completed sales'),
    '<small>' + period + ' days</small>',
  )
  const insights = tile(
    icon('Sparkles') + ' Business Insights',
    stack(
      row('Pending COD', cash(all.outstanding), 'total') +
        row('Open approvals', countFor('Approvals'), 'total') +
        row('Waste cost', cash(all.waste), 'total') +
        row('Shortage reports', issues.length, 'total'),
    ),
  )
  const recent = tile(
    icon('ReceiptText') + ' Recent Orders',
    S.orders
      .slice(0, 5)
      .map((o) => row(number(o.id) + ' <small>' + h(o.mode) + '</small>', orderStatus(o)))
      .join('') || empty('No recent orders'),
    view('View all', 'Orders'),
  )
  const inventory = tile(
    'Inventory Alerts',
    (alerts
      .slice(0, 5)
      .map((i) =>
        row(h(i.name) + '<small>' + stock(i.id) + ' ' + h(i.unit) + ' left</small>', badge('Low stock')),
      )
      .join('') || empty('Stock levels look good', '', 'CircleCheck')) +
      row('Expired or due within 7 days', expire.length),
    view('View', 'Inventory'),
  )
  return (
    dateControl() +
    stats +
    '<div class="dash">' +
    tile('Sales Performance', salesChart(series, dates), '', 'chart-box') +
    tile('Order Overview', ring(r.placed)) +
    inventory +
    '</div><div class="dash three">' +
    selling +
    insights +
    recent +
    '</div>'
  )
}
function finance() {
  const dates = dateRange(),
    r = report(dates[0], reportDate)
  return (
    titleRow(page, dateControl()) +
    '<div class="metrics">' +
    metric('Completed sales', cash(r.sales), 'ChartColumn') +
    metric('Collected', cash(r.collected), 'Wallet', 'green') +
    metric('Pending COD · all dates', cash(r.outstanding), 'Truck') +
    metric('Net profit', cash(r.net), 'ChartNoAxesCombined', 'green') +
    '</div>' +
    tile(
      'Profit & collections',
      table(
        ['Sales', 'Refunds', 'Net tax', 'Ingredients', 'Waste', 'Expenses', 'Gross profit', 'COD remitted'],
        [[r.sales, r.refunds, r.taxes, r.costs, r.waste, r.expenses, r.profit, r.remitted].map(cash)],
      ) +
        '<small>Sales use completion date. Collections include rider COD once. Refunds use payout date. Inventory purchases enter cost when consumed. Cash movements are separate.</small>',
      btn('Export', 'export', 'reports', 'soft', 'Download'),
    ) +
    (page === 'Finance'
      ? tile(
          'Expenses',
          table(
            ['Date', 'Expense', 'Amount'],
            S.expenses.map((x) => [x.date, h(x.name), cash(x.amount)]),
          ),
          addBtn('expense', 'Add expense'),
        )
      : tile(
          'Daily totals',
          table(
            ['Day', 'Orders', 'Sales', 'Collected', 'Refunds', 'Profit'],
            dates.map((d) => {
              const v = report(d, d)
              return [d, v.placed.length, ...[v.sales, v.collected, v.refunds, v.net].map(cash)]
            }),
          ),
        )) +
    tile('Ledger', ledgerTable(r.entries)) +
    tile('Cash reconciliation', shiftTable(S.shifts))
  )
}
function inventoryList() {
  return (
    tile(
      'Stock levels',
      table(
        ['Ingredient', 'Available', 'Reserved', 'Low at', 'Unit', ...(admin ? ['Edit'] : [])],
        S.ingredients.map((i) => [
          h(i.name),
          stock(i.id) <= i.low ? badge(stock(i.id), 'red') : stock(i.id),
          sum(
            S.lots.filter((l) => l.ingredient === i.id),
            (l) => l.held,
          ),
          i.low,
          h(i.unit),
          ...(admin ? [editBtn('ingredient', i)] : []),
        ]),
      ),
      admin ? addBtn('ingredient', 'Ingredient') : '',
    ) +
    tile(
      'Batches · First expiry first out',
      table(
        ['Lot', 'Ingredient', 'Expiry', 'On hand', 'Held', ...(admin ? ['Unit cost'] : [])],
        S.lots
          .slice()
          .sort((a, b) => a.expiry.localeCompare(b.expiry))
          .map((x) => [
            h(x.lot),
            labelOf(S.ingredients, x.ingredient),
            badge(
              x.expiry,
              x.expiry < day() ? 'red' : x.expiry <= day(Date.now() + 7 * 86400000) ? 'amber' : 'green',
            ),
            x.qty,
            x.held,
            ...(admin ? [cash(x.cost)] : []),
          ]),
      ),
    )
  )
}
function shortageList() {
  return tile(
    'Shortage reports',
    table(
      ['When', 'Note', 'Status'],
      S.shortages.map((x) => [
        dateText(x.time),
        h(x.note),
        x.resolved ? badge('Resolved', 'green') : admin ? btn('Resolve', 'resolve', x.id) : badge('Open'),
      ]),
    ),
  )
}
clicks.resolve = (k) => send('resolve', { id: +k }, 'Shortage resolved')
function inventory() {
  return (
    bar(
      ['receive', 'count', 'adjust', 'waste']
        .map((k, i) =>
          btn(
            ['Receive', 'Stock count', 'Adjustment', 'Waste'][i],
            'inventory',
            k,
            i ? 'soft' : 'primary',
            i ? 'ClipboardList' : 'Plus',
          ),
        )
        .join(''),
    ) +
    inventoryList() +
    shortageList() +
    tile(
      'Movements',
      table(
        ['Time', 'Lot', 'Type', 'Units', 'Value', 'Reason'],
        S.movements.map((x) => [dateText(x.time), x.lot || '—', x.type, x.qty, cash(x.cost), h(x.note)]),
      ),
    ) +
    tile(
      'Kitchen allocations',
      table(
        ['Order', 'Lot', 'Units', 'Cost', 'State'],
        S.allocations.map((x) => [number(x.orderId), x.lot, x.qty, cash(x.cost), badge(x.status)]),
      ),
    )
  )
}
const buyingFields = () =>
  select('Ingredient', 'ingredient', S.ingredients) +
  select('Supplier', 'supplier', S.suppliers) +
  grid(numeric('Quantity', 'qty', 1, 1), moneyField('Cost per unit', 'cost'))
clicks.inventory = (k) => {
  const [a, id] = k.split('|')
  const lot = S.lots.map((x) => [x.id, x.lot + ' · ' + ing(x.ingredient).name + ' · ' + x.qty + ' on hand'])
  const fields =
    a === 'receive'
      ? (id ? badge('Purchase #' + id) : buyingFields()) +
        field('Lot code', 'lot') +
        field('Expiry', 'expiry', '', 'date')
      : select('Batch', 'lot', lot) +
        numeric(
          a === 'count' ? 'Counted units' : a === 'adjust' ? 'Quantity change (+ or −)' : 'Waste quantity',
          'qty',
          '',
          a === 'adjust' ? -10000000 : a === 'count' ? 0 : 1,
        ) +
        field('Reason', 'note')
  pop(
    { receive: 'Receive stock', count: 'Stock count', adjust: 'Stock adjustment', waste: 'Record wastage' }[
      a
    ],
    fields + submit('Save movement'),
    'inventory|' + k,
  )
}
forms.inventory = (d, f, a, id) =>
  send(
    a,
    {
      lot: a === 'receive' ? d.lot : +d.lot,
      qty: +d.qty,
      cost: cents(d.cost),
      ingredient: +d.ingredient,
      supplier: +d.supplier,
      expiry: d.expiry,
      note: d.note,
      purchase: +id || undefined,
    },
    'Inventory updated',
  )
function purchasing() {
  return (
    tile(
      'Suppliers',
      table(
        ['Name', 'Contact', 'Edit'],
        S.suppliers.map((x) => [h(x.name), h(x.contact), editBtn('supplier', x)]),
      ),
      addBtn('supplier', 'Supplier'),
    ) +
    tile(
      'Purchase orders',
      table(
        ['PO', 'Supplier', 'Item', 'Units', 'Amount', 'Receiving'],
        S.purchases.map((x) => [
          x.id,
          labelOf(S.suppliers, x.supplier),
          labelOf(S.ingredients, x.ingredient),
          x.qty,
          cash(x.qty * x.cost),
          x.received ? badge('Received') : btn('Receive', 'inventory', 'receive|' + x.id),
        ]),
      ),
      addBtn('purchase', 'Purchase'),
    )
  )
}
function products() {
  return (
    tile(
      'Menu',
      table(
        ['Product', 'Category', 'Price', 'Base recipe cost', 'Station', 'Status', 'Edit'],
        S.products.map((x) => [
          bar(photo(x.image, 'tiny') + h(x.name)),
          labelOf(S.categories, x.category),
          cash(x.price),
          cash(costOf(x.recipe)),
          h(x.station),
          badge(x.active ? 'Active' : 'Hidden', x.active ? 'green' : 'amber'),
          editBtn('product', x),
        ]),
      ),
      bar(
        btn('Import', 'import', '', 'soft', 'Upload') +
          btn('Export', 'export', 'products', 'soft', 'Download') +
          addBtn('product', 'Product'),
      ),
    ) +
    tile(
      'Categories',
      bar(S.categories.map((x) => btn(h(x.name), 'edit', 'category|' + x.id, 'soft', 'Pencil')).join('')),
      addBtn('category', 'Category'),
    )
  )
}
function repeatGroup(type, rows) {
  return `<div class="repeat" data-kind="${type}"><div>${rows.map((x) => repeatRow(type, x)).join('')}</div>${btn('Add ' + { group: 'variant group', option: 'option', ingredient: 'ingredient', zone: 'delivery zone' }[type], 'addRow', type, 'text', 'Plus')}</div>`
}
function repeatRow(t, x = {}) {
  const content =
    t === 'ingredient'
      ? grid(
          select('Ingredient', 'ingredient', S.ingredients, x.ingredient),
          numeric('Quantity', 'qty', x.qty || 1, 1),
        )
      : t === 'group'
        ? field('Group name', 'groupName', x.name) +
          tick('Optional · allow multiple add-ons', 'multi', x.multi) +
          repeatGroup('option', x.options || [{}])
        : grid(
            field(t === 'zone' ? 'Delivery zone' : 'Option', 'itemName', x.name),
            moneyField(t === 'zone' ? 'Fee' : 'Extra price', 'price', x.price || x.fee || 0),
          ) + (t === 'option' ? repeatGroup('ingredient', x.recipe || []) : '')
  return `<div class="repeat-row">${tap('X', 'removeRow', '', 'Remove row')}${content}</div>`
}
clicks.addRow = (k, b) => b.previousElementSibling.insertAdjacentHTML('beforeend', repeatRow(k))
clicks.removeRow = (k, b) => b.parentElement.remove()
function repeatValues(root, t) {
  const group = $('.repeat[data-kind="' + t + '"]', root)
  if (!group) return []
  return Array.from(group.firstElementChild.children).map((r) => {
    const value = (k) => $('[name="' + k + '"]', r).value
    if (t === 'ingredient') return { ingredient: +value('ingredient'), qty: +value('qty') }
    if (t === 'group')
      return {
        name: value('groupName'),
        multi: $('[name="multi"]', r).checked,
        options: repeatValues(r, 'option'),
      }
    if (t === 'zone') return { name: value('itemName'), fee: cents(value('price')) }
    return { name: value('itemName'), price: cents(value('price')), recipe: repeatValues(r, 'ingredient') }
  })
}
const collection = (k) =>
  ({
    product: S.products,
    category: S.categories,
    supplier: S.suppliers,
    ingredient: S.ingredients,
    promo: S.promos,
    branch: S.branches,
    staff: S.staff,
  })[k]
clicks.edit = (k) => {
  const [kind, id] = k.split('|'),
    x = byId(collection(kind), id) || {}
  let fields = field('Name', 'name', x.name)
  if (kind === 'product') {
    if (!S.ingredients.length || !S.categories.length)
      throw Error('Create a category and at least one ingredient first')
    fields +=
      area('Description', 'description', x.description) +
      grid(
        moneyField('Price (₱)', 'price', x.price),
        select('Category', 'category', S.categories, x.category),
      ) +
      select('Station', 'station', ['Pizza', 'Milk tea', 'Both'], x.station) +
      fileField('Product photo', 'image') +
      bar(tick('Available', 'active', x.active ?? true) + tick('Featured', 'featured', x.featured)) +
      '<h3>Base recipe</h3>' +
      repeatGroup('ingredient', x.recipe || [{}]) +
      '<h3>Variants & add-ons</h3><small>Single-choice groups require one selection. Add ingredients under an option for any extra stock used.</small>' +
      repeatGroup('group', x.groups || [])
  }
  if (kind === 'supplier') fields += field('Contact', 'contact', x.contact, 'text', '')
  if (kind === 'purchase') fields = buyingFields()
  if (kind === 'expense')
    fields += moneyField('Amount', 'amount') + field('Expense date', 'date', day(), 'date')
  if (kind === 'ingredient')
    fields += field('Unit (e.g. grams)', 'unit', x.unit) + numeric('Low stock at', 'low', x.low || 0)
  if (kind === 'promo')
    fields =
      field('Voucher code', 'code', x.code) +
      numeric('Percent off', 'percent', x.percent || 10, 1, 100) +
      moneyField('Minimum purchase', 'minimum', x.minimum || 0) +
      field('Valid through', 'expiry', x.expiry, 'date') +
      tick('Active', 'active', x.active ?? true)
  if (kind === 'staff')
    fields +=
      field('Username', 'login', x.login) +
      field(
        id ? 'New password (optional)' : 'Initial password',
        'password',
        '',
        'password',
        (id ? '' : 'required ') + 'minlength="12" autocomplete="new-password"',
      ) +
      select('Home branch', 'branch', S.branches, x.branch || S.branch) +
      '<h3>Authorized roles</h3>' +
      bar(
        ['admin', 'pos', 'kitchen', 'delivery']
          .map((n) => tick(titles[n], n, x.roles?.split(',').includes(n)))
          .join(''),
      ) +
      tick('Active', 'active', x.active ?? true)
  pop((id ? 'Edit ' : 'New ') + kind, fields + submit('Save'), 'edit|' + k, kind === 'product' ? 'large' : '')
}
forms.edit = async (d, f, k, id) => {
  const x = byId(collection(k), id)
  let v = { ...d, id: Number(id) || undefined }
  if (k === 'product')
    v = {
      name: d.name,
      description: d.description,
      id: v.id,
      price: cents(f.querySelector('[name=price]').value),
      station: d.station,
      category: +d.category,
      image: await upload(d.image, 'public', x?.image),
      active: !!d.active,
      featured: !!d.featured,
      recipe: repeatValues(f, 'ingredient'),
      groups: repeatValues(f, 'group'),
    }
  if (k === 'purchase')
    v = { ingredient: +d.ingredient, supplier: +d.supplier, cost: cents(d.cost), qty: +d.qty }
  if (k === 'staff')
    v = {
      ...v,
      roles: ['admin', 'pos', 'kitchen', 'delivery'].filter((n) => d[n]),
      branch: +d.branch,
      active: !!d.active,
    }
  if (k === 'ingredient') v.low = +d.low
  if (k === 'expense') v.amount = cents(d.amount)
  if (k === 'promo') v = { ...v, active: !!d.active, percent: +d.percent, minimum: cents(d.minimum) }
  return send(k, v, 'Saved')
}
function settingsPage() {
  const s = S.settings
  return (
    tile(
      'Brand & operations',
      stack(
        row(h(s.brand), photo(s.logo, 'thumb')) +
          row('Opening hours', s.opens + ' – ' + s.closes) +
          row('Contact', h(s.support)) +
          row('Tax / statutory discount', s.tax + '% / ' + s.statutory + '%') +
          row('Rewards', cash(s.earn) + ' per point · ' + cash(s.pointValue) + ' value'),
      ),
      btn('Edit store', 'configure', 'store', 'primary', 'Pencil'),
    ) +
    tile(
      'Delivery zones',
      table(
        ['Area', 'Fee'],
        s.zones.map((z) => [h(z.name), cash(z.fee)]),
      ),
      btn('Edit zones', 'configure', 'zones', 'soft', 'Pencil'),
    ) +
    tile(
      'Manual payments',
      table(
        ['Method', 'Enabled', 'Instructions', 'QR', 'Edit'],
        s.methods.map((m, i) => [
          h(m.name),
          m.active ? 'Yes' : 'No',
          h(m.instructions),
          m.qr ? photo(m.qr) : '—',
          tap('Pencil', 'configure', i, 'Edit ' + m.name),
        ]),
      ),
    )
  )
}
clicks.configure = (k) => {
  const s = S.settings,
    m = s.methods[k]
  const body =
    k === 'store'
      ? field('Business name', 'brand', s.brand) +
        field('Contact & support', 'support', s.support, 'text', '') +
        field('Banner heading', 'headline', s.headline, 'text', '') +
        grid(fileField('Upload logo', 'logo'), fileField('Banner photo', 'banner')) +
        bar(tick('Clear logo', 'clearLogo') + tick('Clear banner', 'clearBanner')) +
        grid(field('Opens', 'opens', s.opens, 'time'), field('Closes', 'closes', s.closes, 'time')) +
        grid(
          numeric('Tax added (%)', 'tax', s.tax, 0, 100),
          numeric('Statutory discount (%)', 'statutory', s.statutory, 0, 100),
        ) +
        grid(
          moneyField('Spend per point', 'earn', s.earn),
          moneyField('Point value', 'pointValue', s.pointValue),
        )
      : k === 'zones'
        ? repeatGroup('zone', s.zones)
        : tick('Accept ' + h(m.name), 'active', m.active) +
          area('Merchant account and instructions', 'instructions', m.instructions) +
          fileField('Merchant QR image', 'qr') +
          tick('Remove QR', 'clear')
  pop(m ? h(m.name) : 'Store settings', body + submit('Save changes'), 'settings|' + k)
}
forms.settings = async (d, f, k) => {
  const s = structuredClone(S.settings)
  if (k === 'store')
    Object.assign(s, {
      brand: d.brand,
      support: d.support,
      headline: d.headline,
      opens: d.opens,
      closes: d.closes,
      tax: +d.tax,
      statutory: +d.statutory,
      earn: cents(d.earn),
      pointValue: cents(d.pointValue),
      logo: d.clearLogo ? '' : await upload(d.logo, 'public', s.logo),
      banner: d.clearBanner ? '' : await upload(d.banner, 'public', s.banner),
    })
  else if (k === 'zones') s.zones = repeatValues(f, 'zone')
  else {
    const m = s.methods[k]
    Object.assign(m, {
      active: !!d.active,
      instructions: d.instructions,
      qr: d.clear ? '' : await upload(d.qr, 'public', m.qr),
    })
  }
  return send('settings', s, 'Store settings saved')
}
function approvalList() {
  return (
    titleRow('Exceptional approvals') +
    '<div class="cards">' +
    (S.exceptions
      .map((e) => {
        const o = order(e.orderId)
        return tile(
          e.type + ' · ' + number(o.id),
          stack(
            row(h(e.reason), cash(o.total)) +
              row(dateText(e.created), badge(o.payment)) +
              '<details><summary>Order details</summary>' +
              receipt(o) +
              '</details>' +
              (e.status === 'Approved'
                ? '<small>' +
                  h(pendingText(o)) +
                  '. The cashier must finish this in POS → Orders → Exceptions.</small>'
                : '') +
              (e.status === 'Requested'
                ? bar(
                    btn('Approve', 'review', o.id + '|yes', 'success', 'Check') +
                      btn('Deny', 'review', o.id + '|no', 'outline-red', 'X'),
                  )
                : ''),
          ),
          badge(e.status),
        )
      })
      .join('') || empty('No requests')) +
    '</div>'
  )
}
clicks.review = (k) => {
  const [id, v] = k.split('|')
  ask((v === 'yes' ? 'Approve' : 'Deny') + ' request?', number(id), () =>
    send('review', { id: +id, approve: v === 'yes' }, 'Decision recorded'),
  )
}
clicks.backup = () => send('backup', {}, (r) => 'Saved ' + r.file)
clicks.restore = (file) =>
  pop(
    'Restore database?',
    `<p>Replace all branches and sign out all users. A safety snapshot will be taken first. Restoring ${h(file)}.</p>` +
      field('Admin password', 'password', '', 'password') +
      field('Type RESTORE', 'confirm') +
      submit('Restore', 'Database', 'danger wide'),
    'restore|' + file,
  )
forms.restore = (d, f, file) => send('restore', { ...d, file }, 'Database restored. Sign in again.', reset)
clicks.export = (k) =>
  download(k === 'reports' ? report(dateRange()[0], reportDate) : S[k], 'boba-' + k + '-' + day())
clicks.import = () =>
  pop(
    'Import menu',
    '<p>Use a product JSON export from this branch. Matching IDs replace existing items. Omit IDs to add products.</p>' +
      field('JSON file', 'file', '', 'file', 'required accept=".json"') +
      submit('Import'),
    'import',
  )
forms.import = async (d) => {
  if (d.file.size > 1000000) throw Error('Use a JSON file under 1 MB')
  const products = JSON.parse(await d.file.text())
  return send('import', { products }, 'Menu imported')
}
function management() {
  switch (page) {
    case 'Dashboard':
      return dashboard()
    case 'Products':
      return products()
    case 'Inventory':
      return inventory()
    case 'Purchasing':
      return purchasing()
    case 'Employees':
      return tile(
        'Staff accounts',
        table(
          ['Name', 'Login', 'Branch', 'Roles', 'Status', 'Edit'],
          S.staff.map((x) => [
            h(x.name),
            h(x.login),
            labelOf(S.branches, x.branch),
            x.roles
              .split(',')
              .map((r) => badge(titles[r]))
              .join(''),
            badge(x.active ? 'Active' : 'Disabled', x.active ? 'green' : 'red'),
            x.id === S.me.id ? btn('Profile', 'profile') : editBtn('staff', x),
          ]),
        ),
        addBtn('staff', 'Employee'),
      )
    case 'Settings':
      return settingsPage()
    case 'Branches':
      return tile(
        'Branches',
        table(
          ['Name', ''],
          S.branches.map((x) => [
            h(x.name),
            x.id === branchId ? editBtn('branch', x) : btn('Manage', 'changeBranch', x.id),
          ]),
        ),
        addBtn('branch', 'Branch'),
      )
    case 'Promotions':
      return tile(
        'Vouchers',
        table(
          ['Code', 'Discount', 'Minimum', 'Expires', 'Active', ''],
          S.promos.map((x) => [
            h(x.code),
            x.percent + '%',
            cash(x.minimum),
            x.expiry,
            x.active ? 'Yes' : 'No',
            editBtn('promo', x),
          ]),
        ),
        addBtn('promo', 'Promotion'),
      )
    case 'Reports':
    case 'Finance':
      return finance()
    case 'Approvals':
      return approvalList()
    case 'Orders':
      return tile(
        'Order monitor',
        table(
          [
            'Order',
            'Time',
            'Source',
            'Service',
            'Order state',
            'Payment',
            'Delivery',
            'Remit',
            'Total',
            'Proof',
          ],
          S.orders.map((o) => [
            number(o.id),
            dateText(o.created),
            h(o.source),
            h(o.mode),
            orderStatus(o),
            badge(o.payment),
            badge(o.delivery),
            badge(o.remit),
            cash(o.total),
            bar(
              (o.proof ? btn('Payment', 'proof', o.id) : '') +
                (o.pod ? btn('Delivery', 'proof', o.id + '|pod') : ''),
            ),
          ]),
        ),
      )
    case 'Audit':
      return tile(
        'Recent audit trail',
        table(
          ['Time', 'User', 'Role', 'Action', 'Target', 'Detail'],
          S.audit.map((x) => [dateText(x.time), h(x.name), h(x.role), h(x.action), h(x.target), h(x.detail)]),
        ),
        btn('Export', 'export', 'audit', 'soft', 'Download'),
      )
    case 'Backups':
      return tile(
        'Local database snapshots',
        '<p>Includes all branches and private proofs. Stored only on the backend.</p>' +
          table(
            ['Snapshot', 'Restore'],
            S.backups.map((x) => [h(x), btn('Restore', 'restore', x, 'outline-red', 'History')]),
          ),
        btn('Back up now', 'backup', '', 'primary', 'Database'),
      )
  }
}

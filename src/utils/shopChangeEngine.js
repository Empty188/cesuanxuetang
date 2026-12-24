/** 人民币流通面额（降序） */
export const ALL_DENOMINATIONS = [100, 50, 20, 10, 5, 1]

export const PAYMENT_OPTIONS = [20, 50, 100]

export const DEFAULT_SHOP_CONFIG = {
  denominations: [1, 5, 10, 20, 50, 100],
  maxBills: 5,
  changeMin: 10,
  changeMax: 80,
  totalCustomers: 5,
}

/** 顾客出场间隔（毫秒）— 三档均略慢于原版 */
export const CUSTOMER_SPEED_MS = {
  slow: 7200,
  medium: 5000,
  fast: 3200,
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

/** 贪心找零：每次选当前最大可用面额 */
export function greedyChange(amount, denominations) {
  const sorted = [...denominations].sort((a, b) => b - a)
  const bills = []
  let remaining = amount
  for (const d of sorted) {
    while (remaining >= d) {
      bills.push(d)
      remaining -= d
    }
  }
  return {
    bills,
    success: remaining === 0,
    count: bills.length,
    sum: amount - remaining,
  }
}

export function greedyWithinLimit(amount, denominations, maxBills) {
  const result = greedyChange(amount, denominations)
  return {
    ...result,
    withinLimit: result.success && result.count <= maxBills,
  }
}

export function formatBillSelection(bills) {
  if (!bills.length) return '（无）'
  return bills.join('+')
}

export function summarizeBills(bills) {
  const map = new Map()
  for (const b of bills) map.set(b, (map.get(b) ?? 0) + 1)
  return [...map.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([v, n]) => (n > 1 ? `${v}×${n}` : `${v}`))
    .join('、')
}

function paymentOptionsForChange(changeAmount, minItemPrice = 5) {
  return PAYMENT_OPTIONS.filter((p) => p >= changeAmount + minItemPrice)
}

/**
 * 在找零区间内，列出「贪心可解且不超过张数上限、且能构造合法实付」的金额。
 */
export function listValidChangeAmounts(config) {
  const { changeMin, changeMax, denominations, maxBills } = config
  if (!denominations?.length) return []

  const lo = Math.min(changeMin, changeMax)
  const hi = Math.max(changeMin, changeMax)
  const amounts = []

  for (let amount = lo; amount <= hi; amount++) {
    const { withinLimit } = greedyWithinLimit(amount, denominations, maxBills)
    if (withinLimit && paymentOptionsForChange(amount).length > 0) {
      amounts.push(amount)
    }
  }
  return amounts
}

/** 校验实验参数是否至少能生成一位合法顾客 */
export function validateShopConfig(config) {
  const denominations = config.denominations?.length ? [...config.denominations] : []
  if (!denominations.length) {
    return { ok: false, validAmounts: [], message: '请至少选择一种纸币面额。' }
  }
  if (config.changeMin > config.changeMax) {
    return { ok: false, validAmounts: [], message: '找零下限不能大于找零上限。' }
  }
  if (config.maxBills < 1) {
    return { ok: false, validAmounts: [], message: '最大纸币张数至少为 1 张。' }
  }

  const validAmounts = listValidChangeAmounts({ ...config, denominations })
  if (!validAmounts.length) {
    return {
      ok: false,
      validAmounts: [],
      message: `当前面额与张数限制下，${Math.min(config.changeMin, config.changeMax)}～${Math.max(config.changeMin, config.changeMax)} 元范围内没有满足贪心且不超过 ${config.maxBills} 张的找零金额，请调整参数后再开始。`,
    }
  }

  return { ok: true, validAmounts, message: '' }
}

/** 生成一位顾客：仅从已验证合法的找零金额中抽取 */
export function generateCustomer(config) {
  const validation = validateShopConfig(config)
  if (!validation.ok) return null

  const { validAmounts } = validation
  const shuffled = [...validAmounts].sort(() => Math.random() - 0.5)

  for (const changeAmount of shuffled) {
    const pays = paymentOptionsForChange(changeAmount)
    if (!pays.length) continue

    const payment = pays[randInt(0, pays.length - 1)]
    const itemPrice = payment - changeAmount
    if (itemPrice < 5) continue

    const greedy = greedyWithinLimit(changeAmount, config.denominations, config.maxBills)
    if (!greedy.withinLimit) continue

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      itemPrice,
      payment,
      changeAmount,
    }
  }

  const changeAmount = validAmounts[0]
  const payment = paymentOptionsForChange(changeAmount)[0]
  if (!payment) return null

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    itemPrice: payment - changeAmount,
    payment,
    changeAmount,
  }
}

export function validateSelection(selectedBills, targetChange, maxBills, enabledDenoms) {
  const sum = selectedBills.reduce((a, b) => a + b, 0)
  const count = selectedBills.length
  const invalidDenom = selectedBills.find((b) => !enabledDenoms.includes(b))
  const greedy = greedyChange(targetChange, enabledDenoms)

  let status = 'success'
  const messages = []

  if (invalidDenom != null) {
    status = 'fail'
    messages.push(`包含不可用面额 ${invalidDenom} 元`)
  }
  if (count > maxBills) {
    status = 'fail_count'
    messages.push(`纸币张数 ${count} 张，超出上限 ${maxBills} 张`)
  }
  if (sum !== targetChange) {
    if (status === 'success') status = 'fail_amount'
    messages.push(`找零金额 ${sum} 元，应为 ${targetChange} 元`)
  }

  const ok = status === 'success'
  const isOptimalCount = ok && greedy.success && count === greedy.count

  return {
    ok,
    status,
    messages,
    sum,
    count,
    targetChange,
    selection: [...selectedBills],
    selectionStr: formatBillSelection(selectedBills),
    greedySolution: greedy.bills,
    greedyStr: formatBillSelection(greedy.bills),
    greedyCount: greedy.count,
    isOptimalCount,
    knowledge:
      '贪心策略：从最大面额开始，每次尽可能多选当前面额，可得到纸币张数最少的最优解（在标准人民币面额体系下）。',
  }
}

export function canAddBill(selectedBills, maxBills) {
  return selectedBills.length < maxBills
}

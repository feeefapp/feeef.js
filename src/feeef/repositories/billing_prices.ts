/**
 * Server prices for store plans and paid integrations, with offers applied (promo codes and
 * automatic sales such as Black Friday). Apps show these numbers as they are.
 */

/** The offer behind a price. `code: null` = automatic sale. */
export interface OfferSummary {
  id: string
  code: string | null
  label: Record<string, string> | null
  /** Percent off, or null for a fixed amount (`amountOff`). */
  percent: number | null
  amountOff: number | null
  /** Discounted billing periods; null = every period. */
  periods: number | null
  endsAt: string | null
  stack: boolean
}

/** One plan term or paid integration, priced for the store's owner. */
export interface PriceQuote {
  /** `plan:pro`, `integration:inventory`. */
  target: string
  months: number
  /** List price of one period before any discount. */
  regular: number
  /** Each period's price without an offer (multi-month discount included). */
  standard: number
  /** What the first period costs now. */
  price: number
  /** (regular − price) / regular, one decimal. */
  discountPercent: number
  /** DZD off each of the first `periods` periods. */
  amountOff: number
  /** Discounted periods; null = every period. */
  periods: number | null
  offer: OfferSummary | null
}

/** `GET /stores/:id/billing/prices`. */
export interface BillingPrices {
  plans: PriceQuote[]
  integrations: PriceQuote[]
  /** Whether the promo code sent applies here; null when none was sent. */
  code: { valid: true } | { valid: false; code: string; message: string } | null
}

/** The offer running on a paid subscription (plan `metadata.discount`, integration `discount`). */
export interface SubscriptionDiscount {
  offerId: string | null
  /** DZD saved on each discounted period. */
  amountOff: number
  /** Discounted periods; null = every period. */
  periods: number | null
  /** What the next renewal costs. */
  nextRenewalPrice: number
}

/** An automatic sale from `/v1/configs` `sales`; show it only while it is running. */
export interface PublicSale {
  id: string
  label: Record<string, string> | null
  /** `plan:pro`, `plan:*`, `integration:inventory`, `integration:*`. */
  appliesTo: string[]
  /** `[[months, percent]]`; ignored when `amountOff` is set. */
  discount: Array<[number, number]>
  minMonths: number
  amountOff: number | null
  periods: number | null
  stack: boolean
  newCustomersOnly: boolean
  startsAt: string | null
  endsAt: string | null
}

/** The label for `locale`, then English, then any. */
export function offerLabelFor(
  label: Record<string, string> | null | undefined,
  locale: string
): string | null {
  if (!label) return null
  return label[locale] ?? label.en ?? Object.values(label)[0] ?? null
}

export function isSaleRunning(sale: Pick<PublicSale, 'startsAt' | 'endsAt'>, now = new Date()) {
  if (sale.startsAt && now < new Date(sale.startsAt)) return false
  if (sale.endsAt && now > new Date(sale.endsAt)) return false
  return true
}

/** The quote of plan `planId` (`pro`, `ultra`, `free`) for `months`. */
export function planQuote(prices: BillingPrices, planId: string, months: number) {
  const id = planId === 'premium' || planId === 'vip' ? 'pro' : planId
  return prices.plans.find(
    (q) => q.target === `plan:${id}` && (id === 'free' || q.months === months)
  )
}

export function integrationQuote(prices: BillingPrices, integrationId: string) {
  return prices.integrations.find((q) => q.target === `integration:${integrationId}`)
}

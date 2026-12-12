import { type AxiosInstance } from 'axios'

/**
 * An offer (list item from GET /promos): a promo code, or an automatic sale when `code` is null.
 */
export interface PromoEntity {
  id: string
  code: string | null
  discount: Array<[number, number]>
  strict: boolean
  min_months: number | null
  count: number
  max: number | null
  starts_at: string | null
  ends_at: string | null
  referral_id: string | null
  /** Influencer commission keyframes [[months, percent], ...] of post-discount amount. `null` = platform default. */
  commission: Array<[number, number]> | null
  /** Display name per locale `{ ar, fr, en }` (required for automatic sales). */
  label: Record<string, string> | null
  /** `plan:pro`, `plan:*`, `integration:inventory`, `integration:*`. */
  applies_to: string[]
  /** Fixed DZD off each discounted period; null = percent keyframes (`discount`). */
  amount_off: number | null
  /** Discounted billing periods; null = every period. */
  periods: number | null
  /** On top of the multi-month discount (true) or the better of the two. */
  stack: boolean
  /** Uses per user; null = unlimited. */
  max_per_user: number | null
  new_customers_only: boolean
  active: boolean
  created_at: string
  updated_at: string
}

/**
 * Result of POST /promos/validate.
 */
export interface PromoValidationResult {
  valid: boolean
  reason?: 'invalid' | 'expired' | 'not_yet_valid' | 'max_uses'
  code?: string
  discount?: Array<[number, number]>
  strict?: boolean
  minMonths?: number
  appliesTo?: string[]
  amountOff?: number | null
  periods?: number | null
}

/**
 * List response for promos (backend returns { data, total, page, limit }).
 */
export interface PromoListResponse {
  data: PromoEntity[]
  total?: number
  page?: number
  limit?: number
}

/**
 * Input for creating a promo.
 */
export interface PromoCreateInput {
  /** null / omitted = automatic sale (needs `label`). */
  code?: string | null
  discount: Array<[number, number]>
  strict: boolean
  min_months?: number | null
  max?: number | null
  starts_at?: string | null
  ends_at?: string | null
  referral_id?: string | null
  commission?: Array<[number, number]> | null
  label?: Record<string, string> | null
  applies_to?: string[]
  amount_off?: number | null
  periods?: number | null
  stack?: boolean
  max_per_user?: number | null
  new_customers_only?: boolean
  active?: boolean
}

/**
 * Repository for promo codes: list, validate, create.
 */
export class PromoRepository {
  constructor(private client: AxiosInstance) {}

  /**
   * Lists promos with optional pagination and validNow filter.
   */
  async list(params?: {
    page?: number
    limit?: number
    validNow?: boolean
    filterator?: string
  }): Promise<PromoListResponse> {
    const query: Record<string, unknown> = {}

    if (params?.page != null) query.page = params.page

    if (params?.limit != null) query.limit = params.limit
    if (params?.validNow === true) query.validNow = '1'
    if (params?.filterator) query.filterator = params.filterator
    const res = await this.client.get('/promos', { params: query })
    return res.data as PromoListResponse
  }

  /**
   * Fetches a single promo by id.
   */
  async find(params: { id: string }): Promise<PromoEntity> {
    const res = await this.client.get(`/promos/${params.id}`)
    return res.data as PromoEntity
  }

  /**
   * Validates a promo code. Returns validation result with discount info or reason.
   */
  async validate(params: { code: string; storeId?: string }): Promise<PromoValidationResult> {
    const res = await this.client.post('/promos/validate', {
      code: params.code,
      storeId: params.storeId,
    })
    return res.data as PromoValidationResult
  }

  /**
   * Creates a promo (admin). Returns the created promo.
   */
  async create(data: PromoCreateInput): Promise<PromoEntity> {
    const res = await this.client.post('/promos', data)
    return res.data as PromoEntity
  }
}

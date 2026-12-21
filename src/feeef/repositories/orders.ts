import { type AxiosInstance } from 'axios'
import { ModelRepository, type ListResponse } from './repository.js'
import {
  type OrderEntity,
  type OrderTrackEntity,
  type OrderStatus,
  type DeliveryStatus,
  type PaymentStatus,
  type ShippingType,
  type OrderCreateInput,
  type OrderUpdateInput,
  type OrderPricing,
  type CalculateOrderPricingOptions,
  type ShippingQuote,
  type ShippingQuoteOptions,
} from '../../core/entities/order.js'

/**
 * Represents the options for tracking an order.
 */
export interface OrderModelTrackOptions {
  id: string
  params?: Record<string, any>
}

/**
 * Body for `POST .../orders/send` (matches backend `SendOrderSchema`).
 *
 * **Do not** use `stateCode`, `cityCode`, or `address` — the API ignores them.
 * Use `shippingState`, `shippingCity`, `shippingAddress` respectively.
 */
export interface OrderPaymentMethod {
  id: 'cod' | 'cloud' | (string & {})
  name: string
  description?: string
  type: 'cod' | 'online'
  /** Provider slugs of the store's enabled Cloud connections (for logos). */
  providers?: string[]
}

export interface OrderCheckout {
  method: 'cloud'
  checkoutUrl: string
  depositId: string
  sessionId: string
}

export interface OrderPaymentStatus {
  payment: {
    provider: 'feeef_cloud'
    depositId: string
    amount: number
    currency: string
    isPaid: boolean
    /** Cloud deposit state while unpaid (`awaiting_review`, `needs_information`, `rejected`…). */
    state?: string
    /** Digital access page, only for the caller holding the deposit id. */
    accessUrl?: string | null
  } | null
  order: { id: string; paymentStatus: string }
}

export interface DigitalAccessView {
  order: { id: string; customerName: string | null }
  store: { id: string; name: string }
  revoked: boolean
  /** Keys ran out at delivery: the store sends them later. */
  pendingKeys: boolean
  items: Array<{
    productId: string
    name: string
    quantity: number
    keys: string[]
    files: Array<{ id: string; name: string; size: number; url: string; downloadsLeft: number }>
    links: Array<{ label: string; url: string }>
    /** Merchant Markdown with placeholders filled. */
    instructions: string
  }>
}

export interface OrderDigitalDelivery {
  accessUrl: string | null
  revoked: boolean
  deliveredAt: string | null
  items: Array<{
    productId: string
    name: string
    keys: number
    files: Array<{ id: string; name: string; downloadsLeft: number }>
  }>
}

export interface SendOrderSchema {
  id?: string
  customerName?: string
  customerNote?: string
  customerPhone: string
  customerEmail?: string
  source?: string
  /** Street / address line (not `address`). */
  shippingAddress?: string
  /** English-normalized city name (not `cityCode`). */
  shippingCity?: string
  /** State wilaya code string, e.g. `"05"` (not `stateCode`). */
  shippingState?: string
  shippingCountry?: string
  /** Second address line, max 255 chars. */
  shippingAddress2?: string | null
  /** Postal / ZIP code, max 32 chars. */
  shippingZip?: string | null
  shippingType: ShippingType
  shippingNote?: string
  paymentMethodId?: string
  items: GuestOrderItemSchema[]
  coupon?: string
  status: 'pending' | 'draft'
  storeId: string
  customFields?: Record<string, any>
  metadata?: any
  references?: string[]
}

/**
 * Schema for guest order items
 */
export interface GuestOrderItemSchema {
  productId: string
  offerCode?: string
  variantPath?: string
  quantity: number
  addons?: Record<string, number>
}

/**
 * Schema for assigning a single order to a member
 */
export interface AssignOrderSchema {
  orderId: string
  memberId: string
  storeId: string
}

/**
 * Schema for assigning multiple orders to a member
 */
export interface AssignManyOrdersSchema {
  orderIds: string[]
  memberId: string
  storeId: string
}

/**
 * Delivery service filter enum
 */
export enum DeliveryServiceFilter {
  none = 'none',
  yalidine = 'yalidine',
  ecotrack = 'ecotrack',
  procolis = 'procolis',
  noest = 'noest',
  zimou = 'zimou',
  maystro = 'maystro',
  ecomanager = 'ecomanager',
}

/** Reserved token for “any non-empty” variant/offer presence filters. */
export const ORDER_FILTER_ANY = '$$any' as const

/**
 * Options for listing orders
 */
export interface OrderListOptions {
  page?: number
  offset?: number
  limit?: number
  /** Single store (legacy). Ignored when storeIds is non-empty. */
  storeId?: string
  /** Multiple stores for unified order list. Takes precedence over storeId when non-empty. */
  storeIds?: string[]
  status?: OrderStatus | OrderStatus[]
  deliveryStatus?: DeliveryStatus
  paymentStatus?: PaymentStatus
  customStatus?: string | string[]
  source?: string | string[]
  tags?: string[]
  createdBefore?: Date | string
  createdAfter?: Date | string
  q?: string
  confirmer?: string
  products?: string[]
  shippingState?: string
  shippingCity?: string
  deliveryService?: DeliveryServiceFilter | string
  /** Presence (`ORDER_FILTER_ANY`) or a specific variant path. */
  variant?: string
  /** Presence (`ORDER_FILTER_ANY`) or a specific offer code. */
  offer?: string
  /** Filter orders whose `references` jsonb contains this token (repeat param or comma-separated). */
  references?: string | string[]
  params?: Record<string, any>
}

/**
 * Represents a repository for managing orders.
 */
export class OrderRepository extends ModelRepository<
  OrderEntity,
  OrderCreateInput,
  OrderUpdateInput
> {
  /**
   * Constructs a new OrderRepository instance.
   * @param client - The AxiosInstance used for making HTTP requests.
   */
  constructor(client: AxiosInstance) {
    super('orders', client)
  }

  /**
   * Lists orders with optional filtering.
   * @param options - The options for listing orders.
   * @returns A Promise that resolves to a list of Order entities.
   */
  async list(options?: OrderListOptions): Promise<ListResponse<OrderEntity>> {
    const params: Record<string, any> = { ...options?.params }

    if (options) {
      if (options.page) params.page = options.page
      if (options.offset) params.offset = options.offset
      if (options.limit) params.limit = options.limit

      const useMultiStore = options.storeIds != null && options.storeIds.length > 0
      if (useMultiStore) {
        params.store_ids = options.storeIds
      } else if (options.storeId) {
        params.store_id = options.storeId
      }
      if (options.status) {
        params.status = Array.isArray(options.status) ? options.status : [options.status]
      }
      if (options.deliveryStatus) params.deliveryStatus = options.deliveryStatus
      if (options.paymentStatus) params.paymentStatus = options.paymentStatus
      if (options.customStatus) params.customStatus = options.customStatus
      if (options.source) params.source = options.source
      if (options.tags) params.tags = options.tags
      if (options.createdBefore) {
        params.created_before =
          options.createdBefore instanceof Date
            ? options.createdBefore.toISOString()
            : options.createdBefore
      }
      if (options.createdAfter) {
        params.created_after =
          options.createdAfter instanceof Date
            ? options.createdAfter.toISOString()
            : options.createdAfter
      }
      if (options.q) params.q = options.q
      if (options.confirmer) params.confirmer = options.confirmer
      if (options.products) params.products = options.products
      if (options.shippingState) params.shippingState = options.shippingState
      if (options.shippingCity) params.shippingCity = options.shippingCity
      if (options.deliveryService) params.deliveryService = options.deliveryService
      if (options.variant) params.variant = options.variant
      if (options.offer) params.offer = options.offer
      if (options.references !== undefined) params.references = options.references
    }

    return super.list({ params })
  }

  /**
   * Sends an order from an anonymous user.
   * @param data - The data representing the order to be sent.
   * @returns A Promise that resolves to the sent OrderEntity.
   */
  async send(data: SendOrderSchema): Promise<OrderEntity> {
    const res = await this.client.post(`/${this.resource}/send`, data)
    return res.data
  }

  // ── Shopper payment (public: guests pay their own order) ──

  /** Methods the order can be paid with. Digital-only orders never offer cash on delivery. */
  async paymentMethods(orderId: string): Promise<OrderPaymentMethod[]> {
    const res = await this.client.get(`/${this.resource}/${orderId}/payment/methods`)
    return res.data.methods
  }

  /**
   * Starts the hosted Feeef Cloud checkout: send the shopper to `checkoutUrl`.
   * `returnUrl` must be a page on the store's own origin (anything else falls back to feeef's page).
   */
  async checkout(
    orderId: string,
    options: { methodId?: string; returnUrl?: string } = {}
  ): Promise<OrderCheckout> {
    const res = await this.client.post(`/${this.resource}/${orderId}/payment/checkout`, options)
    return res.data
  }

  /**
   * Payment state; re-checks Cloud when the order is not paid yet (use on the return page).
   * Pass the checkout's `depositId` to get the digital access link once paid.
   */
  async paymentStatus(
    orderId: string,
    options: { deposit?: string } = {}
  ): Promise<OrderPaymentStatus> {
    const res = await this.client.get(`/${this.resource}/${orderId}/payment/status`, {
      params: options.deposit ? { deposit: options.deposit } : undefined,
    })
    return res.data
  }

  // ── Digital delivery ──

  /** Buyer access page data, by the secret token of the access link (public). */
  async digitalAccess(token: string): Promise<DigitalAccessView> {
    const res = await this.client.get(`/digital/access/${encodeURIComponent(token)}`)
    return res.data
  }

  /** Merchant: the buyer's access link of a delivered digital order (null before delivery). */
  async digitalDelivery(storeId: string, orderId: string): Promise<OrderDigitalDelivery> {
    const res = await this.client.get(`/stores/${storeId}/orders/${orderId}/digital`)
    return res.data
  }

  /** Merchant: send the purchase email again (keys, links, instructions, access link). */
  async resendDigitalEmail(storeId: string, orderId: string): Promise<void> {
    await this.client.post(`/stores/${storeId}/orders/${orderId}/digital/resend`)
  }

  /** Merchant: revoke the buyer's access page (keys, links and files stop showing). */
  async revokeDigitalAccess(storeId: string, orderId: string): Promise<void> {
    await this.client.post(`/stores/${storeId}/orders/${orderId}/digital/revoke`)
  }

  /**
   * Tracks the order by the order ID.
   * Returns the order status and history.
   * @param options - The options for tracking the order.
   * @returns A promise that resolves to the order track entity.
   */
  async track(options: OrderModelTrackOptions): Promise<OrderTrackEntity> {
    const { id, params } = options
    const res = await this.client.get(`/${this.resource}/${id}/track`, {
      params,
    })
    return res.data
  }

  /**
   * Calculates order pricing based on items, shipping details, etc.
   * @param options - The calculation options.
   * @returns A Promise that resolves to the calculated pricing.
   */
  async calculate(options: CalculateOrderPricingOptions): Promise<OrderPricing> {
    const res = await this.client.post(`/${this.resource}/calculate`, {
      storeId: options.storeId,
      items: options.items.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
        variantPath: item.variantPath,
        offerCode: item.offerCode,
        addons: item.addons,
        price: item.price,
        discount: item.discount,
      })),
      shippingState: options.shippingState,
      shippingCity: options.shippingCity || undefined,
      shippingCountry: options.shippingCountry,
      shippingType: options.shippingType,
      shippingAddress: options.shippingAddress,
    })

    return {
      subtotal: res.data.pricing.subtotal,
      shippingPrice: res.data.pricing.shippingPrice,
      calculatedTotal: res.data.pricing.calculatedTotal,
    }
  }

  /**
   * Quotes the shipping fee the backend will charge for `items` delivered to
   * `shippingState` / `shippingCity` (Cloud Parcel fees: product fee ref, then
   * store fee ref, then the cheapest connected account). Public; no auth.
   *
   * Uses `POST /orders/calculate`. A missing or non-finite price is `null`.
   */
  async quoteShipping(options: ShippingQuoteOptions): Promise<ShippingQuote> {
    if (!options.storeId || !options.shippingState || !options.items?.length) {
      return { shippingPrice: null }
    }
    const pricing = await this.calculate({
      storeId: options.storeId,
      items: options.items,
      shippingState: options.shippingState,
      shippingCity: options.shippingCity,
      shippingCountry: options.shippingCountry,
      shippingType: options.shippingType,
    })
    const price = pricing.shippingPrice
    return {
      shippingPrice:
        price !== null &&
        price !== undefined &&
        Number.isFinite(Number(price)) &&
        Number(price) >= 0
          ? Number(price)
          : null,
    }
  }

  /**
   * Assigns a single order to a member (as confirmer).
   * @param data - The data containing orderId, memberId, and storeId.
   * @returns A Promise that resolves to the updated OrderEntity.
   */
  async assign(data: AssignOrderSchema): Promise<OrderEntity> {
    const res = await this.client.post(`/${this.resource}/assign`, data)
    return res.data
  }

  /**
   * Assigns multiple orders to a member (as confirmer).
   * @param data - The data containing orderIds, memberId, and storeId.
   * @returns A Promise that resolves to a success message.
   */
  async assignMany(data: AssignManyOrdersSchema): Promise<{ message: string }> {
    const res = await this.client.post(`/${this.resource}/assignMany`, data)
    return res.data
  }

  /**
   * Returns items from an order to inventory.
   * @param data - The return data including orderId, reason, and deltas.
   */
  async returnOrder(data: {
    orderId: string
    reason: string
    correlationRef?: string
    deltas: {
      objectId: string
      quantityDelta: number
      storageClass?: string
    }[]
  }): Promise<{ message: string }> {
    const res = await this.client.post(`/${this.resource}/return`, data)
    return res.data
  }
}

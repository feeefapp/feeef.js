/**
 * Dual-write fulfillment column until 2027-01-15.
 * Primary writes go through Orders v1 `statusId` / `room` / `kind`.
 * Do not expose these values in merchant status pickers.
 */
export enum OrderStatus {
  draft = 'draft',
  pending = 'pending',
  review = 'review',
  accepted = 'accepted',
  /** Confirmed, but still needs merchant action before processing/completed. */
  followup = 'followup',
  processing = 'processing',
  completed = 'completed',
  cancelled = 'cancelled',
}

// PaymentStatus
export enum PaymentStatus {
  unpaid = 'unpaid',
  paid = 'paid',
  received = 'received',
}
export enum DeliveryStatus {
  pending = 'pending',
  delivering = 'delivering',
  delivered = 'delivered',
  returned = 'returned',
}

export enum ShippingType {
  /** Deliver to the customer's address (maps to shipping price `home`). */
  home = 'home',
  /**
   * Stopdesk / carrier relay office in the region (not merchant store).
   * Maps to shipping price key `desk`.
   */
  pickup = 'pickup',
  /** Customer collects at the merchant's store branch. Maps to shipping price key `pickup`. */
  store = 'store',
}

/**
 * How an order address was matched to Cloud geography:
 * - `list`: state / city picked from Cloud lists.
 * - `resolve`: typed text matched by Cloud.
 * - `none`: not matched.
 */
export type OrderGeoMatchMethod = 'list' | 'resolve' | 'none'

/**
 * Server-set geo match of an order address (`OrderEntity.shippingGeo`).
 * When `matched` is false the order keeps the typed text.
 */
export interface OrderGeoMatch {
  matched: boolean
  method: OrderGeoMatchMethod
  stateCode: string | null
  cityName: string | null
  confidence: number | null
}

export interface OrderEntity {
  id: string
  customerName?: string | null
  customerPhone: string
  customerEmail?: string | null
  customerNote?: string | null
  customerIp?: string | null
  shippingAddress?: string | null
  /** Second address line (apartment, building…), max 255 chars. */
  shippingAddress2?: string | null
  shippingCity?: string | null
  shippingState?: string | null
  shippingCountry?: string | null
  /** Postal / ZIP code, max 32 chars. */
  shippingZip?: string | null
  /** How the address was matched to Cloud geography. Set by the server; read-only. */
  shippingGeo?: OrderGeoMatch | null
  shippingType: ShippingType
  trackingCode: string | null
  paymentMethodId?: string | null
  items: OrderItem[]
  subtotal: number
  shippingPrice: number
  total: number
  discount: number
  // @Deprecated
  coupon?: string | null
  couponId?: string | null
  couponCode?: string | null
  couponDiscount?: string | null
  storeId: string
  source: string | null
  confirmerId: string | null
  customFields?: Record<string, any> | null
  metadata: OrderMetadata
  claims?: Record<string, any> | null // System-only, secure data storage (read-only for users)
  status: OrderStatus
  paymentStatus: PaymentStatus
  deliveryStatus: DeliveryStatus
  customStatus?: string | null
  tags: string[] | null
  /**
   * Opencod Orders v1 — primary fulfillment fields (identical API names).
   * Legacy enum `status` / `deliveryStatus` / `customStatus` remain during
   * dual-write and are also mirrored under `deprecated` on list/show.
   */
  statusId?: string | null
  room?: string | null
  kind?: string | null
  closeAs?: string | null
  cash?: string | null
  stock?: string | null
  /** Dual-write envelope until 2027-01-15 hard cut. */
  deprecated?: {
    status?: string
    deliveryStatus?: string | null
    customStatus?: string | null
  } | null
  /**
   * Attribution tokens: `product:…`, `page:…`.
   * JSON / API field name is always **`references`** (never `orderReferences`).
   */
  references?: string[]
  /**
   * Optional schedule date. When set, list sort and day/range filters use
   * `effectiveAt` (= COALESCE(scheduledAt, createdAt)) so the order appears
   * as if created on this date. Null clears the schedule.
   */
  scheduledAt?: string | null
  /** Server-computed COALESCE(scheduledAt, createdAt). Read-only. */
  effectiveAt?: string
  createdAt: any
  updatedAt: any
}

/** Lite orders report (8 UTC days + total), API key `lor`. */
export interface LiteOrdersReport {
  lastSync: string
  lastItemDate: string
  totalOrders: number
  data: [number, number, number][]
}
export interface OrderItem {
  productId: string
  productName: string
  productPhotoUrl?: string | null
  variantPath?: string
  sku?: string | null
  discount?: number | null
  quantity: number
  price: number
  offerCode?: string | null
  offerName?: string | null
  addons?: Record<string, number>
}

// order track entity
export interface OrderTrackEntity {
  id: string
  customerName?: string | null
  items: OrderItem[]
  total: number
  createdAt: any
  storeId: string
  status: OrderStatus
  history: OrderTrackHistory[]
}

// order track history
export interface OrderTrackHistory {
  status: OrderStatus
  deliveryStatus: string
  paymentStatus: string
  createdAt: string
}

// order metadata history
interface OrderMetadataHistory {
  status: OrderStatus
  deliveryStatus: string
  paymentStatus: string
  createdAt: string
  message: string
  code: string
  userId: string
}

// order metadata
interface OrderMetadata {
  note?: string
  history?: OrderMetadataHistory[]
  metaPixel?: any
  customOrderTagHistories?: any[]
  [key: string]: any
}

// utils
// order entity to order track entity
export const convertOrderEntityToOrderTrackEntity = (
  order: Pick<
    OrderEntity,
    'id' | 'customerName' | 'items' | 'total' | 'createdAt' | 'storeId' | 'status' | 'metadata'
  >
): OrderTrackEntity => {
  return {
    id: order.id,
    customerName: order.customerName,
    items: order.items,
    total: order.total,
    createdAt: order.createdAt,
    storeId: order.storeId,
    status: order.status,
    history:
      order.metadata.history?.map((history) => ({
        status: history.status,
        deliveryStatus: history.deliveryStatus,
        paymentStatus: history.paymentStatus,
        createdAt: history.createdAt,
      })) || [],
  }
}

/**
 * Input for creating a new order (admin/merchant)
 */
export interface OrderCreateInput {
  id?: string
  customerName?: string
  customerPhone: string
  customerEmail?: string
  customerNote?: string
  shippingAddress?: string
  /** Second address line, max 255 chars. */
  shippingAddress2?: string | null
  shippingCity?: string
  shippingState?: string
  shippingCountry?: string
  /** Postal / ZIP code, max 32 chars. */
  shippingZip?: string | null
  shippingType: ShippingType
  paymentMethodId?: string
  items: OrderItemInput[]
  coupon?: string
  couponId?: string
  source?: string
  status?: OrderStatus
  paymentStatus?: PaymentStatus
  deliveryStatus?: DeliveryStatus
  customStatus?: string
  customFields?: Record<string, any>
  metadata?: Record<string, any>
  storeId: string
  tags?: string[]
  references?: string[]
  /** Optional schedule date (ISO). Null clears. */
  scheduledAt?: string | null
}

/**
 * Input for order items when creating/updating an order
 */
export interface OrderItemInput {
  productId: string
  quantity: number
  variantPath?: string
  offerCode?: string
  addons?: Record<string, number>
  price?: number
  discount?: number
}

/**
 * Input data for updating an existing order
 */
export interface OrderUpdateInput {
  customerName?: string
  customerPhone?: string
  customerEmail?: string
  customerNote?: string
  shippingAddress?: string
  /** Second address line, max 255 chars. */
  shippingAddress2?: string | null
  shippingCity?: string
  shippingState?: string
  shippingCountry?: string
  /** Postal / ZIP code, max 32 chars. */
  shippingZip?: string | null
  shippingType?: ShippingType
  trackingCode?: string
  paymentMethodId?: string
  items?: OrderItemInput[]
  subtotal?: number
  shippingPrice?: number
  total?: number
  discount?: number
  coupon?: string
  couponId?: string
  source?: string
  confirmerId?: string
  status?: OrderStatus
  paymentStatus?: PaymentStatus
  deliveryStatus?: DeliveryStatus
  customStatus?: string
  customFields?: Record<string, any>
  metadata?: Record<string, any>
  tags?: string[]
  references?: string[]
  /** Optional schedule date (ISO). Null clears. */
  scheduledAt?: string | null
  /** Opencod v1 (prefer apply/confirm/reject doors over enum PATCH). */
  statusId?: string
  room?: string
  kind?: string
  closeAs?: string
}
export interface OrderPricing {
  subtotal: number
  shippingPrice: number | null
  calculatedTotal: number
}

/**
 * Options for calculating order pricing
 */
export interface CalculateOrderPricingOptions {
  storeId: string
  items: OrderItemInput[]
  shippingState?: string
  /** Commune / city name; lets Cloud fees match a commune row before the wilaya row. */
  shippingCity?: string
  shippingCountry?: string
  shippingType?: ShippingType
  shippingAddress?: string
}

/**
 * Options for {@link OrderRepository.quoteShipping}: the shipping part of
 * `POST /orders/calculate` (the fee the backend will charge for these items).
 */
export interface ShippingQuoteOptions {
  storeId: string
  /** Items that share one shipping fee ref (product/store `shippingFeeId`). */
  items: OrderItemInput[]
  /** Wilaya / state code, e.g. "16". */
  shippingState: string
  /** Commune name; optional (falls back to the wilaya fee). */
  shippingCity?: string
  /** ISO country, defaults to the store country on the backend. */
  shippingCountry?: string
  shippingType?: ShippingType
}

/** Result of {@link OrderRepository.quoteShipping}. */
export interface ShippingQuote {
  /**
   * The fee, or null when the backend has no price for this destination
   * (no Cloud coverage, parcels disabled). 0 means free shipping.
   */
  shippingPrice: number | null
}

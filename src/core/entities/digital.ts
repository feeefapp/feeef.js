/**
 * Digital products: what a buyer gets (`ProductEntity.digital`, members only).
 * Backend: app/services/digital/types.ts
 */

export interface DigitalFile {
  id: string
  name: string
  size: number
  mime: string
}

export interface DigitalLink {
  id: string
  label: string
  url: string
}

export interface DigitalDelivery {
  /** Private files; added and removed only through the files methods. */
  files: DigitalFile[]
  links: DigitalLink[]
  /** Sells one code from the key pool per unit; stock = available codes. */
  keys: boolean
  /** Markdown with `{{placeholders}}` ([DIGITAL_PLACEHOLDERS]). */
  instructions: string
}

/** Create/update payload: files are server-owned. */
export type DigitalDeliveryInput = Partial<Omit<DigitalDelivery, 'files'>>

/** What shoppers see of a digital product. */
export interface DigitalSummary {
  files: number
  links: number
  keys: boolean
}

export const DIGITAL_PLACEHOLDERS = [
  'customer_name',
  'order_number',
  'product',
  'key',
  'download_link',
  'private_link',
  'access_link',
] as const

export type DigitalPlaceholder = (typeof DIGITAL_PLACEHOLDERS)[number]

export type ProductKeyState = 'available' | 'reserved' | 'delivered' | 'revoked'

/** A pool code as members see it: never the code itself. */
export interface ProductKey {
  id: string
  productId: string
  state: ProductKeyState
  last4: string
  masked: string
  orderId: string | null
  reservedAt: string | null
  deliveredAt: string | null
  createdAt: string
}

export interface ProductKeysPage {
  meta: { total: number; perPage: number; currentPage: number; lastPage: number }
  data: ProductKey[]
  counts: Record<ProductKeyState, number>
}

export interface DigitalFileUpload {
  id: string
  uploadUrl: string
  method: 'PUT'
  headers: Record<string, string>
}

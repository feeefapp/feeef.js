import { type AxiosInstance } from 'axios'
import { ModelRepository, type ListResponse } from './repository.js'
import {
  type ProductEntity,
  type ProductCreateInput,
  type ProductUpdateInput,
  type ProductReport,
  type ProductStatus,
} from '../../core/entities/product.js'
import type { LiteOrdersReport } from '../../core/entities/order.js'
import type {
  DigitalDelivery,
  DigitalFile,
  DigitalFileUpload,
  ProductKeyState,
  ProductKeysPage,
} from '../../core/entities/digital.js'

/**
 * Options for listing products
 */
export interface ProductListOptions {
  page?: number
  offset?: number
  limit?: number
  storeId?: string
  categoryId?: string
  status?: ProductStatus | ProductStatus[]
  q?: string
  minPrice?: number
  maxPrice?: number
  inStock?: boolean
  sortBy?: 'price' | 'createdAt' | 'sold' | 'views'
  sortOrder?: 'asc' | 'desc'
  params?: Record<string, any>
}

/**
 * Represents a repository for managing products.
 */
export class ProductRepository extends ModelRepository<
  ProductEntity,
  ProductCreateInput,
  ProductUpdateInput
> {
  /**
   * Creates a new instance of the ProductRepository class.
   * @param client - The AxiosInstance used for making HTTP requests.
   */
  constructor(client: AxiosInstance) {
    super('products', client)
  }

  /**
   * Lists products with optional filtering.
   * @param options - The options for listing products.
   * @returns A Promise that resolves to a list of Product entities.
   */
  async list(options?: ProductListOptions): Promise<ListResponse<ProductEntity>> {
    const {
      storeId,
      categoryId,
      status,
      q,
      minPrice,
      maxPrice,
      inStock,
      sortBy,
      sortOrder,
      ...listOptions
    } = options || {}

    const params: Record<string, any> = {
      ...listOptions.params,
    }

    if (storeId) params.store_id = storeId
    if (categoryId) params.category_id = categoryId
    if (status) params.status = Array.isArray(status) ? status : [status]
    if (q) params.q = q
    if (minPrice !== undefined) params.min_price = minPrice
    if (maxPrice !== undefined) params.max_price = maxPrice
    if (inStock !== undefined) params.in_stock = inStock
    if (sortBy) params.sort_by = sortBy
    if (sortOrder) params.sort_order = sortOrder

    return super.list({
      ...listOptions,
      params,
    })
  }

  /**
   * Retrieves random products from the repository.
   * @param limit - The number of random products to retrieve. Default is 12.
   * @returns A promise that resolves to an array of random ProductEntity objects.
   */
  async random(limit = 12): Promise<ProductEntity[]> {
    const response = await this.client.get<ProductEntity[]>(`/products/random`, {
      params: { limit },
    })
    return response.data
  }

  /**
   * Gets the sells chart for a product (last 7 days).
   * @param productId - The product ID.
   * @param storeId - The store ID.
   * @returns A Promise that resolves to a map of date to number of sells.
   */
  async sells(productId: string, storeId: string): Promise<Map<Date, number>> {
    const res = await this.client.get(`/stores/${storeId}/${this.resource}/${productId}/sells`)
    const sellsData = new Map<Date, number>()

    if (res.data) {
      for (const [key, value] of Object.entries(res.data)) {
        sellsData.set(new Date(key), Number(value) || 0)
      }
    }

    return sellsData
  }

  /**
   * Gets the analytics/report for a product.
   * @param productId - The product ID.
   * @param storeId - The store ID.
   * @returns A Promise that resolves to the product report.
   */
  async report(productId: string, storeId: string): Promise<ProductReport> {
    const res = await this.client.get(`/stores/${storeId}/${this.resource}/${productId}/report`)
    return res.data
  }

  /**
   * Lite orders report for a product in a store.
   */
  async liteOrdersReport(storeId: string, productId: string): Promise<{ lor: LiteOrdersReport }> {
    const res = await this.client.get(
      `/stores/${storeId}/${this.resource}/${productId}/analytics/lor`
    )
    return res.data
  }

  // ── Digital products: private files + license key pool ──

  private digitalPath(storeId: string, productId: string) {
    return `/stores/${storeId}/${this.resource}/${productId}`
  }

  /** Step 1 of a file upload: a signed PUT URL (15 min). */
  async createDigitalFileUpload(
    storeId: string,
    productId: string,
    file: Omit<DigitalFile, 'id'>
  ): Promise<DigitalFileUpload> {
    const res = await this.client.post(
      `${this.digitalPath(storeId, productId)}/digital/files`,
      file
    )
    return res.data
  }

  /** Step 2: after the PUT, lists the file on the product. */
  async confirmDigitalFile(
    storeId: string,
    productId: string,
    file: DigitalFile
  ): Promise<DigitalDelivery> {
    const { id, ...body } = file
    const res = await this.client.post(
      `${this.digitalPath(storeId, productId)}/digital/files/${id}/confirm`,
      body
    )
    return res.data.digital
  }

  /** Uploads a browser `File`/`Blob` straight to private storage, then confirms it. */
  async uploadDigitalFile(
    storeId: string,
    productId: string,
    file: Blob & { name: string }
  ): Promise<DigitalDelivery> {
    const meta = { name: file.name, size: file.size, mime: file.type || 'application/octet-stream' }
    const upload = await this.createDigitalFileUpload(storeId, productId, meta)
    const put = await fetch(upload.uploadUrl, {
      method: upload.method,
      headers: upload.headers,
      body: file,
    })
    if (!put.ok) throw new Error(`Digital file upload failed (${put.status})`)
    return this.confirmDigitalFile(storeId, productId, { id: upload.id, ...meta })
  }

  /** Short-lived (10 min) download URL of a product file. */
  async digitalFileDownloadUrl(
    storeId: string,
    productId: string,
    fileId: string
  ): Promise<string> {
    const res = await this.client.get(
      `${this.digitalPath(storeId, productId)}/digital/files/${fileId}/download`
    )
    return res.data.url
  }

  async deleteDigitalFile(
    storeId: string,
    productId: string,
    fileId: string
  ): Promise<DigitalDelivery> {
    const res = await this.client.delete(
      `${this.digitalPath(storeId, productId)}/digital/files/${fileId}`
    )
    return res.data.digital
  }

  /** Masked pool codes + counts per state. */
  async listKeys(
    storeId: string,
    productId: string,
    params?: { state?: ProductKeyState; page?: number; limit?: number }
  ): Promise<ProductKeysPage> {
    const res = await this.client.get(`${this.digitalPath(storeId, productId)}/keys`, { params })
    return res.data
  }

  /** Adds codes (one per item; blanks and duplicates are skipped). */
  async importKeys(
    storeId: string,
    productId: string,
    codes: string[]
  ): Promise<{ added: number; skipped: number }> {
    const res = await this.client.post(`${this.digitalPath(storeId, productId)}/keys`, { codes })
    return res.data
  }

  /** Deletes an unused code. */
  async deleteKey(storeId: string, productId: string, keyId: string): Promise<void> {
    await this.client.delete(`${this.digitalPath(storeId, productId)}/keys/${keyId}`)
  }
}

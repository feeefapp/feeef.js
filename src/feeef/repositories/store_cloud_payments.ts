import { type AxiosInstance } from 'axios'

/** Provider a merchant can connect for store checkout. */
export type StoreCloudProvider = 'chargily' | 'slickpay' | 'satim' | 'stripe' | 'paypal'

/** `GET stores/:storeId/cloud-payments` */
export interface StoreCloudPayments {
  /** Feeef Cloud OAuth is configured on this backend (connect is possible). */
  configured: boolean
  createProjectUrl: string
  connected: boolean
  /** `active` · `revoked` · `error`; `null` when not connected. */
  status: 'active' | 'revoked' | 'error' | null
  lastError?: string | null
  project: { id: number; name: string | null; consoleUrl: string } | null
  /** `pcn_` ids the storefront offers, in order. */
  enabledConnectionIds?: string[]
  connectedAt?: string | null
}

/** A provider connection on the merchant's Cloud project (no credentials). */
export interface StoreCloudConnection {
  id: string
  provider: StoreCloudProvider | (string & {})
  displayName: string
  currency: string | null
  /** e.g. `…a1b2` — never the secret. */
  credentialsHint: string | null
  status: 'active' | 'disabled' | (string & {})
  createdAt: string
  /** Offered at checkout. */
  enabled: boolean
  /** Checkout order (0-based) when enabled. */
  position: number | null
}

export type StoreCloudCredentials =
  | { provider: 'chargily'; secret_key: string }
  | { provider: 'slickpay'; api_key: string; webhook_secret?: string }
  | { provider: 'satim'; username: string; password: string; terminal_id: string }
  | { provider: 'stripe'; secret_key: string; webhook_secret?: string }
  | { provider: 'paypal'; client_id: string; client_secret: string }

export interface CreateStoreCloudConnectionInput {
  display_name: string
  currency?: string
  credentials: StoreCloudCredentials
}

/**
 * Store online payments through the merchant's Feeef Cloud project.
 * Connect through OAuth (open `authorizeUrl`), then manage provider connections
 * (credentials go straight to Cloud) and choose which ones checkout offers.
 */
export class StoreCloudPaymentsRepository {
  constructor(private readonly client: AxiosInstance) {}

  private base(storeId: string) {
    return `/stores/${encodeURIComponent(storeId)}/cloud-payments`
  }

  async get(storeId: string): Promise<StoreCloudPayments> {
    const res = await this.client.get(this.base(storeId))
    return res.data
  }

  /** Returns the Cloud consent URL (PKCE + state, valid 10 minutes). */
  async connect(storeId: string): Promise<{ authorizeUrl: string }> {
    const res = await this.client.post(`${this.base(storeId)}/connect`)
    return res.data
  }

  /** Revokes the grant, removes the webhook endpoint and forgets the link. */
  async disconnect(storeId: string): Promise<void> {
    await this.client.delete(this.base(storeId))
  }

  async connections(storeId: string): Promise<StoreCloudConnection[]> {
    const res = await this.client.get(`${this.base(storeId)}/connections`)
    return res.data.data
  }

  async createConnection(
    storeId: string,
    input: CreateStoreCloudConnectionInput
  ): Promise<StoreCloudConnection> {
    const res = await this.client.post(`${this.base(storeId)}/connections`, input)
    return res.data.data
  }

  async setConnectionStatus(
    storeId: string,
    connectionId: string,
    status: 'active' | 'disabled'
  ): Promise<StoreCloudConnection> {
    const res = await this.client.patch(
      `${this.base(storeId)}/connections/${encodeURIComponent(connectionId)}`,
      { status }
    )
    return res.data.data
  }

  async deleteConnection(storeId: string, connectionId: string): Promise<void> {
    await this.client.delete(
      `${this.base(storeId)}/connections/${encodeURIComponent(connectionId)}`
    )
  }

  /** Which connections checkout offers, in order (≤ 5, each active in Cloud). */
  async setEnabledConnections(
    storeId: string,
    connectionIds: string[]
  ): Promise<{ enabledConnectionIds: string[] }> {
    const res = await this.client.put(`${this.base(storeId)}/enabled-connections`, {
      connectionIds,
    })
    return res.data
  }
}

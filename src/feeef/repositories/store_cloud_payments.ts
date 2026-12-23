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
  /** Manual methods (BaridiMob, CCP…) published in the Cloud project, all offered at checkout. */
  manualMethods?: { key: string; kind: string; name: string }[]
  /** False: reconnect to accept manual methods (feeef must review their receipts). */
  canReview?: boolean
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

  // ── Manual payment review (BaridiMob, CCP, bank receipts) ──

  private deposits(storeId: string) {
    return `/stores/${encodeURIComponent(storeId)}/payments/deposits`
  }

  /** Deposits of store orders, `awaiting_review` by default. `canReview` false → reconnect. */
  async listDeposits(
    storeId: string,
    options: { state?: StoreDepositState | 'all'; cursor?: string; limit?: number } = {}
  ): Promise<{ canReview: boolean; data: StoreDeposit[]; nextCursor: string | null }> {
    const res = await this.client.get(this.deposits(storeId), { params: options })
    return res.data
  }

  /** One deposit with its proof list and past reviews. */
  async getDeposit(storeId: string, depositId: string): Promise<StoreDepositDetail> {
    const res = await this.client.get(`${this.deposits(storeId)}/${encodeURIComponent(depositId)}`)
    return res.data
  }

  /** Proof file URL (fetch it with the same auth; never cached). */
  depositEvidencePath(storeId: string, depositId: string, evidenceId: string): string {
    return `${this.deposits(storeId)}/${encodeURIComponent(depositId)}/evidence/${encodeURIComponent(evidenceId)}`
  }

  /** Approve: Cloud credits it, the order is marked paid (digital orders are delivered). */
  async approveDeposit(
    storeId: string,
    depositId: string,
    input: { basis: StoreDepositBasis; note?: string }
  ): Promise<StoreDepositDecisionResult> {
    const res = await this.client.post(
      `${this.deposits(storeId)}/${encodeURIComponent(depositId)}/approve`,
      input
    )
    return res.data
  }

  /** Reject with a reason the buyer sees; held license keys go back. */
  async rejectDeposit(
    storeId: string,
    depositId: string,
    reason: string
  ): Promise<StoreDepositDecisionResult> {
    const res = await this.client.post(
      `${this.deposits(storeId)}/${encodeURIComponent(depositId)}/reject`,
      { reason }
    )
    return res.data
  }

  /** Ask the buyer for more information (a clearer receipt, the full reference…). */
  async requestDepositInformation(
    storeId: string,
    depositId: string,
    reason: string
  ): Promise<StoreDepositDecisionResult> {
    const res = await this.client.post(
      `${this.deposits(storeId)}/${encodeURIComponent(depositId)}/request-information`,
      { reason }
    )
    return res.data
  }
}

export type StoreDepositState =
  | 'awaiting_submission'
  | 'awaiting_review'
  | 'needs_information'
  | 'credit_processing'
  | 'credited'
  | 'rejected'
  | 'canceled'
  | 'expired'
  | 'credit_failed'

export type StoreDepositBasis =
  | 'bank_statement'
  | 'ccp_statement'
  | 'provider_portal'
  | 'cash_receipt'
  | 'wallet_history'
  | 'blockchain_explorer'
  | 'other'

export interface StoreDepositOrder {
  id: string
  customerName: string | null
  customerPhone: string | null
  total: number
  paymentStatus: string
  digital: boolean
}

export interface StoreDeposit {
  id: string
  state: StoreDepositState
  /** Micro-units string (1 DZD = 1 000 000). */
  amount: string
  currency: string
  created_at?: string
  order: StoreDepositOrder | null
  [key: string]: unknown
}

export interface StoreDepositDetail extends StoreDeposit {
  canReview: boolean
  evidence: Array<{ id: string; [key: string]: unknown }>
  reviews?: Array<{ decision: string; reason: string | null; reviewer: string; created_at: string }>
}

export interface StoreDepositDecisionResult {
  deposit: StoreDeposit
  order: StoreDepositOrder | null
  /** `marked_paid` when the approval paid the order now; null otherwise (the webhook follows). */
  outcome: string | null
}

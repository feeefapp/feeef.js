import { type AxiosInstance } from 'axios'
import { type BatchDeleteRequest, type BatchResult } from '../../core/batch.js'
import {
  type Supplier,
  type CreateSupplierInput,
  type UpdateSupplierInput,
  type PurchaseOrder,
  type CreatePurchaseOrderInput,
  type UpdatePurchaseOrderInput,
  type PurchaseOrderStatus,
  type PurchaseReceipt,
  type CreatePurchaseReceiptInput,
  type FinancialAccount,
  type CreateFinancialAccountInput,
  type UpdateFinancialAccountInput,
  type SupplierBill,
  type CreateSupplierBillInput,
  type PaySupplierBillInput,
  type SupplierPayment,
  type CustomerPayment,
  type CollectCustomerPaymentInput,
  type Receivable,
  type Expense,
  type CreateExpenseInput,
  type UpdateExpenseInput,
  type ExpenseCategory,
  type CreateExpenseCategoryInput,
  type UpdateExpenseCategoryInput,
  type FinanceOverview,
  type AgingResult,
  type CashPosition,
  type PnlReport,
  type FinanceTransfer,
  type CreateFinanceTransferInput,
  type ReassignFinanceTransferInput,
  type WalletFlowInput,
  type WalletFlowResult,
  type FinanceInvestor,
  type CreateFinanceInvestorInput,
  type UpdateFinanceInvestorInput,
  type FinanceInvestorWithBalance,
  type FinanceInvestorsSummary,
} from '../../core/entities/finance.js'
import { ModelRepository, type ListResponse } from './repository.js'

/** Suppliers (`/finance/suppliers`). */
export class SupplierRepository extends ModelRepository<
  Supplier,
  CreateSupplierInput,
  UpdateSupplierInput
> {
  constructor(client: AxiosInstance) {
    super('finance/suppliers', client)
  }

  override async deleteMany(request: BatchDeleteRequest): Promise<BatchResult<Supplier>> {
    return this.postBatchDelete(request)
  }
}

/** Purchase orders (`/finance/purchase-orders`). */
export class PurchaseOrderRepository extends ModelRepository<
  PurchaseOrder,
  CreatePurchaseOrderInput,
  UpdatePurchaseOrderInput
> {
  constructor(client: AxiosInstance) {
    super('finance/purchase-orders', client)
  }

  /** Transition the PO to `sent`. */
  async send(options: { projectId: string; id: string }): Promise<PurchaseOrder> {
    const res = await this.client.post(`/${this.resource}/${options.id}/send`, null, {
      params: { projectId: options.projectId },
    })
    return res.data
  }

  /** Transition the PO to `cancelled`. */
  async cancel(options: { projectId: string; id: string }): Promise<PurchaseOrder> {
    const res = await this.client.post(`/${this.resource}/${options.id}/cancel`, null, {
      params: { projectId: options.projectId },
    })
    return res.data
  }

  /** Set an explicit status (state machine enforced server-side). */
  async setStatus(options: {
    projectId: string
    id: string
    status: PurchaseOrderStatus
  }): Promise<PurchaseOrder> {
    const res = await this.client.post(
      `/${this.resource}/${options.id}/status`,
      { status: options.status },
      { params: { projectId: options.projectId } }
    )
    return res.data
  }
}

/** Purchase receipts (`/finance/purchase-receipts`). */
export class PurchaseReceiptRepository extends ModelRepository<
  PurchaseReceipt,
  CreatePurchaseReceiptInput,
  never
> {
  constructor(client: AxiosInstance) {
    super('finance/purchase-receipts', client)
  }

  override async update(): Promise<PurchaseReceipt> {
    throw new Error('Purchase receipts are immutable; create a new one or void/post.')
  }

  /** Post the receipt: stock goods into inventory at batch cost (idempotent). */
  async post(options: { projectId: string; id: string }): Promise<PurchaseReceipt> {
    const res = await this.client.post(`/${this.resource}/${options.id}/post`, null, {
      params: { projectId: options.projectId },
    })
    return res.data
  }

  /** Void a posted receipt: reverse its stock-in. */
  async void(options: { projectId: string; id: string }): Promise<PurchaseReceipt> {
    const res = await this.client.post(`/${this.resource}/${options.id}/void`, null, {
      params: { projectId: options.projectId },
    })
    return res.data
  }
}

/** Financial accounts — cash / bank / e-wallet (`/finance/financial-accounts`). */
export class FinancialAccountRepository extends ModelRepository<
  FinancialAccount,
  CreateFinancialAccountInput,
  UpdateFinancialAccountInput
> {
  constructor(client: AxiosInstance) {
    super('finance/financial-accounts', client)
  }

  override async deleteMany(request: BatchDeleteRequest): Promise<BatchResult<FinancialAccount>> {
    return this.postBatchDelete(request)
  }
}

/** Supplier bills — Accounts Payable (`/finance/supplier-bills`). */
export class SupplierBillRepository extends ModelRepository<
  SupplierBill,
  CreateSupplierBillInput,
  never
> {
  constructor(client: AxiosInstance) {
    super('finance/supplier-bills', client)
  }

  override async update(): Promise<SupplierBill> {
    throw new Error('Supplier bills are managed via payments; bill totals are not edited.')
  }

  /** Record a (partial) payment against a bill. */
  async pay(options: { id: string } & PaySupplierBillInput): Promise<{
    bill: SupplierBill
    payment: SupplierPayment
  }> {
    const { id, projectId, ...body } = options
    const res = await this.client.post(
      `/${this.resource}/${id}/pay`,
      { projectId, ...body },
      { params: { projectId } }
    )
    return res.data
  }
}

/** Supplier payments (`/finance/supplier-payments`). */
export class SupplierPaymentRepository extends ModelRepository<SupplierPayment, never, never> {
  constructor(client: AxiosInstance) {
    super('finance/supplier-payments', client)
  }

  /** Void a payment and recompute the parent bill. */
  async void(options: { projectId: string; id: string }): Promise<SupplierBill> {
    const res = await this.client.post(`/${this.resource}/${options.id}/void`, null, {
      params: { projectId: options.projectId },
    })
    return res.data
  }
}

/** Customer payments — Accounts Receivable collection (`/finance/customer-payments`). */
export class CustomerPaymentRepository extends ModelRepository<CustomerPayment, never, never> {
  constructor(client: AxiosInstance) {
    super('finance/customer-payments', client)
  }

  /** Void a customer payment. */
  async void(options: { projectId: string; id: string }): Promise<{ success: boolean }> {
    const res = await this.client.post(`/${this.resource}/${options.id}/void`, null, {
      params: { projectId: options.projectId },
    })
    return res.data
  }
}

/** Expenses (`/finance/expenses`). */
export class ExpenseRepository extends ModelRepository<
  Expense,
  CreateExpenseInput,
  UpdateExpenseInput
> {
  constructor(client: AxiosInstance) {
    super('finance/expenses', client)
  }

  override async deleteMany(request: BatchDeleteRequest): Promise<BatchResult<Expense>> {
    return this.postBatchDelete(request)
  }
}

/** Expense categories (`/finance/expense-categories`). */
export class ExpenseCategoryRepository extends ModelRepository<
  ExpenseCategory,
  CreateExpenseCategoryInput,
  UpdateExpenseCategoryInput
> {
  constructor(client: AxiosInstance) {
    super('finance/expense-categories', client)
  }
}

/** Money movements on the wallets (`/finance/transfers`); append-only, corrected by void. */
export class FinanceTransferRepository extends ModelRepository<
  FinanceTransfer,
  CreateFinanceTransferInput,
  never
> {
  constructor(client: AxiosInstance) {
    super('finance/transfers', client)
  }

  override async update(): Promise<FinanceTransfer> {
    throw new Error('Finance transfers cannot be edited: void and record again.')
  }

  async void(options: { projectId: string; id: string }): Promise<FinanceTransfer> {
    const res = await this.client.post(`/finance/transfers/${options.id}/void`, {
      projectId: options.projectId,
    })
    return res.data
  }

  /** Set, change or remove the investor on a capital / withdraw row (voids it, writes a copy). */
  async reassign(options: ReassignFinanceTransferInput): Promise<FinanceTransfer> {
    const { id, ...body } = options
    const res = await this.client.post(`/finance/transfers/${id}/reassign`, body)
    return res.data
  }
}

/** Investors (`/finance/investors`): who put money in, took it back, or took profit. */
export class FinanceInvestorRepository extends ModelRepository<
  FinanceInvestor,
  CreateFinanceInvestorInput,
  UpdateFinanceInvestorInput
> {
  constructor(client: AxiosInstance) {
    super('finance/investors', client)
  }

  /** Every investor with balances, totals and the check line. */
  async summary(options: { projectId: string }): Promise<FinanceInvestorsSummary> {
    const res = await this.client.get('/finance/investors/summary', {
      params: { projectId: options.projectId },
    })
    return res.data.data ?? res.data
  }

  /** One investor with its balance. */
  async detail(options: { id: string }): Promise<FinanceInvestorWithBalance> {
    const res = await this.client.get(`/finance/investors/${options.id}`)
    return res.data.data ?? res.data
  }
}

/**
 * Finance API facade. Use sub-repositories for CRUD and document ops; top-level
 * helpers cover AR collection and reports.
 */
export class FinanceRepository {
  readonly suppliers: SupplierRepository
  readonly purchaseOrders: PurchaseOrderRepository
  readonly purchaseReceipts: PurchaseReceiptRepository
  readonly financialAccounts: FinancialAccountRepository
  readonly supplierBills: SupplierBillRepository
  readonly supplierPayments: SupplierPaymentRepository
  readonly customerPayments: CustomerPaymentRepository
  readonly expenses: ExpenseRepository
  readonly expenseCategories: ExpenseCategoryRepository
  readonly transfers: FinanceTransferRepository
  readonly investors: FinanceInvestorRepository
  readonly client: AxiosInstance

  constructor(client: AxiosInstance) {
    this.client = client
    this.suppliers = new SupplierRepository(client)
    this.purchaseOrders = new PurchaseOrderRepository(client)
    this.purchaseReceipts = new PurchaseReceiptRepository(client)
    this.financialAccounts = new FinancialAccountRepository(client)
    this.supplierBills = new SupplierBillRepository(client)
    this.supplierPayments = new SupplierPaymentRepository(client)
    this.customerPayments = new CustomerPaymentRepository(client)
    this.expenses = new ExpenseRepository(client)
    this.expenseCategories = new ExpenseCategoryRepository(client)
    this.transfers = new FinanceTransferRepository(client)
    this.investors = new FinanceInvestorRepository(client)
  }

  /** Cash in or out on one wallet; with an investor it is their capital or withdrawal. */
  async walletFlow(input: WalletFlowInput): Promise<WalletFlowResult> {
    const res = await this.client.post('/finance/wallets/flow', input)
    return res.data.data ?? res.data
  }

  listSuppliers(options?: {
    projectId: string
    page?: number
    limit?: number
    params?: Record<string, unknown>
  }): Promise<ListResponse<Supplier>> {
    const { projectId, page, limit, params } = options ?? ({} as any)
    return this.suppliers.list({ page, limit, params: { projectId, ...params } })
  }

  /** Open order receivables (derived, read-only). */
  async listReceivables(options: { projectId: string }): Promise<Receivable[]> {
    const res = await this.client.get('/finance/receivables', {
      params: { projectId: options.projectId },
    })
    return res.data.data ?? res.data
  }

  /** Record a customer / COD payment against an order. */
  async collectPayment(
    options: { orderId: string } & CollectCustomerPaymentInput
  ): Promise<CustomerPayment> {
    const { orderId, projectId, ...body } = options
    const res = await this.client.post(
      `/finance/orders/${orderId}/collect`,
      { projectId, ...body },
      { params: { projectId } }
    )
    return res.data
  }

  // --- Reports ------------------------------------------------------------

  async overview(options: { projectId: string }): Promise<FinanceOverview> {
    const res = await this.client.get('/finance/reports/overview', {
      params: { projectId: options.projectId },
    })
    return res.data
  }

  async cashPosition(options: { projectId: string }): Promise<CashPosition> {
    const res = await this.client.get('/finance/reports/cash-position', {
      params: { projectId: options.projectId },
    })
    return res.data
  }

  async apAging(options: { projectId: string }): Promise<AgingResult> {
    const res = await this.client.get('/finance/reports/ap-aging', {
      params: { projectId: options.projectId },
    })
    return res.data
  }

  async arAging(options: { projectId: string }): Promise<AgingResult> {
    const res = await this.client.get('/finance/reports/ar-aging', {
      params: { projectId: options.projectId },
    })
    return res.data
  }

  async pnl(options: { projectId: string; from?: string; to?: string }): Promise<PnlReport> {
    const res = await this.client.get('/finance/reports/pnl', {
      params: { projectId: options.projectId, from: options.from, to: options.to },
    })
    return res.data
  }

  // --- Phase 3 GL ---------------------------------------------------------

  async listGlAccounts(options: { projectId: string; type?: string }) {
    const res = await this.client.get('/finance/gl-accounts', {
      params: { projectId: options.projectId, type: options.type },
    })
    return res.data?.data ?? res.data
  }

  async listJournalEntries(options: {
    projectId: string
    status?: string
    from?: string
    to?: string
  }) {
    const res = await this.client.get('/finance/journal-entries', {
      params: options,
    })
    return res.data?.data ?? res.data
  }

  async trialBalance(options: { projectId: string; asOf?: string }) {
    const res = await this.client.get('/finance/reports/trial-balance', {
      params: { projectId: options.projectId, asOf: options.asOf },
    })
    return res.data
  }

  async balanceSheet(options: { projectId: string; asOf?: string }) {
    const res = await this.client.get('/finance/reports/balance-sheet', {
      params: { projectId: options.projectId, asOf: options.asOf },
    })
    return res.data
  }
}

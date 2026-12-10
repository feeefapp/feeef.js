/**
 * Finance module entities (Phase 1: procurement). Project-scoped, mirroring the
 * backend Lucid models. Money values are returned as numbers (decimal(14,2)).
 */

export type PurchaseOrderStatus = 'draft' | 'sent' | 'partial' | 'received' | 'cancelled'
export type PurchaseReceiptStatus = 'draft' | 'posted' | 'voided'

export interface Supplier {
  id: string
  projectId: string
  name: string
  code?: string | null
  phone?: string | null
  email?: string | null
  taxId?: string | null
  address?: Record<string, any> | null
  paymentTerms?: string | null
  metadata?: Record<string, any>
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

export interface CreateSupplierInput {
  projectId: string
  name: string
  code?: string
  phone?: string
  email?: string
  taxId?: string
  address?: Record<string, any>
  paymentTerms?: string
  metadata?: Record<string, any>
}

export interface UpdateSupplierInput {
  name?: string
  code?: string | null
  phone?: string | null
  email?: string | null
  taxId?: string | null
  address?: Record<string, any> | null
  paymentTerms?: string | null
  metadata?: Record<string, any>
}

export interface PurchaseOrderItem {
  sku: string
  productId?: string | null
  variantPath?: string
  qtyOrdered: number
  qtyReceived?: number
  unitCost: number
  warehouseId?: string | null
  batch?: string | null
}

export interface PurchaseOrder {
  id: string
  projectId: string
  supplierId: string
  status: PurchaseOrderStatus
  reference?: string | null
  expectedAt?: string | null
  notes?: string | null
  items: PurchaseOrderItem[]
  currency?: string | null
  subtotal: number
  createdByUserId?: string | null
  createdAt: string
  updatedAt: string
}

export interface CreatePurchaseOrderInput {
  projectId: string
  supplierId: string
  reference?: string
  expectedAt?: string
  notes?: string
  items?: PurchaseOrderItem[]
  currency?: string
}

export interface UpdatePurchaseOrderInput {
  reference?: string | null
  expectedAt?: string | null
  notes?: string | null
  items?: PurchaseOrderItem[]
  currency?: string | null
}

export interface PurchaseReceiptLine {
  id: string
  purchaseReceiptId: string
  lineNo: number
  sku: string
  productId?: string | null
  variantPath: string
  batch: string
  inventoryObjectId?: string | null
  qtyReceived: number
  unitCost: number
  lineTotal: number
  poLineIndex?: number | null
  createdAt: string
}

export interface PurchaseReceipt {
  id: string
  projectId: string
  supplierId: string
  purchaseOrderId?: string | null
  warehouseId?: string | null
  status: PurchaseReceiptStatus
  reference?: string | null
  receivedAt: string
  postedAt?: string | null
  voidedAt?: string | null
  notes?: string | null
  totalCost: number
  isPosted?: boolean
  createdByUserId?: string | null
  createdAt: string
  updatedAt: string
  lines?: PurchaseReceiptLine[]
}

export interface PurchaseReceiptLineInput {
  sku: string
  productId?: string | null
  variantPath?: string
  batch?: string | null
  qtyReceived: number
  unitCost: number
  poLineIndex?: number | null
}

export interface CreatePurchaseReceiptInput {
  projectId: string
  supplierId: string
  purchaseOrderId?: string | null
  warehouseId?: string | null
  reference?: string
  receivedAt?: string
  notes?: string
  lines: PurchaseReceiptLineInput[]
}

// --- Phase 2: payables, receivables, cash, expenses -----------------------

export type FinancialAccountType = 'cash' | 'bank' | 'ewallet'
export type SupplierBillStatus = 'draft' | 'open' | 'partial' | 'paid' | 'void'
export type ExpenseStatus = 'draft' | 'recorded' | 'voided'

export interface FinancialAccount {
  id: string
  projectId: string
  name: string
  type: FinancialAccountType
  currency?: string | null
  openingBalance: number
  isDefault: boolean
  metadata?: Record<string, any>
  /** Present on `show` (derived). */
  balance?: number
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

export interface CreateFinancialAccountInput {
  projectId: string
  name: string
  type?: FinancialAccountType
  currency?: string
  openingBalance?: number
  isDefault?: boolean
  metadata?: Record<string, any>
}

export interface UpdateFinancialAccountInput {
  name?: string
  type?: FinancialAccountType
  currency?: string | null
  openingBalance?: number
  isDefault?: boolean
  metadata?: Record<string, any>
}

export interface SupplierBill {
  id: string
  projectId: string
  supplierId: string
  purchaseReceiptId?: string | null
  reference?: string | null
  billDate: string
  dueDate?: string | null
  currency?: string | null
  totalAmount: number
  paidAmount: number
  balanceDue?: number
  status: SupplierBillStatus
  notes?: string | null
  createdByUserId?: string | null
  createdAt: string
  updatedAt: string
  payments?: SupplierPayment[]
}

export interface CreateSupplierBillInput {
  projectId: string
  supplierId: string
  purchaseReceiptId?: string | null
  reference?: string
  billDate: string
  dueDate?: string | null
  currency?: string
  totalAmount: number
  notes?: string
}

export interface SupplierPayment {
  id: string
  projectId: string
  supplierBillId: string
  financialAccountId: string
  amount: number
  paidAt: string
  method?: string | null
  reference?: string | null
  createdByUserId?: string | null
  createdAt: string
  updatedAt: string
}

export interface PaySupplierBillInput {
  projectId: string
  financialAccountId: string
  amount: number
  paidAt?: string | null
  method?: string | null
  reference?: string | null
  allowOverpay?: boolean
}

export interface CustomerPayment {
  id: string
  projectId: string
  orderId: string
  financialAccountId: string
  amount: number
  receivedAt: string
  method?: string | null
  reference?: string | null
  createdByUserId?: string | null
  createdAt: string
  updatedAt: string
}

export interface CollectCustomerPaymentInput {
  projectId: string
  financialAccountId: string
  amount: number
  receivedAt?: string | null
  method?: string | null
  reference?: string | null
  allowOverpay?: boolean
}

export interface Receivable {
  orderId: string
  storeId: string
  total: number
  paid: number
  balanceDue: number
  status: string
  deliveryStatus: string
  codInTransit: boolean
}

export interface ExpenseCategory {
  id: string
  projectId: string
  name: string
  parentId?: string | null
  metadata?: Record<string, any>
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

export interface CreateExpenseCategoryInput {
  projectId: string
  name: string
  parentId?: string | null
  metadata?: Record<string, any>
}

export interface UpdateExpenseCategoryInput {
  name?: string
  parentId?: string | null
  metadata?: Record<string, any>
}

export interface Expense {
  id: string
  projectId: string
  categoryId?: string | null
  supplierId?: string | null
  financialAccountId?: string | null
  amount: number
  currency?: string | null
  spentAt: string
  paymentMethod?: string | null
  status: ExpenseStatus
  reference?: string | null
  note?: string | null
  attachments: any[]
  createdByUserId?: string | null
  createdAt: string
  updatedAt: string
  deletedAt?: string | null
}

export interface CreateExpenseInput {
  projectId: string
  categoryId?: string | null
  supplierId?: string | null
  financialAccountId?: string | null
  amount: number
  currency?: string
  spentAt: string
  paymentMethod?: string | null
  status?: ExpenseStatus
  reference?: string | null
  note?: string | null
  attachments?: any[]
}

export interface UpdateExpenseInput {
  categoryId?: string | null
  supplierId?: string | null
  financialAccountId?: string | null
  amount?: number
  currency?: string | null
  spentAt?: string
  paymentMethod?: string | null
  status?: ExpenseStatus
  reference?: string | null
  note?: string | null
  attachments?: any[]
}

// --- Phase 2: reports -----------------------------------------------------

export interface FinanceOverview {
  cash: number
  inventoryValuation: number
  accountsReceivable: number
  accountsPayable: number
  netPosition: number
}

export interface AgingResult {
  buckets: { label: string; amount: number }[]
  total: number
}

export interface CashPosition {
  accounts: {
    id: string
    name: string
    type: FinancialAccountType
    currency?: string | null
    balance: number
  }[]
  total: number
}

export interface PnlReport {
  from: string | null
  to: string | null
  revenue: number
  cogs: number
  grossProfit: number
  expenses: number
  netProfit: number
}

// --- Money movements and investors (docs/finance-investors/PLAN.md) --------

export type FinanceTransferType =
  | 'capital'
  | 'expense'
  | 'other_in'
  | 'other_out'
  | 'sale_collect'
  | 'courier_remittance'
  | 'bill_payment'
  | 'person_payment'
  | 'withdraw'
  | 'transfer'

/** What an investor row is: money in, capital back, or profit. */
export type FinanceEquityKind = 'contribution' | 'capital_return' | 'profit_payout'

/** One money movement on the wallets (`/finance/transfers`). */
export interface FinanceTransfer {
  id: string
  projectId: string
  amount: number
  occurredAt: string
  type: FinanceTransferType
  fromAccountId?: string | null
  toAccountId?: string | null
  categoryId?: string | null
  partyType?: string | null
  partyId?: string | null
  /** Set on investor rows (`partyType: 'investor'`). */
  equityKind?: FinanceEquityKind | null
  referenceType?: string | null
  referenceId?: string | null
  transferGroupId?: string | null
  note?: string | null
  voidedAt?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface CreateFinanceTransferInput {
  projectId: string
  amount: number
  type: FinanceTransferType
  occurredAt?: string | null
  fromAccountId?: string | null
  toAccountId?: string | null
  categoryId?: string | null
  note?: string | null
  allowNegativeBalance?: boolean
  /** Only on `capital` and `withdraw`. */
  investorId?: string | null
  /** Required for an investor `withdraw`: `capital_return` or `profit_payout`. */
  equityKind?: Exclude<FinanceEquityKind, 'contribution'> | null
  /** Let a capital return exceed the investor's capital still in. */
  allowOverReturn?: boolean
  idempotencyKey?: string
}

export interface ReassignFinanceTransferInput {
  projectId: string
  id: string
  /** `null` removes the investor. */
  investorId: string | null
  equityKind?: Exclude<FinanceEquityKind, 'contribution'> | null
  allowOverReturn?: boolean
}

/** Cash in or out on one wallet (`/finance/wallets/flow`). */
export interface WalletFlowInput {
  projectId: string
  financialAccountId?: string
  kind: 'in' | 'out'
  amount: number
  note?: string | null
  occurredAt?: string | null
  /** With an investor, in = capital and out = withdraw; without one, out is an expense. */
  investorId?: string | null
  equityKind?: Exclude<FinanceEquityKind, 'contribution'> | null
  allowOverReturn?: boolean
}

export interface WalletFlowResult {
  id: string
  kind: 'in' | 'out'
  type: FinanceTransferType
  amount: number
  investorId: string | null
  equityKind: FinanceEquityKind | null
}

export type FinanceInvestorStatus = 'active' | 'left'

/** A person who put money into the business. */
export interface FinanceInvestor {
  id: string
  projectId: string
  name: string
  userId?: string | null
  phone?: string | null
  note?: string | null
  /** Agreed profit share 0–100; information that feeds the estimates. */
  sharePercent?: number | null
  /** Money already in before using feeef (not a wallet move). */
  openingCapital: number
  openingAsOf?: string | null
  status: FinanceInvestorStatus
  joinedOn: string
  leftOn?: string | null
  createdAt?: string
  updatedAt?: string
}

export interface CreateFinanceInvestorInput {
  projectId: string
  name: string
  userId?: string | null
  phone?: string | null
  note?: string | null
  sharePercent?: number | null
  openingCapital?: number
  openingAsOf?: string | null
  joinedOn?: string
  idempotencyKey?: string
}

export interface UpdateFinanceInvestorInput {
  name?: string
  userId?: string | null
  phone?: string | null
  note?: string | null
  sharePercent?: number | null
  openingCapital?: number
  openingAsOf?: string | null
  joinedOn?: string
  status?: FinanceInvestorStatus
  leftOn?: string | null
}

/** Computed from the investor's rows; never stored. */
export interface FinanceInvestorBalance {
  openingCapital: number
  contributed: number
  capitalReturned: number
  profitTaken: number
  /** opening + contributed − capitalReturned. */
  capitalIn: number
  sharePercent?: number | null
  profitShareEstimate?: number | null
  profitUnpaidEstimate?: number | null
  owedIfLeavingEstimate?: number | null
}

export interface FinanceInvestorWithBalance {
  investor: FinanceInvestor
  balance: FinanceInvestorBalance
}

export interface FinanceInvestorsSummary {
  investors: FinanceInvestorWithBalance[]
  totals: { capitalIn: number; profitTaken: number; shareTotal: number }
  /** Capital and withdrawals with no investor. */
  unassigned: { capitalIn: number; withdrawn: number; net: number }
  /** netPosition (cash + stock − payables) vs explained (capital + unassigned + retained profit). */
  position: {
    cash: number
    inventoryValuation: number | null
    accountsPayable: number
    netPosition: number | null
    netProfitToDate: number
    retainedProfit: number
    explained: number
    difference: number | null
  }
}

/**
 * Team inbox (Feeef Cloud Messaging threads) as the feeef API serves it:
 * `stores/:storeId/messaging/{conversations,notes,contacts,messages}`.
 *
 * Requests and responses use the wire's snake_case names, so what you read is what you send. Shapes follow Cloud's resources (`cloud_project/23-MESSAGING.md` §11). The server sets
 * `actor` / `author` (the signed-in user) and rejects them in a request body.
 */

/** `open`, `pending` or `resolved`. */
export type ConversationStatus = 'open' | 'pending' | 'resolved'

/** A label of who a thread or a note is attributed to: `user:<id>` of a store member. */
export type MemberLabel = `user:${string}`

/** `type:id` of a record of the store: `order:<id>` or `product:<id>`. */
export type InboxRef = string

/** The account (a Cloud sender) a conversation belongs to: every message goes through it. */
export type ConversationSender = {
  /** `snd_…` */
  id: string
  /** `meta_whatsapp`, `whatsapp_web`, `telegram_bot` or `twilio`. */
  provider: string
  channel: 'whatsapp' | 'telegram' | 'sms'
  display_name: string
  /** The number, the bot's `@username` or the SMS origin. */
  address: string | null
}

/** Why a conversation cannot take everything (`CanSend.reason`). */
export type CanSendReason = 'window_closed' | 'customer_first' | 'disconnected'

/** What the composer of a conversation can offer right now (Cloud computes it). */
export type CanSend = {
  /** Free text (and every non-template content) can go now. */
  free_text: boolean
  /** When free text stops (the WhatsApp window's end); `null` without a window. */
  until: string | null
  /** Content kinds that can go now (`text`, `image`, `voice`, `document`, …). */
  content: string[]
  reason: CanSendReason | null
}

export type ConversationLastMessage = {
  id: string
  direction: 'inbound' | 'outbound' | null
  preview: string | null
  at: string | null
}

/** One conversation per (account, contact): a person reached on two accounts has two. */
export type Conversation = {
  id: string
  object: 'messaging.conversation'
  tenant: string | null
  contact: string
  contact_profile: { name: string | null; phone: string | null; telegram_username?: string | null }
  status: ConversationStatus
  assignee: string | null
  labels: string[]
  refs: InboxRef[]
  /** The account every message of this thread goes through. */
  sender: ConversationSender
  /** The account's channel. */
  channel: 'whatsapp' | 'telegram' | 'sms'
  /** When the WhatsApp 24-hour window closes (or closed); `null` on accounts without a window. */
  window_expires_at: string | null
  can_send: CanSend
  last_message: ConversationLastMessage | null
  last_inbound_at: string | null
  unread_inbound: number
  metadata: Record<string, unknown>
  /** Bumps on inbox writes (status, assignee, labels, refs, metadata), not on message traffic. */
  revision: number
  created_at: string
  updated_at: string
  deleted_at: string | null
  /** Records of this store the refs name (`order:<id>`), loaded for the screen. */
  embedded?: ConversationEmbedded
}

/** Summary of an order a thread is about (this store's only). */
export type EmbeddedOrder = {
  id: string
  customerName: string | null
  customerPhone: string | null
  total: number | string | null
  room: string
  statusId: string | null
  trackingCode: string | null
  createdAt: string
}

export type ConversationEmbedded = { orders: Record<string, EmbeddedOrder> }

/** A page of Cloud's list envelope, plus the store's embedded records. */
export type InboxPage<T> = {
  object: 'list'
  data: T[]
  next_cursor: string | null
  embedded?: ConversationEmbedded
}

export type ConversationFilters = {
  limit?: number
  cursor?: string
  status?: ConversationStatus | ConversationStatus[]
  /** `user:<id>`. A confermer without access to every thread always gets their own. */
  assignee?: string
  unassigned?: boolean
  label?: string | string[]
  ref?: InboxRef | InboxRef[]
  channel?: 'whatsapp' | 'telegram' | 'sms'
  sender?: string
  contact?: string
  unread?: boolean
  window_open?: boolean
  q?: string
  updated_after?: string
  updated_before?: string
}

export type ConversationCountGroup = 'status' | 'assignee' | 'label' | 'channel'

export type ConversationCounts = {
  object: 'messaging.conversation_counts'
  group_by: ConversationCountGroup
  data: Array<{ key: string | null; count: number; capped?: boolean }>
}

export type ConversationPatch = {
  status?: ConversationStatus
  /** `user:<id>` of the owner or a current member; `null` unassigns. Needs `inbox.assign`. */
  assignee?: MemberLabel | null
  labels?: string[]
  labels_add?: string[]
  labels_remove?: string[]
  metadata?: Record<string, unknown>
  /** The revision you read: a newer one answers 409 `revision_conflict`. */
  revision?: number
}

/** Content a reply carries (Cloud's message content model: `text`, `image`, `template`, …). */
export type MessageContent = { type: string; [key: string]: unknown }

export type ThreadSendInput = {
  content: MessageContent
  /** `mmsg_…` to quote. */
  reply_to?: string
  refs?: InboxRef[]
  purpose?: 'transactional' | 'marketing'
  expires_in_seconds?: number
}

export type InboxMessage = {
  id: string
  object: 'messaging.message'
  tenant: string | null
  direction: 'inbound' | 'outbound'
  conversation: string | null
  refs: InboxRef[]
  contact: string
  to: string | null
  sender: string | null
  status: string
  content: MessageContent | null
  purpose: string
  channels: string[]
  reply_to: string | null
  actor: string | null
  reactions: unknown
  metadata: Record<string, unknown>
  buttons_context: Record<string, unknown> | null
  error: { code?: string; message?: string } | null
  expires_at: string | null
  created_at: string
  sent_at: string | null
  delivered_at: string | null
  read_at: string | null
}

export type MessageFilters = {
  limit?: number
  cursor?: string
  conversation?: string
  contact?: string
  status?: string
  direction?: 'inbound' | 'outbound'
  created_after?: string
  created_before?: string
  /** An order's history is `order:<id>`. */
  ref?: InboxRef | InboxRef[]
}

export type TimelineItem = {
  object: string
  id: string
  created_at: string
  [key: string]: unknown
}

export type ConversationActivity = {
  id: string
  object: 'messaging.conversation_activity'
  conversation: string
  actor: string | null
  kind: string
  data: Record<string, unknown>
  created_at: string
}

export type InboxNote = {
  id: string
  object: 'messaging.note'
  tenant: string | null
  conversation: string
  /** `user:<id>` of whoever wrote it: set by the server. */
  author: string
  body: string
  mentions: string[]
  revision: number
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export type NoteInput = {
  body: string
  /** `user:<id>` of members of this store (up to 20). */
  mentions?: MemberLabel[]
}

export type NotePatch = Partial<NoteInput> & { revision?: number }

export type ConsentPurpose = 'marketing' | 'transactional'
export type ConsentChannel = 'whatsapp' | 'telegram' | 'sms'

export type InboxContact = {
  id: string
  object: 'messaging.contact'
  tenant: string | null
  phone: string | null
  country: string | null
  telegram: { chat_id: string; username: string | null } | null
  name: string | null
  locale: string | null
  consent: Record<string, unknown>
  metadata: Record<string, unknown>
  refs: InboxRef[]
  last_inbound_at: string | null
  created_at: string
}

export type ContactFilters = {
  limit?: number
  cursor?: string
  phone?: string
  ref?: InboxRef | InboxRef[]
  /** A name, or the digits of a number. */
  q?: string
}

export type ConsentInput = {
  purpose: ConsentPurpose
  channel: ConsentChannel
  state: 'opted_in' | 'opted_out'
}

/** One outbound message of a batch (the server sets `actor`). */
export type BatchMessage = {
  to?: string
  contact?: string
  content?: MessageContent
  channels?: Array<'whatsapp' | 'telegram' | 'sms'>
  sender?: string
  purpose?: 'transactional' | 'marketing'
  reply_to?: string
  refs?: InboxRef[]
  contact_name?: string
  expires_in_seconds?: number
  fallback_after_seconds?: number
  send_at?: string
}

export type BatchSendInput = { defaults?: BatchMessage; items: BatchMessage[] }

export type BatchSendResult = {
  object: 'messaging.message_batch'
  results: Array<{
    index: number
    message: InboxMessage | null
    error: Record<string, unknown> | null
  }>
}

/** Why a send would not go: `window_closed`, `content_unsupported`, `customer_first`, `not_reachable`, `opted_out`, `consent_required`, `platform_marketing`, `no_sender`. */
export type MessageCheckResult = {
  /** Item index (0 for a single send). */
  index: number
  ok: boolean
  channel: string | null
  /** The account (`snd_…`) it would go through; with a refusal, the one you chose. */
  sender: string | null
  reason: string | null
  reasons: Array<{ channel: string; reason: string }>
  /** The most it can cost (micro-USD string). */
  estimate: { micros: string; currency: string } | null
  /** Cloud's error envelope when the request itself is invalid. */
  error: Record<string, unknown> | null
}

/** Preflight answer of `POST messages/check`: nothing was sent. */
export type MessageCheck = {
  object: 'messaging.message_check'
  /** Every item would be accepted. */
  ok: boolean
  results: MessageCheckResult[]
}

/** What a live hint says changed: refetch the thread (or the list). Never carries message text. */
export type InboxLiveEvent = {
  /** `conversation.updated`, `conversation.assigned`, `message.received`, `note.created`, … */
  type: string
  /** The conversation id. */
  id: string
  revision: number | null
  updatedAt: string | null
}

/** One price Cloud charges per message (`unit_micros` is micro-USD as a string). */
export type MessagingPrice = {
  object: 'messaging.price'
  scope: 'platform' | 'own'
  channel: 'whatsapp' | 'telegram' | 'sms'
  provider: string
  category: string
  country: string
  unit_micros: string
  charged_on: 'sent' | 'delivered'
  valid_from: string
}

/** One UTC day of messaging spend (micro-USD strings). */
export type MessagingSpendDay = {
  day: string
  held_micros: string
  charged_micros: string
  messages: number
}

/** What messaging cost the store and its daily cap. */
export type MessagingSpend = {
  object: 'messaging.spend'
  currency: 'USD'
  cap: {
    /** Micro-USD per UTC day; `null` = no cap. */
    daily_cap_micros: string | null
    verifications_bypass_cap: boolean
    set_on: 'self' | 'tenants' | null
  }
  today: MessagingSpendDay
  days: MessagingSpendDay[]
  items: { item: string; quantity: number; charged_micros: string }[]
}

export type SpendCapInput = {
  /** Micro-USD per UTC day as a string (`"5000000"` is $5); `null` removes the cap. */
  daily_cap_micros: string | null
  verifications_bypass_cap?: boolean
}

/**
 * Error `code`s of a refused send (HTTP 402): the daily cap was reached (`details`: `day`,
 * `daily_cap_micros`, `spent_micros`, `estimated_micros`) or the balance cannot pay.
 */
export type MessagingPaymentErrorCode = 'messaging_spend_cap_reached' | 'insufficient_balance'

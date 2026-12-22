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

/** What an account is. `channel` is derived from it. */
export type AccountKind =
  | 'whatsapp_business'
  | 'whatsapp_qr'
  | 'telegram_bot'
  | 'telegram_user'
  | 'sms'
  | 'telegram_gateway'

export type MessagingChannel = 'whatsapp' | 'telegram' | 'sms'

/** Whose account it is: the store's own (`project`) or a shared one Feeef runs (`platform`). */
export type AccountOwner = 'project' | 'platform'

export type AccountStatus = 'connecting' | 'connected' | 'restricted' | 'disconnected' | 'disabled'

/** What the user must do to bring an account back: scan again, or reconnect it. */
export type AccountFix = 'rescan' | 'reconnect'

/** The files of one kind an account takes: the largest in bytes, and the MIME types (`[]` = any). */
export type MediaRule = { max_bytes: number; types: string[] }

export type MediaKind = 'image' | 'video' | 'audio' | 'voice' | 'document' | 'sticker'

/** What an account can do, per kind (Cloud publishes it; never hard-code "WhatsApp needs a template"). */
export type AccountCapabilities = {
  start: 'free' | 'template' | 'customer_first'
  window_hours: number | null
  content: string[]
  voice: boolean
  interactive: boolean
  /** The files it takes; a kind that is absent cannot be sent. */
  media: Partial<Record<MediaKind, MediaRule>>
  /** `null` = no reactions; an empty `emojis` = any emoji. */
  reactions: { emojis: string[] } | null
  /** Deleting for the contact too; `null` = only from the store's inbox (every account). */
  delete: DeleteCapability | null
  /** Whether it can tell if the contact is online. */
  presence: boolean
  /** Whether a message can quote another (`reply_to`). */
  replies: boolean
  /** Whether it takes `native` content and `accounts.call`. */
  native: boolean
  pacing: boolean
  templates: 'required_outside_window' | 'optional' | 'none'
}

/** `everyone`: the account can delete for the contact too. */
export type DeleteCapability = {
  everyone: boolean
  /** How long after sending; `null` = no limit. */
  hours: number | null
  /** Whether it may also delete the contact's own messages. */
  inbound: boolean
}

/** The account a conversation or message belongs to, in the one shape every view uses. */
export type AccountRef = {
  /** `snd_…` (the first accounts) or `acc_…`; opaque. */
  id: string
  kind: AccountKind
  name: string
  /** The number, the bot's `@username` or the SMS origin. */
  address: string | null
}

/**
 * How much an account can still start right now (`telegram_user` today; `null` on the account
 * for other kinds and while not connected).
 */
export type AccountCapacity = {
  /** `low` = a quarter or less left; `empty` = nothing until `wait_until` or `resets_at`; `blocked` = the provider restricted it. */
  level: 'ok' | 'low' | 'empty' | 'blocked'
  /** New chats it may still start in the current 24 hours. */
  new_chats_left: number | null
  /** When the next slot frees up (ISO). */
  resets_at: string | null
  /** Nothing can be sent before this moment (ISO): a flood wait, or the end of a restriction. */
  wait_until: string | null
}

/**
 * An account of a store (`stores/:storeId/messaging/accounts`): its own, or a shared one Feeef
 * runs that it may use. Like the inbox, the wire is Cloud's snake_case, passed through.
 */
export type MessagingAccount = AccountRef & {
  /** Derived from `kind`. */
  channel: MessagingChannel
  owner: AccountOwner
  status: AccountStatus
  fix: AccountFix | null
  capabilities: AccountCapabilities
  /** `telegram_user` only: what it can still start now; `null` otherwise or while not connected. */
  capacity: AccountCapacity | null
  /**
   * Public, kind-specific details, never secrets: `whatsapp_business` has `via`, `phone_number_id`,
   * `waba_id`, `quality`, `templates_synced_at`, `webhook_url`; `telegram_bot` has `username`, `link`;
   * `telegram_user` has `user_id`, `username`, `restricted_reason`;
   * `sms` has `from`.
   */
  connection: Record<string, unknown>
  created_at: string
  updated_at: string
}

/** How a WhatsApp Business account is connected. */
export type ConnectVia = 'facebook' | 'token'

/** A kind of account the store can add now (`via` only for `whatsapp_business`). */
export type ConnectOption = { kind: AccountKind; via?: ConnectVia[] }

/** `GET accounts`: every account the store may use, and the kinds it can still add. */
export type MessagingAccounts = { data: MessagingAccount[]; connect: ConnectOption[] }

/** The body of `POST accounts`, tagged by `kind`; build it with {@link CreateAccount}. */
export type CreateAccount =
  | { kind: 'whatsapp_qr'; name?: string }
  | { kind: 'whatsapp_business'; via: 'facebook'; code: string; name?: string }
  | {
      kind: 'whatsapp_business'
      via: 'token'
      phone_number_id: string
      waba_id: string
      access_token: string
      app_secret: string
      name?: string
    }
  | { kind: 'telegram_bot'; bot_token: string; name?: string }
  | { kind: 'telegram_user'; name?: string }
  | { kind: 'sms'; account_sid: string; auth_token: string; from: string; name?: string }

/** One constructor per kind of account: `ff.messaging.accounts.connect(storeId, CreateAccount.telegramBot({ botToken }))`. */
export const CreateAccount = {
  /** A WhatsApp number linked by scanning a QR code (or typing a pairing code); no credentials. */
  whatsappQr: (input: { name?: string } = {}): CreateAccount => ({ kind: 'whatsapp_qr', ...input }),
  /** A WhatsApp Business number from Meta's one-time Embedded Signup `code`. */
  whatsappBusinessFacebook: (input: { code: string; name?: string }): CreateAccount => ({
    kind: 'whatsapp_business',
    via: 'facebook',
    ...input,
  }),
  /** A WhatsApp Business number from pasted Meta credentials. */
  whatsappBusinessToken: (input: {
    phoneNumberId: string
    wabaId: string
    accessToken: string
    appSecret: string
    name?: string
  }): CreateAccount => ({
    kind: 'whatsapp_business',
    via: 'token',
    phone_number_id: input.phoneNumberId,
    waba_id: input.wabaId,
    access_token: input.accessToken,
    app_secret: input.appSecret,
    ...(input.name ? { name: input.name } : {}),
  }),
  /** A Telegram bot (`botToken` from @BotFather). */
  telegramBot: (input: { botToken: string; name?: string }): CreateAccount => ({
    kind: 'telegram_bot',
    bot_token: input.botToken,
    ...(input.name ? { name: input.name } : {}),
  }),
  /**
   * A person's own Telegram account linked by scanning a QR code (`tg://login?token=…`); no
   * credentials. Poll `pairing`; on `password_needed` send the password with `accounts.password`.
   */
  telegramUser: (input: { name?: string } = {}): CreateAccount => ({
    kind: 'telegram_user',
    ...input,
  }),
  /** SMS through the store's Twilio credentials. */
  sms: (input: {
    accountSid: string
    authToken: string
    from: string
    name?: string
  }): CreateAccount => ({
    kind: 'sms',
    account_sid: input.accountSid,
    auth_token: input.authToken,
    from: input.from,
    ...(input.name ? { name: input.name } : {}),
  }),
}

/** Where linking an account by QR code stands (`GET accounts/:id/pairing`): `whatsapp_qr` or `telegram_user`. */
export type AccountPairing = {
  /**
   * `pairing` (waiting for a scan), `code_needed` (`telegram_user` linked by phone number: ask for
   * the login code, then `accounts.code`), `password_needed` (`telegram_user` with two-step verification:
   * ask for the password, then `accounts.password`), `connected` or `logged_out`.
   */
  state: 'pairing' | 'code_needed' | 'password_needed' | 'connected' | 'logged_out'
  /** The account's status. */
  status?: AccountStatus
  /** Raw QR payload to render as a QR code (`tg://login?token=…` for Telegram); it rotates: poll every 2 s. */
  qr?: string | null
  qr_expires_at?: string | null
  /** WhatsApp with a phone number: the 8-character code to type on the phone instead of scanning. */
  code?: string | null
  /** The linked number (digits for WhatsApp, `+phone` or `@username` for Telegram) once connected. */
  phone?: string | null
  name?: string | null
  /** `telegram_user` while `state` is `password_needed`: the hint of the cloud password. */
  password_hint?: string | null
  /** `telegram_user` while `state` is `code_needed`: where Telegram sent the login code. */
  code_via?: 'app' | 'sms' | 'call' | null
}

/** What `accounts.connect` answers: the account and, for a QR number, its first pairing. */
export type ConnectedAccount = { account: MessagingAccount; pairing: AccountPairing | null }

// ── store.integrations.messaging ─────────────────────────────────────────────────────────────

/**
 * "When the order reaches `on`, send `template`" from the first account of the updates' list that
 * can reach the customer. The template names its own variables; the backend fills them from the order.
 */
export type MessagingRule = {
  id: string
  /** `phase:<draft|open|pack|ship|done|fail>`, `status:<statusId>` or `paid`. */
  on: string
  /** A template id (`mtp_…`). */
  template: string
  /** `user:<id>` of a store member: after the send, an unassigned thread goes to them. */
  assignTo?: string | null
  /** Up to 5 labels (`a-z`, digits, `_`) added to the thread after the send. */
  addLabels?: string[]
}

/** The order confirmation question: sent when the order is placed, the tap confirms or cancels it. */
export type MessagingConfirmation = {
  enabled: boolean
  /** Account ids, in order (`MessagingAccount.id`): the first that can reach the customer sends. */
  accounts: string[]
  /** Always `phase:open`. */
  on: 'phase:open'
  /** A `whatsapp` template id (`mtp_…`) with quick replies. */
  template: string
  /** Quick-reply ids as Cloud reports them: `q` + position among all the template's buttons. */
  confirmButton: string
  cancelButton: string | null
  /** Catalog statuses to apply; `null` = the store's default confirmed / cancelled status. */
  confirmStatusId: string | null
  cancelStatusId: string | null
  /** Taps after this many hours are recorded but not applied (0.25 to 72). */
  waitHours: number
}

/** Order status updates: the rules, sent from the first of `accounts` that can reach the customer. */
export type MessagingUpdates = {
  /** Account ids, in order. */
  accounts: string[]
  rules: MessagingRule[]
}

/** `store.integrations.messaging`. */
export type MessagingIntegration = {
  active: boolean
  /** `null` = no confirmation question. */
  confirmation: MessagingConfirmation | null
  updates: MessagingUpdates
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
  account: AccountRef
  /** The account's channel. */
  channel: MessagingChannel
  /** When the WhatsApp 24-hour window closes (or closed); `null` on accounts without a window. */
  window_expires_at: string | null
  can_send: CanSend
  /** What its account carries (files, reactions, replies); only on `conversations.get`. */
  capabilities?: AccountCapabilities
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
  channel?: MessagingChannel
  /** An account id. */
  account?: string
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

/**
 * A template send. Give `variables` by key, or `order` (an order id of the store) and the backend
 * fills every catalog variable from it (`variables` still wins where given).
 */
export type TemplateContent = {
  type: 'template'
  /** `mtp_…` */
  template: string
  variables?: Record<string, string>
  order?: string
  header_media?: string | null
}

/** What is known of a file without downloading it. */
export type MediaInfo = {
  size?: number | null
  mime_type?: string | null
  /** Voice, audio and video. */
  duration_ms?: number | null
  /** Voice notes: up to 100 bars of 0–31. */
  waveform?: number[] | null
  /** Pictures and videos, as displayed. */
  width?: number | null
  height?: number | null
  /** A tiny blurred JPEG, base64. */
  preview?: string | null
}

/** A picture, video, voice note or file: `media` from `files.send`, or a public `url`. */
export type MediaContent = {
  type: 'media'
  kind: MediaKind
  media?: string | null
  url?: string | null
  caption?: string | null
  filename?: string | null
  /** Filled by the server. */
  info?: MediaInfo | null
}

/** Content a reply carries (Cloud's message content model: `text`, `media`, `template`, …). */
export type MessageContent =
  TemplateContent | MediaContent | { type: string; [key: string]: unknown }

export type ThreadSendInput = {
  content: MessageContent
  /** `mmsg_…` to quote. */
  reply_to?: string
  refs?: InboxRef[]
  purpose?: 'transactional' | 'marketing'
  expires_in_seconds?: number
  /** Options of one platform's own API, by account kind (`{telegram_bot: {disable_notification: true}}`). */
  platform?: Partial<Record<AccountKind, Record<string, unknown>>>
}

/** A reaction on a message: at most one per side; `actor` says who of the team. */
export type MessageReaction = { by: 'contact' | 'business'; emoji: string; actor?: string | null }

/** A message deleted for everyone: the row stays in the thread, its `content` is `null`. */
export type MessageDeletion = {
  for: 'everyone'
  at: string
  /** `user:<id>`, `business` or `contact`. */
  by: string
}

/** Whether the contact is online. `recently` and the like read as `offline` with no time. */
export type ContactPresence = {
  object: 'messaging.presence'
  state: 'online' | 'offline' | 'typing' | 'unknown'
  last_seen_at: string | null
}

/** The message a reply answers, short enough to draw above it. */
export type MessageQuote = {
  id: string
  direction: 'inbound' | 'outbound'
  actor?: string | null
  content?: MessageContent | null
}

/** Where a file sent in parts stands. */
export type FileUpload = {
  /** `mup_…` */
  id: string
  object: 'messaging.upload'
  kind: MediaKind
  filename?: string | null
  size: number
  /** Bytes of each part; the last one is what remains. */
  part_size: number
  parts: number
  /** Parts the server does not have yet, from 0. */
  missing: number[]
  media?: string | null
  expires_at: string
}

/** A stored file, ready to send. */
export type StoredFile = {
  /** `med_…` */
  id: string
  object: 'messaging.media'
  kind: MediaKind
  mime_type: string
  size: number
  filename?: string | null
  info?: MediaInfo | null
  expires_at: string
  created_at: string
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
  /** The account it went through or came in on. */
  account: AccountRef | null
  status: string
  content: MessageContent | null
  purpose: string
  channels: string[]
  reply_to: string | null
  /** The message `reply_to` names, whether or not its page is loaded. */
  quote?: MessageQuote | null
  actor: string | null
  reactions: MessageReaction[]
  /** Set once it was deleted for everyone. */
  deleted?: MessageDeletion | null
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
  channels?: MessagingChannel[]
  /** An account id. */
  account?: string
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

/** Why a send would not go: `window_closed`, `content_unsupported`, `customer_first`, `not_reachable`, `opted_out`, `consent_required`, `platform_marketing`, `no_account`. */
export type MessageCheckResult = {
  /** Item index (0 for a single send). */
  index: number
  ok: boolean
  channel: string | null
  /** The account id it would go through; with a refusal, the one you chose. */
  account: string | null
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

// ── Templates (docs/messaging/templates-model.md) ────────────────────────────────────────────

/** A text of a template. Only `text` exists today. */
export type TemplatePart = { type: 'text'; text: string }

/** A variable a template uses: the key a send fills (`{{customer_name}}`) and an example of it. */
export type TemplateVariable = {
  key: string
  /** `whatsapp` templates: where it goes at Meta (`1`, `header_1`, `button_0`). */
  slot?: string | null
  example?: string | null
}

/** One entry of the variable catalog (`ff.messaging.variables`). */
export type MessagingVariable = { key: string; label: string; example: string }

/** The catalog; with an order id, `values` holds that order's value of every key (empty where unknown). */
export type MessagingVariables = {
  object: 'list'
  data: MessagingVariable[]
  values?: Record<string, string>
}

/** Why a template can't be sent on the account or conversation asked about. */
export type TemplateReason =
  | 'not_approved'
  | 'other_account'
  | 'needs_free_text'
  | 'window_closed'
  | 'customer_first'
  | 'disconnected'

export type TemplateKind = 'whatsapp' | 'message' | 'sequence'
export type TemplateCategory = 'authentication' | 'utility' | 'marketing'
export type TemplateStatus = 'draft' | 'in_review' | 'approved' | 'rejected' | 'paused'

/** A template button (utility / marketing). */
export type TemplateButton =
  | { type: 'quick_reply'; text: string }
  | { type: 'url'; text: string; url: string; example?: string | null }
  | { type: 'phone_number'; text: string; phone_number: string }
  | { type: 'copy_code'; example: string }

export type TemplateAuthentication = {
  security_recommendation?: boolean
  code_expiration_minutes?: number | null
  button: {
    type: 'copy_code' | 'one_tap' | 'zero_tap'
    text?: string | null
    autofill_text?: string | null
    supported_apps?: { package_name: string; signature_hash: string }[]
    zero_tap_terms_accepted?: boolean
  }
  ttl_seconds?: number | null
}

export type MessagingTemplate = {
  /** `mtp_…` */
  id: string
  object: 'messaging.template'
  kind: TemplateKind
  scope: 'platform' | 'project'
  name: string
  parts: TemplatePart[]
  variables: TemplateVariable[]
  /** `whatsapp` only. */
  account_id?: string | null
  locale?: string | null
  category?: TemplateCategory | null
  status?: TemplateStatus | null
  rejection_reason?: string | null
  /** Meta's components, read-only (see {@link templateQuickReplies}). */
  provider_components?: unknown
  /** Only with `account` or `conversation` in the list: can it be sent there, and why not. */
  usable?: boolean
  reason?: TemplateReason
  updated_at: string
}

/** The content of a `whatsapp` template (authentication ones use only `authentication`). */
export type WhatsappTemplateContent = {
  category: TemplateCategory
  header?: { text: string } | null
  body?: string | null
  footer?: string | null
  buttons?: TemplateButton[]
  /** One example per header/body variable, by name; else the catalog's. */
  examples?: Record<string, string>
  authentication?: TemplateAuthentication | null
}

/** The body of `POST templates`, tagged by `kind`: a `whatsapp` one stays a draft until `submit`. */
export type CreateTemplate =
  | ({ kind: 'whatsapp'; account: string; name: string; locale: string } & WhatsappTemplateContent)
  | { kind: 'message' | 'sequence'; name: string; parts: TemplatePart[] }

/** `PATCH templates/:id`: `name` and `parts` of free text, or a WhatsApp template's content again. */
export type TemplatePatch = Partial<WhatsappTemplateContent> & {
  name?: string
  parts?: TemplatePart[]
}

export type TemplateFilters = {
  kind?: TemplateKind
  status?: TemplateStatus
  /** Each template then says `usable` and `reason` for this account. */
  account?: string
  /** …or for this conversation (its account, and its 24 hour window). */
  conversation?: string
  limit?: number
  cursor?: string
}

export type TemplatePreset = {
  key: string
  title: string
  description: string
  category: TemplateCategory
  /** Where it fits: the confirmation question, a rule, or verification codes. */
  use: 'confirmation' | 'rule' | 'verification'
  /** The rule trigger it is written for (`phase:ship`), when there is one. */
  on: string | null
  /** A `whatsapp` create body without `account`. */
  template: Omit<Extract<CreateTemplate, { kind: 'whatsapp' }>, 'account'>
}

/**
 * A WhatsApp template's quick replies as a tap reports them: `id` is `q` + the button's position
 * among ALL the template's buttons (what `confirmButton` / `cancelButton` store).
 */
export function templateQuickReplies(
  template: Pick<MessagingTemplate, 'provider_components'>
): { id: string; title: string }[] {
  const components = Array.isArray(template.provider_components)
    ? (template.provider_components as {
        type?: string
        buttons?: { type?: string; text?: string }[]
      }[])
    : []
  const buttons =
    components.find((component) => String(component.type).toLowerCase() === 'buttons')?.buttons ??
    []
  return buttons.flatMap((button, index) =>
    String(button.type).toLowerCase() === 'quick_reply'
      ? [{ id: `q${index}`, title: button.text ?? '' }]
      : []
  )
}

type Component = { type?: string; format?: string; text?: string; buttons?: unknown[] } & Record<
  string,
  unknown
>

/**
 * The editable content of a stored `whatsapp` template (what `templates.update` takes), read back
 * from its parts, variables and Meta's components. Meta holds the header variable numbered; the
 * content writes its name.
 */
export function templateContent(template: MessagingTemplate): WhatsappTemplateContent {
  const category = template.category ?? 'utility'
  const components = (
    Array.isArray(template.provider_components) ? template.provider_components : []
  ) as Component[]
  const find = (type: string) => components.find((c) => String(c.type).toLowerCase() === type)
  const buttons = (find('buttons')?.buttons ?? []) as Record<string, any>[]
  if (category === 'authentication') {
    const button = buttons[0] ?? {}
    const otp = String(button.otp_type ?? '').toLowerCase()
    return {
      category,
      authentication: {
        security_recommendation: find('body')?.add_security_recommendation === true,
        code_expiration_minutes:
          typeof find('footer')?.code_expiration_minutes === 'number'
            ? (find('footer')!.code_expiration_minutes as number)
            : null,
        button: {
          type: otp === 'one_tap' || otp === 'zero_tap' ? otp : 'copy_code',
          text: button.text ?? null,
          autofill_text: button.autofill_text ?? null,
          supported_apps: button.supported_apps ?? [],
          zero_tap_terms_accepted: button.zero_tap_terms_accepted === true,
        },
      },
    }
  }
  const header = find('header')
  const headerName = template.variables.find((v) => v.slot === 'header_1')?.key
  return {
    category,
    header:
      header && String(header.format ?? 'text').toLowerCase() === 'text'
        ? { text: String(header.text ?? '').replace(/\{\{\s*1\s*\}\}/g, `{{${headerName ?? 1}}}`) }
        : null,
    body: template.parts[0]?.text ?? '',
    footer: (find('footer')?.text as string | undefined) ?? null,
    buttons: buttons.flatMap((button): TemplateButton[] => {
      const type = String(button.type).toLowerCase()
      const example = String(
        Array.isArray(button.example) ? button.example[0] : (button.example ?? '')
      )
      if (type === 'quick_reply') return [{ type, text: button.text }]
      if (type === 'url') {
        // Meta stores the example as the whole URL: keep only what replaces {{1}}.
        const prefix = String(button.url).split('{{')[0]!
        const rest = example.startsWith(prefix) ? example.slice(prefix.length) : ''
        return [
          {
            type,
            text: button.text,
            url: button.url,
            example: String(button.url).includes('{{') ? rest : null,
          },
        ]
      }
      if (type === 'phone_number') {
        return [{ type, text: button.text, phone_number: button.phone_number }]
      }
      return type === 'copy_code' ? [{ type, example }] : []
    }),
    examples: Object.fromEntries(
      template.variables.flatMap((v) => (v.example ? [[v.key, v.example]] : []))
    ),
  }
}

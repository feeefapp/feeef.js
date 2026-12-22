import { type AxiosInstance } from 'axios'
import type { Subscription, Transmit } from '@adonisjs/transmit-client'
import type {
  BatchSendInput,
  BatchSendResult,
  ConnectedAccount,
  ConsentInput,
  ContactFilters,
  ContactPresence,
  Conversation,
  ConversationActivity,
  ConversationCountGroup,
  ConversationCounts,
  ConversationFilters,
  ConversationPatch,
  InboxContact,
  InboxLiveEvent,
  InboxMessage,
  InboxNote,
  InboxPage,
  InboxRef,
  MessageCheck,
  MessageFilters,
  MessagingAccounts,
  MessagingPrice,
  MessagingSpend,
  NoteInput,
  NotePatch,
  SpendCapInput,
  ThreadSendInput,
  TimelineItem,
  CreateAccount,
  AccountPairing,
  CreateTemplate,
  MessagingTemplate,
  MessagingVariables,
  TemplateFilters,
  TemplatePatch,
  TemplatePreset,
} from '../../core/entities/messaging.js'
import { MessagingFilesRepository } from './messaging_files.js'
import type { RealtimeCrudEvent } from '../../realtime/crud_event.js'

/** Page options of a thread's message, note or timeline list. */
export type InboxPageOptions = { limit?: number; cursor?: string }

/** Retried sends and writes: send the same key and Cloud answers the first result again. */
export type InboxWriteOptions = { idempotencyKey?: string }

const enc = encodeURIComponent

function headers(options?: InboxWriteOptions) {
  return options?.idempotencyKey ? { headers: { 'Idempotency-Key': options.idempotencyKey } } : {}
}

/** Query value: lists become comma lists (Cloud takes either); empty values are left out. */
function query(params: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    out[key] = Array.isArray(value) ? value.join(',') : (value as string | number | boolean)
  }
  return out
}

/** `stores/:storeId/messaging`, the base of every inbox route. */
const base = (storeId: string) => `/stores/${enc(storeId)}/messaging`

/** Threads of the store's team inbox (`inbox.read` to read, `inbox.reply` to answer). */
export class ConversationsRepository {
  constructor(private readonly client: AxiosInstance) {}

  /** Newest first. A confermer sees only the threads assigned to them, whatever the filters. */
  async list(storeId: string, filters: ConversationFilters = {}): Promise<InboxPage<Conversation>> {
    const res = await this.client.get(`${base(storeId)}/conversations`, { params: query(filters) })
    return res.data
  }

  /** Counts for the same filters, grouped by `status`, `assignee`, `label` or `channel`. */
  async counts(
    storeId: string,
    groupBy: ConversationCountGroup,
    filters: Omit<ConversationFilters, 'limit' | 'cursor'> = {}
  ): Promise<ConversationCounts> {
    const res = await this.client.get(`${base(storeId)}/conversations/counts`, {
      params: query({ ...filters, group_by: groupBy }),
    })
    return res.data
  }

  async get(storeId: string, id: string): Promise<Conversation> {
    const res = await this.client.get(`${base(storeId)}/conversations/${enc(id)}`)
    return res.data
  }

  /**
   * Status, labels, metadata (`inbox.reply`) and assignee (`inbox.assign`, a current member's
   * `user:<id>` or `null`). A stale `revision` answers 409 `revision_conflict`.
   */
  async update(storeId: string, id: string, patch: ConversationPatch): Promise<Conversation> {
    const res = await this.client.patch(`${base(storeId)}/conversations/${enc(id)}`, patch)
    return res.data
  }

  /** Adds `order:<id>` / `product:<id>` refs of this store. */
  async addRefs(
    storeId: string,
    id: string,
    refs: InboxRef[],
    options?: InboxWriteOptions
  ): Promise<Conversation> {
    const res = await this.client.post(
      `${base(storeId)}/conversations/${enc(id)}/refs`,
      { refs },
      headers(options)
    )
    return res.data
  }

  async removeRef(storeId: string, id: string, ref: InboxRef): Promise<Conversation> {
    const res = await this.client.delete(
      `${base(storeId)}/conversations/${enc(id)}/refs/${enc(ref)}`
    )
    return res.data
  }

  /** Messages, notes and activity in one list, newest first (`include=messages,notes,activity`). */
  async timeline(
    storeId: string,
    id: string,
    options: InboxPageOptions & { include?: Array<'messages' | 'notes' | 'activity'> } = {}
  ): Promise<InboxPage<TimelineItem>> {
    const res = await this.client.get(`${base(storeId)}/conversations/${enc(id)}/timeline`, {
      params: query(options),
    })
    return res.data
  }

  /** Both directions, newest first. */
  async messages(
    storeId: string,
    id: string,
    options: InboxPageOptions = {}
  ): Promise<InboxPage<InboxMessage>> {
    const res = await this.client.get(`${base(storeId)}/conversations/${enc(id)}/messages`, {
      params: query(options),
    })
    return res.data
  }

  /**
   * Replies in the thread as the signed-in user, through the thread's own account (also marks it read). Answers with
   * every message it created, in order: one, or one per part of a saved-messages template.
   */
  async send(
    storeId: string,
    id: string,
    input: ThreadSendInput,
    options?: InboxWriteOptions
  ): Promise<InboxMessage[]> {
    const res = await this.client.post(
      `${base(storeId)}/conversations/${enc(id)}/messages`,
      input,
      headers(options)
    )
    const body = res.data
    if (body?.object !== 'messaging.message_batch') return [body]
    return (body.results ?? []).flatMap((r: { message?: InboxMessage | null }) =>
      r.message ? [r.message] : []
    )
  }

  /** The store's reaction on a message: one emoji its account takes, or `''` to remove it. */
  async react(
    storeId: string,
    id: string,
    messageId: string,
    emoji: string,
    options?: InboxWriteOptions
  ): Promise<InboxMessage> {
    const res = await this.client.post(
      `${base(storeId)}/conversations/${enc(id)}/messages/${enc(messageId)}/reactions`,
      { emoji },
      headers(options)
    )
    return res.data
  }

  /**
   * Removes a message from the store's inbox; with `everyone`, for the contact too (accounts whose
   * `capabilities.delete` allows it), leaving a `deleted` tombstone in the thread.
   */
  async deleteMessage(
    storeId: string,
    id: string,
    messageId: string,
    options: { everyone?: boolean } = {}
  ): Promise<InboxMessage> {
    const res = await this.client.delete(
      `${base(storeId)}/conversations/${enc(id)}/messages/${enc(messageId)}`,
      { params: { for: options.everyone ? 'everyone' : 'me' } }
    )
    return res.data
  }

  /** Whether the contact is online: ask only while the thread is open (about every 25 s). */
  async presence(storeId: string, id: string): Promise<ContactPresence> {
    const res = await this.client.get(`${base(storeId)}/conversations/${enc(id)}/presence`)
    return res.data
  }

  /** Marks the inbound messages read, all or up to `upTo` (`mmsg_…`). */
  async markRead(storeId: string, id: string, upTo?: string): Promise<void> {
    await this.client.post(
      `${base(storeId)}/conversations/${enc(id)}/read`,
      upTo ? { up_to: upTo } : {}
    )
  }

  /** Typing indicator on the thread's account. */
  async typing(storeId: string, id: string): Promise<void> {
    await this.client.post(`${base(storeId)}/conversations/${enc(id)}/typing`, {})
  }

  /** What happened to the thread (status, assignee, labels, refs, notes), newest first. */
  async activity(
    storeId: string,
    id: string,
    options: InboxPageOptions & {
      kind?: string[]
      created_after?: string
      created_before?: string
    } = {}
  ): Promise<InboxPage<ConversationActivity>> {
    const res = await this.client.get(`${base(storeId)}/conversations/${enc(id)}/activity`, {
      params: query(options),
    })
    return res.data
  }
}

/** Internal notes on a thread: never sent to the contact. The author is the signed-in user. */
export class NotesRepository {
  constructor(private readonly client: AxiosInstance) {}

  async list(
    storeId: string,
    conversationId: string,
    options: InboxPageOptions = {}
  ): Promise<InboxPage<InboxNote>> {
    const res = await this.client.get(
      `${base(storeId)}/conversations/${enc(conversationId)}/notes`,
      {
        params: query(options),
      }
    )
    return res.data
  }

  async create(
    storeId: string,
    conversationId: string,
    input: NoteInput,
    options?: InboxWriteOptions
  ): Promise<InboxNote> {
    const res = await this.client.post(
      `${base(storeId)}/conversations/${enc(conversationId)}/notes`,
      input,
      headers(options)
    )
    return res.data
  }

  /** Its author, or someone who may assign threads. */
  async update(
    storeId: string,
    conversationId: string,
    noteId: string,
    patch: NotePatch
  ): Promise<InboxNote> {
    const res = await this.client.patch(
      `${base(storeId)}/conversations/${enc(conversationId)}/notes/${enc(noteId)}`,
      patch
    )
    return res.data
  }

  async delete(storeId: string, conversationId: string, noteId: string): Promise<void> {
    await this.client.delete(
      `${base(storeId)}/conversations/${enc(conversationId)}/notes/${enc(noteId)}`
    )
  }
}

/** The store's contacts (`contacts.read`; changes need `inbox.assign`). */
export class ContactsRepository {
  constructor(private readonly client: AxiosInstance) {}

  async list(storeId: string, filters: ContactFilters = {}): Promise<InboxPage<InboxContact>> {
    const res = await this.client.get(`${base(storeId)}/contacts`, { params: query(filters) })
    return res.data
  }

  async get(storeId: string, id: string): Promise<InboxContact> {
    const res = await this.client.get(`${base(storeId)}/contacts/${enc(id)}`)
    return res.data
  }

  async update(
    storeId: string,
    id: string,
    patch: { name?: string; locale?: string }
  ): Promise<InboxContact> {
    const res = await this.client.patch(`${base(storeId)}/contacts/${enc(id)}`, patch)
    return res.data
  }

  /** Records consent as the team's (source `feeef_inbox`, evidence names the signed-in user). */
  async setConsent(
    storeId: string,
    id: string,
    input: ConsentInput,
    options?: InboxWriteOptions
  ): Promise<InboxContact> {
    const res = await this.client.post(
      `${base(storeId)}/contacts/${enc(id)}/consent`,
      input,
      headers(options)
    )
    return res.data
  }

  /**
   * The same person on two accounts: contact `id` goes into `into` (`inbox.assign`). Conversations,
   * refs and consent move to `into`; resolves with the surviving contact.
   */
  async merge(
    storeId: string,
    id: string,
    into: string,
    options?: InboxWriteOptions
  ): Promise<InboxContact> {
    const res = await this.client.post(
      `${base(storeId)}/contacts/${enc(id)}/merge`,
      { into },
      headers(options)
    )
    return res.data
  }

  async addRefs(
    storeId: string,
    id: string,
    refs: InboxRef[],
    options?: InboxWriteOptions
  ): Promise<InboxContact> {
    const res = await this.client.post(
      `${base(storeId)}/contacts/${enc(id)}/refs`,
      { refs },
      headers(options)
    )
    return res.data
  }

  async removeRef(storeId: string, id: string, ref: InboxRef): Promise<InboxContact> {
    const res = await this.client.delete(`${base(storeId)}/contacts/${enc(id)}/refs/${enc(ref)}`)
    return res.data
  }
}

/** Message history across threads (an order's is `ref: 'order:<id>'`). */
export class InboxMessagesRepository {
  constructor(private readonly client: AxiosInstance) {}

  async list(storeId: string, filters: MessageFilters = {}): Promise<InboxPage<InboxMessage>> {
    const res = await this.client.get(`${base(storeId)}/messages`, { params: query(filters) })
    return res.data
  }

  /**
   * Preflight (`inbox.reply`): would this send be accepted, on which account, at what price.
   * Sends nothing. Same body as a first message (`account`, `to`, `content`) or a batch (`items`).
   */
  async check(storeId: string, input: Record<string, unknown>): Promise<MessageCheck> {
    const res = await this.client.post(`${base(storeId)}/messages/check`, input)
    return res.data
  }
}

/** Up to 100 sends at once (`inbox.bulk`); each item is accepted or refused on its own. */
export class MessagingBatchRepository {
  constructor(private readonly client: AxiosInstance) {}

  async send(
    storeId: string,
    input: BatchSendInput,
    options?: InboxWriteOptions
  ): Promise<BatchSendResult> {
    const res = await this.client.post(`${base(storeId)}/messages/batch`, input, headers(options))
    return res.data
  }
}

/**
 * What messaging costs the store: prices, spend and the daily cap. Reading needs
 * `messaging.spend.read` (owner, editor, viewer); the cap is the owner's to set.
 */
export class MessagingSpendRepository {
  constructor(private readonly client: AxiosInstance) {}

  /** Prices in force for a recipient country (default: the store's); empty while free. */
  async prices(storeId: string, country?: string): Promise<MessagingPrice[]> {
    const res = await this.client.get(`${base(storeId)}/prices`, { params: query({ country }) })
    return res.data.data
  }

  /** The cap, today and the last `days` (1 to 92, default 30), amounts as micro-USD strings. */
  async get(storeId: string, days?: number): Promise<MessagingSpend> {
    const res = await this.client.get(`${base(storeId)}/spend`, { params: query({ days }) })
    return res.data
  }

  /** Sets (or with `null` removes) the store's daily cap. Sends past it get 402. */
  async setCap(storeId: string, input: SpendCapInput): Promise<MessagingSpend> {
    const res = await this.client.put(`${base(storeId)}/spend/cap`, input)
    return res.data
  }
}

/**
 * The store's messaging accounts (WhatsApp Business, WhatsApp by QR, Telegram bot, SMS) under
 * `stores/:storeId/messaging/accounts`. Needs `store.integrations`. The wire is Cloud's snake_case,
 * like the inbox.
 */
export class MessagingAccountsRepository {
  constructor(private readonly client: AxiosInstance) {}

  /** Every account the store may use (its own and the shared ones, by `owner`) and the kinds it can add. */
  async list(storeId: string): Promise<MessagingAccounts> {
    const res = await this.client.get(`${base(storeId)}/accounts`)
    return res.data
  }

  /**
   * Connects an account: `connect(storeId, CreateAccount.telegramBot({ botToken }))`. It joins no
   * list: save `store.integrations.messaging` (`confirmation.accounts`, `updates.accounts`)
   * afterwards. A QR number answers with its first `pairing`; `delete` the pending account if the
   * merchant gives up.
   */
  async connect(storeId: string, input: CreateAccount): Promise<ConnectedAccount> {
    const res = await this.client.post(`${base(storeId)}/accounts`, input)
    return { account: res.data.data, pairing: res.data.pairing ?? null }
  }

  /** Removes one of the store's own accounts; the backend takes it out of every list of its settings. */
  async delete(storeId: string, accountId: string): Promise<void> {
    await this.client.delete(`${base(storeId)}/accounts/${enc(accountId)}`)
  }

  /**
   * Where linking a QR number stands. With `phone` (country code, digits) it returns the `code`
   * to type on the phone instead of a QR; on a `telegram_user` Telegram sends a login code to the
   * number instead (`state: 'code_needed'`, then `code`), and every call with `phone` sends a
   * new one. Poll every 2 seconds while the QR is shown; on a
   * disconnected number it restarts the pairing.
   */
  async pairing(storeId: string, accountId: string, phone?: string): Promise<AccountPairing> {
    const digits = phone?.replace(/\D/g, '')
    const res = await this.client.get(`${base(storeId)}/accounts/${enc(accountId)}/pairing`, {
      params: query({ phone: digits }),
    })
    return res.data.data
  }

  /**
   * Telegram login by phone number: sends the login `code` Telegram sent once the pairing `state`
   * is `code_needed` (`telegram_user` only). Answers the pairing (`connected`, or
   * `password_needed`). A wrong code is a 422 on `code` and the login stays open; an expired one
   * is `messaging_connect_session_expired` (ask again with `pairing` and `phone`). Never stored
   * or logged.
   */
  async code(storeId: string, accountId: string, code: string): Promise<AccountPairing> {
    const res = await this.client.post(`${base(storeId)}/accounts/${enc(accountId)}/code`, {
      code,
    })
    return res.data.data
  }

  /**
   * Telegram two-step verification: sends the account's cloud `password` once the pairing `state`
   * is `password_needed` (`telegram_user` only). Answers the pairing (`connected`; a wrong
   * password is a 422 on `password` and the login stays open). Never stored or logged.
   */
  async password(storeId: string, accountId: string, password: string): Promise<AccountPairing> {
    const res = await this.client.post(`${base(storeId)}/accounts/${enc(accountId)}/password`, {
      password,
    })
    return res.data.data
  }

  /** Reads a WhatsApp Business account's templates from Meta again (new approvals show up after this). */
  async syncTemplates(storeId: string, accountId: string): Promise<Record<string, unknown>> {
    const res = await this.client.post(
      `${base(storeId)}/accounts/${enc(accountId)}/sync-templates`,
      {}
    )
    return res.data.data ?? {}
  }

  /**
   * The platform's own API as this account, for what the common schema lacks
   * (`capabilities.native`): a Bot API method (`getChat`), or `GET`/`POST` with a Graph API `path`
   * on WhatsApp Business. Messages go through `conversations.send`.
   */
  async call(
    storeId: string,
    accountId: string,
    input: { method: string; path?: string; payload?: Record<string, unknown> }
  ): Promise<unknown> {
    const res = await this.client.post(`${base(storeId)}/accounts/${enc(accountId)}/call`, input)
    return res.data.data?.result
  }

  /**
   * "Connect with Facebook" (WhatsApp Embedded Signup): a page URL, valid 20 minutes, to open in a
   * browser; the merchant signs in there and the page connects the number. Reload `list` afterwards.
   */
  async whatsappSignup(storeId: string): Promise<{ url: string; expiresAt: string }> {
    const res = await this.client.post(`${base(storeId)}/accounts/whatsapp-signup`)
    return res.data.data
  }
}

/**
 * The store's messaging templates (WhatsApp, free text, sequences) under
 * `stores/:storeId/messaging/templates`: Cloud's JSON as is. Reading needs `store.integrations`
 * view, writing update.
 */
export class MessagingTemplatesRepository {
  constructor(private readonly client: AxiosInstance) {}

  /** One page (`next_cursor` for the next); with `account` / `conversation` each says `usable` and `reason`. */
  async list(
    storeId: string,
    filters: TemplateFilters = {}
  ): Promise<InboxPage<MessagingTemplate>> {
    const res = await this.client.get(`${base(storeId)}/templates`, { params: query(filters) })
    return res.data
  }

  async get(storeId: string, id: string): Promise<MessagingTemplate> {
    const res = await this.client.get(`${base(storeId)}/templates/${enc(id)}`)
    return res.data
  }

  /** A `whatsapp` template is a draft until {@link submit}. 409 `messaging_template_exists`. */
  async create(
    storeId: string,
    input: CreateTemplate,
    options?: InboxWriteOptions
  ): Promise<MessagingTemplate> {
    const res = await this.client.post(`${base(storeId)}/templates`, input, headers(options))
    return res.data
  }

  /** Sends a `whatsapp` draft to Meta (`in_review`). 422 `messaging_template_rejected`. */
  async submit(
    storeId: string,
    id: string,
    options?: InboxWriteOptions
  ): Promise<MessagingTemplate> {
    const res = await this.client.post(
      `${base(storeId)}/templates/${enc(id)}/submit`,
      {},
      headers(options)
    )
    return res.data
  }

  async update(
    storeId: string,
    id: string,
    patch: TemplatePatch,
    options?: InboxWriteOptions
  ): Promise<MessagingTemplate> {
    const res = await this.client.patch(
      `${base(storeId)}/templates/${enc(id)}`,
      patch,
      headers(options)
    )
    return res.data
  }

  /** Also deletes it on Meta when it was submitted. */
  async delete(storeId: string, id: string): Promise<void> {
    await this.client.delete(`${base(storeId)}/templates/${enc(id)}`)
  }

  /** Ready-made `whatsapp` templates in `ar`, `fr` or `en` with the store's name written in. */
  async presets(storeId: string, locale?: string): Promise<TemplatePreset[]> {
    const res = await this.client.get(`${base(storeId)}/template-presets`, {
      params: query({ locale }),
    })
    return res.data.data
  }

  /** Sends a template to a number (the merchant's own), filled with `order`'s values or the catalog's examples. */
  async test(
    storeId: string,
    input: { to: string; template: string; order?: string }
  ): Promise<{ id: string; status: string }> {
    const res = await this.client.post(`${base(storeId)}/test`, input)
    return res.data.data
  }
}

/** Channel of the store's inbox hints (`stores/:storeId/inbox`). */
export const inboxChannel = (storeId: string) => `stores/${storeId}/inbox`

/** A live inbox subscription: stop it with {@link InboxLive.stop}. */
export type InboxLive = { subscription: Subscription; stop: () => Promise<void> }

/**
 * `ff.messaging`: the store's team inbox (WhatsApp, Telegram & SMS threads, notes, contacts) and
 * its messaging `accounts`.
 * Needs `inbox.read` / `inbox.reply` / `inbox.assign` / `inbox.bulk` / `contacts.read` on the
 * store; the server decides which threads a member sees.
 */
export class MessagingRepository {
  readonly conversations: ConversationsRepository
  readonly notes: NotesRepository
  readonly contacts: ContactsRepository
  readonly messages: InboxMessagesRepository
  readonly files: MessagingFilesRepository
  readonly batch: MessagingBatchRepository
  readonly spend: MessagingSpendRepository
  readonly accounts: MessagingAccountsRepository
  readonly templates: MessagingTemplatesRepository

  constructor(private readonly client: AxiosInstance) {
    this.conversations = new ConversationsRepository(client)
    this.notes = new NotesRepository(client)
    this.contacts = new ContactsRepository(client)
    this.messages = new InboxMessagesRepository(client)
    this.files = new MessagingFilesRepository(client)
    this.batch = new MessagingBatchRepository(client)
    this.spend = new MessagingSpendRepository(client)
    this.accounts = new MessagingAccountsRepository(client)
    this.templates = new MessagingTemplatesRepository(client)
  }

  /**
   * The variables a template can use, labelled in `locale` (`ar`, `fr` or `en`); with `order` also
   * that order's `values`.
   */
  async variables(
    storeId: string,
    options: { order?: string; locale?: string } = {}
  ): Promise<MessagingVariables> {
    const res = await this.client.get(`${base(storeId)}/variables`, {
      params: query({ order: options.order, locale: options.locale }),
    })
    return res.data
  }

  /**
   * Live hints for the store's inbox on an open Transmit client (`createFeeefTransmitFromAxios`).
   * Each event says which thread changed (`{type, id, revision, updatedAt}`, never text): refetch
   * it. Events are lost while the stream is down, so refetch the list after a reconnect too.
   */
  async live(
    transmit: Transmit,
    storeId: string,
    onEvent: (event: InboxLiveEvent) => void
  ): Promise<InboxLive> {
    const subscription = transmit.subscription(inboxChannel(storeId))
    subscription.onMessage((message: RealtimeCrudEvent<InboxLiveEvent>) => {
      const data = message?.data
      if (data && typeof data.type === 'string' && typeof data.id === 'string') onEvent(data)
    })
    await subscription.create()
    return { subscription, stop: () => subscription.delete() }
  }
}

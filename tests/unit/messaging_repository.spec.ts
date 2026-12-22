/**
 * Team inbox SDK — request shapes sent by `ff.messaging` (no network: axios adapter) and the
 * live channel helper. Protects: routes under `stores/:id/messaging`, list filters as comma
 * lists, no `actor` / `author` in any body (the server sets them), idempotency keys, and the
 * hint-only live events.
 */
import { test } from '@japa/runner'
import axios from 'axios'
import { FeeeF } from '../../src/feeef/feeef.js'
import { inboxChannel } from '../../src/feeef/repositories/messaging.js'
import { MEMBER_SCOPES } from '../../src/core/oauth_scopes.js'
import {
  CreateAccount,
  templateContent,
  templateQuickReplies,
  type MessagingTemplate,
} from '../../src/core/entities/messaging.js'

function recorder(response: unknown = { object: 'list', data: [], next_cursor: null }) {
  const calls: {
    method: string
    url: string
    params?: unknown
    body?: unknown
    headers: Record<string, string>
  }[] = []
  const client = axios.create({
    adapter: async (config) => {
      const headers: Record<string, string> = {}
      for (const [k, v] of Object.entries(config.headers?.toJSON?.() ?? {})) {
        if (typeof v === 'string') headers[k] = v
      }
      calls.push({
        method: String(config.method).toUpperCase(),
        url: String(config.url),
        params: config.params,
        body:
          typeof config.data === 'string' && config.data ? JSON.parse(config.data) : config.data,
        headers,
      })
      return { config, data: response, status: 200, statusText: 'OK', headers: {} }
    },
  })
  const feeef = new FeeeF({ apiKey: 'fixture', baseURL: 'https://feeef.test/v1', client })
  return { feeef, calls }
}

test.group('ff.messaging.conversations', () => {
  test('list sends filters as query, lists as comma lists, nothing empty', async ({ assert }) => {
    const { feeef, calls } = recorder()
    await feeef.messaging.conversations.list('s1', {
      status: ['open', 'pending'],
      unread: true,
      window_open: false,
      q: '',
      ref: 'order:9',
      limit: 20,
    })
    assert.equal(calls[0].method, 'GET')
    assert.equal(calls[0].url, '/stores/s1/messaging/conversations')
    assert.deepEqual(calls[0].params, {
      status: 'open,pending',
      unread: true,
      window_open: false,
      ref: 'order:9',
      limit: 20,
    })
  })

  test('counts, get, update, refs and the thread routes', async ({ assert }) => {
    const { feeef, calls } = recorder({})
    const c = feeef.messaging.conversations
    await c.counts('s1', 'assignee', { status: 'open' })
    await c.get('s1', 'cvs_1')
    await c.update('s1', 'cvs_1', { assignee: 'user:7', labels_add: ['vip'], revision: 3 })
    await c.addRefs('s1', 'cvs_1', ['order:9'], { idempotencyKey: 'key-12345678' })
    await c.removeRef('s1', 'cvs_1', 'order:9')
    await c.timeline('s1', 'cvs_1', { include: ['messages', 'notes'], limit: 10 })
    await c.messages('s1', 'cvs_1', { cursor: 'abc' })
    await c.activity('s1', 'cvs_1', { kind: ['assigned', 'labels_changed'] })
    await c.markRead('s1', 'cvs_1', 'mmsg_5')
    await c.typing('s1', 'cvs_1')

    const rows = calls.map((call) => `${call.method} ${call.url}`)
    assert.deepEqual(rows, [
      'GET /stores/s1/messaging/conversations/counts',
      'GET /stores/s1/messaging/conversations/cvs_1',
      'PATCH /stores/s1/messaging/conversations/cvs_1',
      'POST /stores/s1/messaging/conversations/cvs_1/refs',
      'DELETE /stores/s1/messaging/conversations/cvs_1/refs/order%3A9',
      'GET /stores/s1/messaging/conversations/cvs_1/timeline',
      'GET /stores/s1/messaging/conversations/cvs_1/messages',
      'GET /stores/s1/messaging/conversations/cvs_1/activity',
      'POST /stores/s1/messaging/conversations/cvs_1/read',
      'POST /stores/s1/messaging/conversations/cvs_1/typing',
    ])
    assert.deepEqual(calls[0].params, { status: 'open', group_by: 'assignee' })
    assert.deepEqual(calls[2].body, { assignee: 'user:7', labels_add: ['vip'], revision: 3 })
    assert.equal(calls[3].headers['Idempotency-Key'], 'key-12345678')
    assert.deepEqual(calls[5].params, { include: 'messages,notes', limit: 10 })
    assert.deepEqual(calls[7].params, { kind: 'assigned,labels_changed' })
    assert.deepEqual(calls[8].body, { up_to: 'mmsg_5' })
  })

  test('delete and presence routes', async ({ assert }) => {
    const { feeef, calls } = recorder({})
    const c = feeef.messaging.conversations
    await c.deleteMessage('s1', 'cvs_1', 'mmsg_1')
    await c.deleteMessage('s1', 'cvs_1', 'mmsg_1', { everyone: true })
    await c.presence('s1', 'cvs_1')
    const thread = '/stores/s1/messaging/conversations/cvs_1'
    assert.deepEqual(
      calls.map((call) => [call.method, call.url, call.params]),
      [
        ['DELETE', `${thread}/messages/mmsg_1`, { for: 'me' }],
        ['DELETE', `${thread}/messages/mmsg_1`, { for: 'everyone' }],
        ['GET', `${thread}/presence`, undefined],
      ]
    )
  })

  test('send posts the reply as given; the SDK never adds an actor', async ({ assert }) => {
    const { feeef, calls } = recorder({ id: 'mmsg_1' })
    await feeef.messaging.conversations.send(
      's1',
      'cvs_1',
      { content: { type: 'text', text: 'hi' }, refs: ['order:9'], reply_to: 'mmsg_0' },
      { idempotencyKey: 'send-12345678' }
    )
    assert.equal(calls[0].url, '/stores/s1/messaging/conversations/cvs_1/messages')
    assert.deepEqual(calls[0].body, {
      content: { type: 'text', text: 'hi' },
      refs: ['order:9'],
      reply_to: 'mmsg_0',
    })
    assert.equal(calls[0].headers['Idempotency-Key'], 'send-12345678')
  })
})

test.group('ff.messaging notes, contacts, messages, batch', () => {
  test('notes', async ({ assert }) => {
    const { feeef, calls } = recorder({})
    await feeef.messaging.notes.list('s1', 'cvs_1', { limit: 5 })
    await feeef.messaging.notes.create('s1', 'cvs_1', { body: 'call', mentions: ['user:2'] })
    await feeef.messaging.notes.update('s1', 'cvs_1', 'mnote_1', { body: 'x', revision: 1 })
    await feeef.messaging.notes.delete('s1', 'cvs_1', 'mnote_1')
    assert.deepEqual(
      calls.map((call) => `${call.method} ${call.url}`),
      [
        'GET /stores/s1/messaging/conversations/cvs_1/notes',
        'POST /stores/s1/messaging/conversations/cvs_1/notes',
        'PATCH /stores/s1/messaging/conversations/cvs_1/notes/mnote_1',
        'DELETE /stores/s1/messaging/conversations/cvs_1/notes/mnote_1',
      ]
    )
    assert.deepEqual(calls[1].body, { body: 'call', mentions: ['user:2'] })
  })

  test('contacts', async ({ assert }) => {
    const { feeef, calls } = recorder({})
    const c = feeef.messaging.contacts
    await c.list('s1', { phone: '0555123456', ref: ['order:1', 'order:2'] })
    await c.get('s1', 'ctc_1')
    await c.update('s1', 'ctc_1', { name: 'Karim' })
    await c.setConsent('s1', 'ctc_1', { purpose: 'marketing', channel: 'sms', state: 'opted_in' })
    await c.addRefs('s1', 'ctc_1', ['order:1'])
    await c.removeRef('s1', 'ctc_1', 'order:1')
    assert.deepEqual(
      calls.map((call) => `${call.method} ${call.url}`),
      [
        'GET /stores/s1/messaging/contacts',
        'GET /stores/s1/messaging/contacts/ctc_1',
        'PATCH /stores/s1/messaging/contacts/ctc_1',
        'POST /stores/s1/messaging/contacts/ctc_1/consent',
        'POST /stores/s1/messaging/contacts/ctc_1/refs',
        'DELETE /stores/s1/messaging/contacts/ctc_1/refs/order%3A1',
      ]
    )
    assert.deepEqual(calls[0].params, { phone: '0555123456', ref: 'order:1,order:2' })
    assert.deepEqual(calls[3].body, { purpose: 'marketing', channel: 'sms', state: 'opted_in' })
  })

  test('message history by order and batch sends', async ({ assert }) => {
    const { feeef, calls } = recorder({})
    await feeef.messaging.messages.list('s1', { ref: 'order:9', direction: 'outbound' })
    await feeef.messaging.batch.send('s1', {
      items: [{ to: '0555123456', content: { type: 'text', text: 'x' }, refs: ['order:9'] }],
    })
    assert.equal(calls[0].url, '/stores/s1/messaging/messages')
    assert.deepEqual(calls[0].params, { ref: 'order:9', direction: 'outbound' })
    assert.equal(calls[1].method, 'POST')
    assert.equal(calls[1].url, '/stores/s1/messaging/messages/batch')
  })

  test('check sends nothing; merge folds a contact into another', async ({ assert }) => {
    const { feeef, calls } = recorder({ object: 'messaging.message_check', ok: true, results: [] })
    const body = { account: 'snd_1', to: '0555123456', content: { type: 'text', text: 'x' } }
    const check = await feeef.messaging.messages.check('s1', body)
    assert.isTrue(check.ok)
    await feeef.messaging.contacts.merge('s1', 'ctc_1', 'ctc_2', {
      idempotencyKey: 'merge-12345678',
    })
    assert.equal(calls[0].method, 'POST')
    assert.equal(calls[0].url, '/stores/s1/messaging/messages/check')
    assert.deepEqual(calls[0].body, body)
    assert.equal(calls[1].url, '/stores/s1/messaging/contacts/ctc_1/merge')
    assert.deepEqual(calls[1].body, { into: 'ctc_2' })
    assert.equal(calls[1].headers['Idempotency-Key'], 'merge-12345678')
  })
})

test.group('ff.messaging.live', () => {
  test('subscribes to the store inbox channel and passes only well-formed hints', async ({
    assert,
  }) => {
    let handler: (message: unknown) => void = () => {}
    const state = { channel: '', created: 0, deleted: 0 }
    const transmit = {
      subscription: (channel: string) => {
        state.channel = channel
        return {
          onMessage: (fn: (message: unknown) => void) => (handler = fn),
          create: async () => void state.created++,
          delete: async () => void state.deleted++,
        }
      },
    }
    const { feeef } = recorder()
    const events: unknown[] = []
    const live = await feeef.messaging.live(transmit as never, 's1', (e) => events.push(e))
    assert.equal(state.channel, inboxChannel('s1'))
    assert.equal(state.channel, 'stores/s1/inbox')
    assert.equal(state.created, 1)

    handler({
      event: 'updated',
      data: { type: 'conversation.assigned', id: 'cvs_1', revision: 4, updatedAt: 'now' },
    })
    handler({ event: 'updated', data: { type: 7 } })
    handler(null)
    assert.deepEqual(events, [
      { type: 'conversation.assigned', id: 'cvs_1', revision: 4, updatedAt: 'now' },
    ])
    await live.stop()
    assert.equal(state.deleted, 1)
  })
})

test.group('inbox scopes', () => {
  test('the scope catalog has inbox and inbox.read', ({ assert }) => {
    assert.includeMembers([...MEMBER_SCOPES], ['inbox', 'inbox.read'])
  })
})

test.group('ff.messaging.spend', () => {
  test('prices, spend and the cap use the store routes; the cap has no applies_to', async ({
    assert,
  }) => {
    const { feeef, calls } = recorder({ object: 'list', data: [{ unit_micros: '1000' }] })
    assert.deepEqual(await feeef.messaging.spend.prices('s1', 'DZ'), [{ unit_micros: '1000' }])
    await feeef.messaging.spend.get('s1', 7)
    await feeef.messaging.spend.get('s1')
    await feeef.messaging.spend.setCap('s1', {
      daily_cap_micros: '5000000',
      verifications_bypass_cap: true,
    })
    await feeef.messaging.spend.setCap('s1', { daily_cap_micros: null })
    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'GET /stores/s1/messaging/prices',
        'GET /stores/s1/messaging/spend',
        'GET /stores/s1/messaging/spend',
        'PUT /stores/s1/messaging/spend/cap',
        'PUT /stores/s1/messaging/spend/cap',
      ]
    )
    assert.deepEqual(calls[0]!.params, { country: 'DZ' })
    assert.deepEqual(calls[1]!.params, { days: 7 })
    assert.deepEqual(calls[2]!.params, {})
    assert.deepEqual(calls[3]!.body, {
      daily_cap_micros: '5000000',
      verifications_bypass_cap: true,
    })
    assert.deepEqual(calls[4]!.body, { daily_cap_micros: null })
  })

  test('contact search sends q', async ({ assert }) => {
    const { feeef, calls } = recorder()
    await feeef.messaging.contacts.list('s1', { q: '0555' })
    assert.deepEqual(calls[0]!.params, { q: '0555' })
  })
})

test.group('ff.messaging.accounts', () => {
  test('list reads accounts and the kinds that can be added', async ({ assert }) => {
    const { feeef, calls } = recorder({
      data: [{ id: 'acc_1', kind: 'whatsapp_qr', owner: 'project', fix: 'rescan' }],
      connect: [{ kind: 'whatsapp_business', via: ['facebook', 'token'] }],
    })
    const accounts = await feeef.messaging.accounts.list('s1')
    assert.equal(calls[0].method, 'GET')
    assert.equal(calls[0].url, '/stores/s1/messaging/accounts')
    assert.equal(accounts.data[0].fix, 'rescan')
    assert.deepEqual(accounts.connect[0].via, ['facebook', 'token'])
  })

  test('connect posts one tagged body per kind and returns the pairing of a QR number', async ({
    assert,
  }) => {
    const { feeef, calls } = recorder({
      data: { id: 'acc_qr', kind: 'whatsapp_qr' },
      pairing: { state: 'pairing', qr: '2@qr' },
    })
    const out = await feeef.messaging.accounts.connect(
      's1',
      CreateAccount.whatsappQr({ name: 'Shop' })
    )
    assert.equal(calls[0].method, 'POST')
    assert.equal(calls[0].url, '/stores/s1/messaging/accounts')
    assert.deepEqual(calls[0].body, { kind: 'whatsapp_qr', name: 'Shop' })
    assert.equal(out.account.id, 'acc_qr')
    assert.equal(out.pairing?.qr, '2@qr')

    const plain = recorder({ data: { id: 'acc_tg', kind: 'telegram_bot' } })
    const tg = await plain.feeef.messaging.accounts.connect(
      's1',
      CreateAccount.telegramBot({ botToken: '123:abc' })
    )
    assert.deepEqual(plain.calls[0].body, { kind: 'telegram_bot', bot_token: '123:abc' })
    assert.isNull(tg.pairing)

    assert.deepEqual(
      CreateAccount.whatsappBusinessToken({
        phoneNumberId: '1',
        wabaId: '2',
        accessToken: 't',
        appSecret: 's',
      }),
      {
        kind: 'whatsapp_business',
        via: 'token',
        phone_number_id: '1',
        waba_id: '2',
        access_token: 't',
        app_secret: 's',
      }
    )
    assert.deepEqual(CreateAccount.whatsappBusinessFacebook({ code: 'c' }), {
      kind: 'whatsapp_business',
      via: 'facebook',
      code: 'c',
    })
    assert.deepEqual(CreateAccount.sms({ accountSid: 'AC', authToken: 't', from: 'SHOP' }), {
      kind: 'sms',
      account_sid: 'AC',
      auth_token: 't',
      from: 'SHOP',
    })
  })

  test('delete, pairing, sync-templates and signup hit their routes', async ({ assert }) => {
    const { feeef, calls } = recorder({ data: { state: 'pairing', code: 'ABCD1234' } })
    await feeef.messaging.accounts.delete('s1', 'acc_1')
    const pairing = await feeef.messaging.accounts.pairing('s1', 'acc_1', '+213 555 12 34 56')
    await feeef.messaging.accounts.syncTemplates('s1', 'acc_1')
    await feeef.messaging.accounts.whatsappSignup('s1')
    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'DELETE /stores/s1/messaging/accounts/acc_1',
        'GET /stores/s1/messaging/accounts/acc_1/pairing',
        'POST /stores/s1/messaging/accounts/acc_1/sync-templates',
        'POST /stores/s1/messaging/accounts/whatsapp-signup',
      ]
    )
    assert.deepEqual(calls[1].params, { phone: '213555123456' })
    assert.equal(pairing.code, 'ABCD1234')
  })

  test('a Telegram user connects by QR and sends its password', async ({ assert }) => {
    const { feeef, calls } = recorder({
      data: { id: 'acc_tu', kind: 'telegram_user', capacity: { level: 'low', new_chats_left: 4 } },
      pairing: { state: 'password_needed', qr: null, password_hint: 'my dog' },
    })
    const out = await feeef.messaging.accounts.connect(
      's1',
      CreateAccount.telegramUser({ name: 'Me' })
    )
    assert.deepEqual(calls[0].body, { kind: 'telegram_user', name: 'Me' })
    assert.equal(out.account.capacity?.level, 'low')
    assert.equal(out.pairing?.state, 'password_needed')
    assert.equal(out.pairing?.password_hint, 'my dog')

    const done = await feeef.messaging.accounts.password('s1', 'acc_tu', 'secret')
    assert.equal(calls[1].method, 'POST')
    assert.equal(calls[1].url, '/stores/s1/messaging/accounts/acc_tu/password')
    assert.deepEqual(calls[1].body, { password: 'secret' })
    assert.equal((done as any).id, 'acc_tu') // the recorder answers one fixed body
  })
})

test.group('ff.messaging.accounts phone login', () => {
  test('a Telegram user asks for a code by phone number and sends it', async ({ assert }) => {
    const { feeef, calls } = recorder({ data: { state: 'code_needed', code_via: 'sms' } })
    const asked = await feeef.messaging.accounts.pairing('s1', 'acc_tu', '+213 770 00 00 01')
    assert.equal(asked.state, 'code_needed')
    assert.equal(asked.code_via, 'sms')
    assert.equal(calls[0].url, '/stores/s1/messaging/accounts/acc_tu/pairing')
    await feeef.messaging.accounts.code('s1', 'acc_tu', '12345')
    assert.equal(calls[1].method, 'POST')
    assert.equal(calls[1].url, '/stores/s1/messaging/accounts/acc_tu/code')
    assert.deepEqual(calls[1].body, { code: '12345' })
  })
})

test.group('ff.messaging.templates', () => {
  test('routes, filters and idempotency keys', async ({ assert }) => {
    const { feeef, calls } = recorder({ data: { id: 'm', status: 'queued' } })
    const t = feeef.messaging.templates
    await t.list('s1', { kind: 'message', account: 'acc_1', conversation: 'cvs_1', limit: 5 })
    await t.get('s1', 'mtp_1')
    await t.create('s1', {
      kind: 'sequence',
      name: 'welcome',
      parts: [{ type: 'text', text: 'Hi' }],
    })
    await t.submit('s1', 'mtp_1', { idempotencyKey: 'k1' })
    await t.update('s1', 'mtp_1', { parts: [{ type: 'text', text: 'Yo' }] })
    await t.delete('s1', 'mtp_1')
    await t.presets('s1', 'ar')
    await t.test('s1', { to: '0555', template: 'mtp_1', order: 'o1' })
    await feeef.messaging.variables('s1', { order: 'o1', locale: 'ar' })
    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'GET /stores/s1/messaging/templates',
        'GET /stores/s1/messaging/templates/mtp_1',
        'POST /stores/s1/messaging/templates',
        'POST /stores/s1/messaging/templates/mtp_1/submit',
        'PATCH /stores/s1/messaging/templates/mtp_1',
        'DELETE /stores/s1/messaging/templates/mtp_1',
        'GET /stores/s1/messaging/template-presets',
        'POST /stores/s1/messaging/test',
        'GET /stores/s1/messaging/variables',
      ]
    )
    assert.deepEqual(calls[0].params, {
      kind: 'message',
      account: 'acc_1',
      conversation: 'cvs_1',
      limit: 5,
    })
    assert.equal(calls[3].headers['Idempotency-Key'], 'k1')
    assert.deepEqual(calls[6].params, { locale: 'ar' })
    assert.deepEqual(calls[8].params, { order: 'o1', locale: 'ar' })
  })

  test('quick replies are read by position among all buttons', ({ assert }) => {
    assert.deepEqual(
      templateQuickReplies({
        provider_components: [
          {
            type: 'BUTTONS',
            buttons: [
              { type: 'URL', text: 'Track' },
              { type: 'QUICK_REPLY', text: 'Yes' },
              { type: 'QUICK_REPLY', text: 'No' },
            ],
          },
        ],
      }),
      [
        { id: 'q1', title: 'Yes' },
        { id: 'q2', title: 'No' },
      ]
    )
    assert.deepEqual(templateQuickReplies({ provider_components: null }), [])
  })
})

test('a stored whatsapp template reads back as editable content', ({ assert }) => {
  const template = {
    id: 'mtp_1',
    object: 'messaging.template',
    kind: 'whatsapp',
    scope: 'project',
    name: 'order_confirmation',
    category: 'utility',
    parts: [{ type: 'text', text: 'Hello {{customer_name}}.' }],
    variables: [
      { key: 'customer_name', slot: '1', example: 'Amine' },
      { key: 'tracking', slot: 'header_1', example: 'ECO1' },
    ],
    provider_components: [
      { type: 'HEADER', format: 'TEXT', text: 'Track {{1}}' },
      { type: 'FOOTER', text: 'Thanks' },
      {
        type: 'BUTTONS',
        buttons: [
          { type: 'QUICK_REPLY', text: 'Confirm' },
          {
            type: 'URL',
            text: 'Track',
            url: 'https://x.test/t/{{1}}',
            example: ['https://x.test/t/abc'],
          },
        ],
      },
    ],
    updated_at: '2026-12-19T10:00:00Z',
  } as MessagingTemplate
  assert.deepEqual(templateContent(template), {
    category: 'utility',
    header: { text: 'Track {{tracking}}' },
    body: 'Hello {{customer_name}}.',
    footer: 'Thanks',
    buttons: [
      { type: 'quick_reply', text: 'Confirm' },
      { type: 'url', text: 'Track', url: 'https://x.test/t/{{1}}', example: 'abc' },
    ],
    examples: { customer_name: 'Amine', tracking: 'ECO1' },
  })
})

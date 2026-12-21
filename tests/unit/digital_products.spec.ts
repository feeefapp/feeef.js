/**
 * Digital products SDK — request shapes of `ff.products` file + key pool methods (no network:
 * axios adapter; the storage PUT goes through a stubbed `fetch`). Protects the routes under
 * `stores/:id/products/:id`, that file ids travel in the URL (not the body), and the upload
 * order: signed URL → PUT → confirm.
 *
 * @see src/feeef/repositories/products.ts
 */
import { test } from '@japa/runner'
import axios from 'axios'
import { FeeeF } from '../../src/feeef/feeef.js'

function recorder(response: (url: string) => unknown) {
  const calls: { method: string; url: string; params?: unknown; body?: unknown }[] = []
  const client = axios.create({
    adapter: async (config) => {
      const url = String(config.url)
      calls.push({
        method: String(config.method).toUpperCase(),
        url,
        params: config.params,
        body:
          typeof config.data === 'string' && config.data ? JSON.parse(config.data) : config.data,
      })
      return { config, data: response(url), status: 200, statusText: 'OK', headers: {} }
    },
  })
  return {
    feeef: new FeeeF({ apiKey: 'fixture', baseURL: 'https://feeef.test/v1', client }),
    calls,
  }
}

const base = '/stores/s1/products/p1'

test.group('ProductRepository digital', () => {
  test('uploadDigitalFile asks a URL, PUTs the blob, then confirms', async ({ assert }) => {
    const { feeef, calls } = recorder((url) =>
      url.endsWith('/confirm')
        ? { digital: { files: [{ id: 'f1', name: 'a.zip', size: 3, mime: 'application/zip' }] } }
        : {
            id: 'f1',
            uploadUrl: 'https://r2.test/put',
            method: 'PUT',
            headers: { 'Content-Type': 'application/zip' },
          }
    )
    const puts: { url: string; init?: RequestInit }[] = []
    const realFetch = globalThis.fetch
    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      puts.push({ url, init })
      return new Response(null, { status: 200 })
    }) as typeof fetch
    try {
      const file = Object.assign(new Blob(['abc'], { type: 'application/zip' }), { name: 'a.zip' })
      const digital = await feeef.products.uploadDigitalFile('s1', 'p1', file)
      assert.equal(digital.files[0].id, 'f1')
    } finally {
      globalThis.fetch = realFetch
    }
    assert.deepEqual(calls[0], {
      method: 'POST',
      url: `${base}/digital/files`,
      params: undefined,
      body: { name: 'a.zip', size: 3, mime: 'application/zip' },
    })
    assert.equal(puts[0].url, 'https://r2.test/put')
    assert.equal(puts[0].init?.method, 'PUT')
    assert.deepEqual(calls[1], {
      method: 'POST',
      url: `${base}/digital/files/f1/confirm`,
      params: undefined,
      body: { name: 'a.zip', size: 3, mime: 'application/zip' },
    })
  })

  test('file download and delete routes', async ({ assert }) => {
    const { feeef, calls } = recorder(() => ({
      url: 'https://r2.test/get',
      digital: { files: [] },
    }))
    assert.equal(
      await feeef.products.digitalFileDownloadUrl('s1', 'p1', 'f1'),
      'https://r2.test/get'
    )
    await feeef.products.deleteDigitalFile('s1', 'p1', 'f1')
    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [`GET ${base}/digital/files/f1/download`, `DELETE ${base}/digital/files/f1`]
    )
  })

  test('key pool list, import and delete', async ({ assert }) => {
    const { feeef, calls } = recorder(() => ({ added: 2, skipped: 0 }))
    await feeef.products.listKeys('s1', 'p1', { state: 'available', page: 2 })
    const result = await feeef.products.importKeys('s1', 'p1', ['A', 'B'])
    await feeef.products.deleteKey('s1', 'p1', 'k1')
    assert.deepEqual(result, { added: 2, skipped: 0 })
    assert.deepEqual(calls[0], {
      method: 'GET',
      url: `${base}/keys`,
      params: { state: 'available', page: 2 },
      body: undefined,
    })
    assert.deepEqual(calls[1].body, { codes: ['A', 'B'] })
    assert.equal(`${calls[2].method} ${calls[2].url}`, `DELETE ${base}/keys/k1`)
  })
})

test.group('OrderRepository shopper payment', () => {
  test('methods, checkout with a return page, status', async ({ assert }) => {
    const { feeef, calls } = recorder((url) =>
      url.endsWith('/methods')
        ? { methods: [{ id: 'cloud', name: 'Online', type: 'online' }] }
        : { method: 'cloud', checkoutUrl: 'https://pay.test/s', depositId: 'd', sessionId: 's' }
    )
    const methods = await feeef.orders.paymentMethods('o1')
    const checkout = await feeef.orders.checkout('o1', {
      returnUrl: 'https://s.feeef.store/thanks',
    })
    await feeef.orders.paymentStatus('o1')
    assert.equal(methods[0].id, 'cloud')
    assert.equal(checkout.checkoutUrl, 'https://pay.test/s')
    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'GET /orders/o1/payment/methods',
        'POST /orders/o1/payment/checkout',
        'GET /orders/o1/payment/status',
      ]
    )
    assert.deepEqual(calls[1].body, { returnUrl: 'https://s.feeef.store/thanks' })
  })
})

test.group('OrderRepository digital delivery', () => {
  test('access view, merchant link, revoke, status with deposit', async ({ assert }) => {
    const { feeef, calls } = recorder(() => ({ items: [] }))
    await feeef.orders.digitalAccess('tok_1')
    await feeef.orders.digitalDelivery('s1', 'o1')
    await feeef.orders.revokeDigitalAccess('s1', 'o1')
    await feeef.orders.paymentStatus('o1', { deposit: 'dep_1' })
    await feeef.orders.resendDigitalEmail('s1', 'o1')
    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'GET /digital/access/tok_1',
        'GET /stores/s1/orders/o1/digital',
        'POST /stores/s1/orders/o1/digital/revoke',
        'GET /orders/o1/payment/status',
        'POST /stores/s1/orders/o1/digital/resend',
      ]
    )
    assert.deepEqual(calls[3].params, { deposit: 'dep_1' })
  })
})

test.group('StoreCloudPaymentsRepository deposit review', () => {
  test('list, approve, reject, ask for information', async ({ assert }) => {
    const { feeef, calls } = recorder(() => ({ canReview: true, data: [], nextCursor: null }))
    await feeef.storeCloudPayments.listDeposits('s1', { state: 'all' })
    await feeef.storeCloudPayments.approveDeposit('s1', 'd1', { basis: 'ccp_statement' })
    await feeef.storeCloudPayments.rejectDeposit('s1', 'd1', 'wrong amount')
    await feeef.storeCloudPayments.requestDepositInformation('s1', 'd1', 'full receipt')
    assert.deepEqual(
      calls.map((c) => `${c.method} ${c.url}`),
      [
        'GET /stores/s1/payments/deposits',
        'POST /stores/s1/payments/deposits/d1/approve',
        'POST /stores/s1/payments/deposits/d1/reject',
        'POST /stores/s1/payments/deposits/d1/request-information',
      ]
    )
    assert.deepEqual(calls[0].params, { state: 'all' })
    assert.deepEqual(calls[2].body, { reason: 'wrong amount' })
  })
})

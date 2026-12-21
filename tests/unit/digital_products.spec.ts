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

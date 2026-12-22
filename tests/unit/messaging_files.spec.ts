import { test } from '@japa/runner'
import axios, { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { MessagingRepository } from '../../src/feeef/repositories/messaging.js'

const PART = 4

/** A server that keeps the parts it got; `refuse` answers a status, or 0 for a cut connection. */
function server(size: number) {
  const parts = new Map<number, Uint8Array>()
  const calls: string[] = []
  const state = { refuse: (_: string): number | undefined => undefined }
  const missing = () =>
    Array.from({ length: Math.ceil(size / PART) }, (_, i) => i).filter((i) => !parts.has(i))
  const client = axios.create({
    adapter: async (config: InternalAxiosRequestConfig) => {
      const path = `${config.method!.toUpperCase()} ${config.url!.split('/messaging/')[1]}`
      calls.push(path)
      const answer = (status: number, data: unknown): AxiosResponse => ({
        status,
        data,
        statusText: '',
        headers: {},
        config,
      })
      const status = state.refuse(path)
      if (status !== undefined) {
        throw new AxiosError('no', undefined, config, null, status ? answer(status, {}) : undefined)
      }
      if (config.method === 'put') {
        const part = Number(path.split('/parts/')[1])
        parts.set(part, new Uint8Array(await (config.data as Blob).arrayBuffer()))
        return answer(204, null)
      }
      if (path.endsWith('/complete')) return answer(200, { id: 'med_1' })
      return answer(200, { id: 'mup_1', size, part_size: PART, missing: missing() })
    },
  })
  return {
    files: new MessagingRepository(client).files,
    calls,
    parts,
    state,
    puts: () => calls.filter((c) => c.startsWith('PUT')).length,
    file: () => [...parts.keys()].sort((a, b) => a - b).flatMap((i) => [...parts.get(i)!]),
  }
}

test.group('messaging files', () => {
  const bytes = Array.from({ length: 18 }, (_, i) => i)
  const file = new Blob([new Uint8Array(bytes)])
  const input = { kind: 'document' as const, filename: 'a.pdf' }

  test('every part is sent once and the file is completed', async ({ assert }) => {
    const s = server(bytes.length)
    const seen: number[] = []
    const stored = await s.files.send('s1', file, input, { onProgress: (p) => seen.push(p) }).run()
    assert.equal(stored.id, 'med_1')
    assert.deepEqual(s.file(), bytes)
    assert.equal(s.puts(), 5)
    assert.equal(seen[0], 0)
    assert.equal(seen.at(-1), 1)
  })

  test('a passing failure costs one part', async ({ assert }) => {
    const s = server(bytes.length)
    let cuts = 2
    s.state.refuse = (path) => (path.endsWith('/parts/2') && cuts-- > 0 ? 0 : undefined)
    await s.files.send('s1', file, input, { retryDelayMs: 0 }).run()
    assert.deepEqual(s.file(), bytes)
    assert.equal(s.puts(), 7)
  })

  test('after a failure, run again sends only the rest', async ({ assert }) => {
    const s = server(bytes.length)
    s.state.refuse = (path) => (path.endsWith('/parts/3') ? 500 : undefined)
    const sending = s.files.send('s1', file, input, { retryDelayMs: 0 })
    await assert.rejects(() => sending.run())
    const had = s.parts.size
    s.state.refuse = () => undefined
    s.calls.length = 0
    await sending.run()
    assert.deepEqual(s.file(), bytes)
    assert.equal(s.calls[0], 'GET uploads/mup_1')
    assert.equal(s.puts(), 5 - had)
  })

  test('a refusal is not retried; cancel forgets the upload', async ({ assert }) => {
    const s = server(bytes.length)
    s.state.refuse = (path) => (path.endsWith('/complete') ? 422 : undefined)
    const sending = s.files.send('s1', file, input, { retryDelayMs: 0 })
    await assert.rejects(() => sending.run())
    assert.lengthOf(
      s.calls.filter((c) => c.endsWith('/complete')),
      1
    )
    await sending.cancel()
    assert.equal(s.calls.at(-1), 'DELETE uploads/mup_1')
    await assert.rejects(() => sending.run())
  })
})

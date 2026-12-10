/**
 * Finance investors SDK — request shapes sent by `ff.finance` (no network: axios adapter).
 * Protects: investor tags on transfers and wallet flow, reassign, and summary unwrapping.
 */
import { test } from '@japa/runner'
import axios from 'axios'
import { FeeeF } from '../../src/feeef/feeef.js'

function recorder(response: unknown = { data: {} }) {
  const calls: { method: string; url: string; params?: unknown; body?: unknown }[] = []
  const client = axios.create({
    adapter: async (config) => {
      calls.push({
        method: String(config.method).toUpperCase(),
        url: String(config.url),
        params: config.params,
        body:
          typeof config.data === 'string' && config.data ? JSON.parse(config.data) : config.data,
      })
      return { config, data: response, status: 200, statusText: 'OK', headers: {} }
    },
  })
  const feeef = new FeeeF({ apiKey: 'fixture', baseURL: 'https://feeef.test/v1', client })
  return { feeef, calls }
}

test.group('ff.finance — investors', () => {
  test('summary unwraps data and sends the project', async ({ assert }) => {
    const { feeef, calls } = recorder({
      data: { investors: [], totals: { capitalIn: 540000, profitTaken: 40000, shareTotal: 100 } },
    })
    const summary = await feeef.finance.investors.summary({ projectId: 'p1' })
    assert.equal(calls[0].url, '/finance/investors/summary')
    assert.deepEqual(calls[0].params, { projectId: 'p1' })
    assert.equal(summary.totals.capitalIn, 540000)
  })

  test('an investor withdrawal carries the investor and the kind', async ({ assert }) => {
    const { feeef, calls } = recorder({ id: 't1' })
    await feeef.finance.transfers.create({
      projectId: 'p1',
      type: 'withdraw',
      amount: 40000,
      fromAccountId: 'w1',
      investorId: 'i2',
      equityKind: 'profit_payout',
    })
    assert.equal(calls[0].method, 'POST')
    assert.equal(calls[0].url, '/finance/transfers')
    assert.deepEqual(calls[0].body, {
      projectId: 'p1',
      type: 'withdraw',
      amount: 40000,
      fromAccountId: 'w1',
      investorId: 'i2',
      equityKind: 'profit_payout',
    })
  })

  test('reassign posts to the row and a null investor clears the tag', async ({ assert }) => {
    const { feeef, calls } = recorder({ id: 't9' })
    await feeef.finance.transfers.reassign({ projectId: 'p1', id: 't1', investorId: null })
    assert.equal(calls[0].url, '/finance/transfers/t1/reassign')
    assert.deepEqual(calls[0].body, { projectId: 'p1', investorId: null })
  })

  test('wallet flow out with an investor unwraps the result', async ({ assert }) => {
    const { feeef, calls } = recorder({
      data: {
        id: 't2',
        kind: 'out',
        type: 'withdraw',
        amount: 460000,
        investorId: 'i2',
        equityKind: 'capital_return',
      },
    })
    const result = await feeef.finance.walletFlow({
      projectId: 'p1',
      financialAccountId: 'w1',
      kind: 'out',
      amount: 460000,
      investorId: 'i2',
      equityKind: 'capital_return',
    })
    assert.equal(calls[0].url, '/finance/wallets/flow')
    assert.equal(result.type, 'withdraw')
    assert.equal(result.equityKind, 'capital_return')
  })
})

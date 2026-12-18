import { test } from '@japa/runner'
import axios, { type AxiosAdapter } from 'axios'
import { UserRepository } from '../../src/feeef/repositories/users.js'

/** `/users/auth` as the API answers it: the token's metadata, never its secret. */
const meAdapter: AxiosAdapter = async (config) => ({
  data: {
    user: { id: 'u1', name: 'Fresh', wallet: { balance: 500, currency: 'DZD' } },
    token: { type: 'bearer', abilities: ['*'], expiresAt: null },
  },
  status: 200,
  statusText: 'OK',
  headers: {},
  config,
})

test.group('UserRepository.me', () => {
  test('keeps the bearer token when /users/auth returns only token metadata', async ({
    assert,
  }) => {
    const client = axios.create({ adapter: meAdapter })
    const users = new UserRepository(client)
    ;(users as unknown as { auth: unknown }).auth = {
      user: { id: 'u1', name: 'Old' },
      token: { type: 'bearer', token: 'oat_secret' },
    }

    const auth = await users.me()

    assert.equal(auth.user.name, 'Fresh')
    assert.equal(auth.token.token, 'oat_secret')
    assert.equal(client.defaults.headers.common['Authorization'], 'Bearer oat_secret')
  })
})

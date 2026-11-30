import pg from 'pg'

function readNonce() {
  const nonce = process.env.LQ_TEST_NONCE
  if (!/^[a-f0-9]{32}$/.test(nonce ?? '')) throw new Error('Missing disposable test nonce')
  return nonce
}

function loopbackUrl(value, protocol) {
  const url = new URL(value ?? '')
  if (url.protocol !== protocol || url.hostname !== '127.0.0.1' || Number(url.port) < 40000 ||
      Number(url.port) > 65535 || url.hash) {
    throw new Error('Live tests require a dedicated high-port loopback target')
  }
  return url
}

export function testApiBase() {
  readNonce()
  const url = loopbackUrl(process.env.LQ_TEST_API, 'http:')
  if (url.pathname !== '/api/v1' || url.username || url.password || url.search) {
    throw new Error('Unexpected disposable API URL')
  }
  return url.href
}

export async function openVerifiedTestDatabase() {
  const nonce = readNonce()
  const url = loopbackUrl(process.env.DATABASE_URL, 'postgresql:')
  if (!/^\/int01b_[a-f0-9]{8}$/.test(url.pathname) || url.search) {
    throw new Error('Unexpected disposable database name or options')
  }
  const client = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 2500 })
  try {
    await client.connect()
    const { rows } = await client.query('SELECT current_database() AS db, nonce FROM test_guard.identity')
    if (rows.length !== 1 || rows[0].db !== url.pathname.slice(1) || rows[0].nonce !== nonce) {
      throw new Error('Disposable database identity mismatch')
    }
    return client
  } catch (error) {
    await client.end().catch(() => {})
    throw error
  }
}

export async function assertLiveIsolation() {
  const nonce = readNonce()
  const response = await fetch(testApiBase() + '/__test_identity', {
    headers: { 'x-lq-test-nonce': nonce },
    redirect: 'error',
    signal: AbortSignal.timeout(5000)
  })
  if (!response.ok) throw new Error('Backend disposable identity proof rejected')
  const proof = await response.json()
  if (proof.nonce !== nonce || proof.database !== new URL(process.env.DATABASE_URL ?? '').pathname.slice(1)) {
    throw new Error('Backend disposable identity mismatch')
  }
  const client = await openVerifiedTestDatabase()
  await client.end()
}

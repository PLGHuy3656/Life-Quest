import { verifyLiveIsolation } from './isolation'

export default async function globalSetup() {
  await verifyLiveIsolation()
  const nonce = process.env.LQ_TEST_NONCE
  const response = await fetch('http://127.0.0.1:5175/api/v1/__test_identity', {
    headers: { 'x-lq-test-nonce': nonce! },
    redirect: 'error',
    signal: AbortSignal.timeout(5000)
  })
  if (!response.ok) throw new Error('Browser proxy did not reach disposable backend')
  const proof = await response.json()
  if (proof.nonce !== nonce || proof.database !== new URL(process.env.DATABASE_URL!).pathname.slice(1)) {
    throw new Error('Browser proxy disposable identity mismatch')
  }
}

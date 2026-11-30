import express from 'express'
import { openVerifiedTestDatabase, testApiBase } from './liveIsolation.mjs'

const url = new URL(testApiBase())
const initialCheck = await openVerifiedTestDatabase()
const database = (await initialCheck.query('SELECT current_database() AS name')).rows[0].name
await initialCheck.end()
const { default: app } = await import('../../build/src/app.js')
const server = express()

server.get('/api/v1/__test_identity', async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (req.get('x-lq-test-nonce') !== process.env.LQ_TEST_NONCE) return res.sendStatus(403)
  const client = await openVerifiedTestDatabase()
  await client.end()
  return res.json({ nonce: process.env.LQ_TEST_NONCE, database })
})

server.use(app)
server.listen(Number(url.port), '127.0.0.1', () => console.log('Disposable LifeQuest API ready'))

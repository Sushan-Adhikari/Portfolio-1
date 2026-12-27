// A pretend phone with its push service. It opens notifications with Node's own crypto, not with the code under test.
import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from 'node:crypto'
import { createServer } from 'node:http'

export async function startPhone() {
  const keys = createECDH('prime256v1'), open = keys.generateKeys(), auth = randomBytes(16), got = []
  let status = 201
  const server = createServer(async (request, response) => {
    const parts = []; for await (const c of request) parts.push(c)
    const body = Buffer.concat(parts), salt = body.subarray(0, 16), theirs = body.subarray(21, 21 + body[20])
    const secret = hkdfSync('sha256', keys.computeSecret(theirs), auth, Buffer.concat([Buffer.from('WebPush: info\0'), open, theirs]), 32)
    const opener = createDecipheriv('aes-128-gcm', Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: aes128gcm\0', 16)), Buffer.from(hkdfSync('sha256', secret, salt, 'Content-Encoding: nonce\0', 12)))
    opener.setAuthTag(body.subarray(-16))
    const text = Buffer.concat([opener.update(body.subarray(21 + body[20], -16)), opener.final()])
    const [, token, key] = request.headers.authorization.match(/^vapid t=(.+), k=(.+)$/), [head, said, signature] = token.split('.'), raw = Buffer.from(key, 'base64url')
    const jwk = createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') } })
    const signed = verify('sha256', Buffer.from(`${head}.${said}`), { key: jwk, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'))
    got.push({ ...JSON.parse(text.subarray(0, text.lastIndexOf(2)).toString()), signed, key, claims: JSON.parse(Buffer.from(said, 'base64url')) })
    response.writeHead(status).end()
  })
  await new Promise((done) => server.listen(0, '127.0.0.1', done))
  return { address: { endpoint: `http://127.0.0.1:${server.address().port}/me`, keys: { p256dh: open.toString('base64url'), auth: auth.toString('base64url') } }, got, leave: () => { status = 410 }, stop: () => { server.closeAllConnections(); server.close() } }
}

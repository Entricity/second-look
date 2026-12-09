// Offline check of /.well-known/assetlinks.json against the rules Solana Mobile's Digital Asset Links verifier applies
// (github.com/solana-mobile/digital-asset-links-android): status 200, a content type of exactly "application/json"
// (anything else, even with "; charset=utf-8", makes it give up), the handle_all_urls relation, the app's package
// name and colon-separated upper-case SHA-256 fingerprints.
// Run: npm --prefix proxy run test:assetlinks
import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'

import handler from '../api/assetlinks'

const FINGERPRINT = /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/

let failed = 0
function check(name: string, ok: boolean, detail: string) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${detail}`)
  if (!ok) failed++
}

const req = new IncomingMessage(new Socket())
req.method = 'GET'
req.url = '/.well-known/assetlinks.json'
const res = new ServerResponse(req)
let body = ''
res.end = ((chunk?: unknown) => {
  if (typeof chunk === 'string') body = chunk
  return res
}) as typeof res.end

handler(req, res)

check('status', res.statusCode === 200, String(res.statusCode))
check(
  'content type is exactly application/json',
  res.getHeader('content-type') === 'application/json',
  String(res.getHeader('content-type')),
)
const statements = JSON.parse(body) as {
  relation: string[]
  target: { namespace: string; package_name: string; sha256_cert_fingerprints: string[] }
}[]
const app = statements.find((s) => s.target?.namespace === 'android_app')
check(
  'handle_all_urls relation',
  app?.relation.includes('delegate_permission/common.handle_all_urls') === true,
  JSON.stringify(app?.relation),
)
check('package name', app?.target.package_name === 'app.secondlook.mobile', String(app?.target.package_name))
check(
  'fingerprints are upper-case and colon-separated',
  (app?.target.sha256_cert_fingerprints.length ?? 0) > 0 &&
    app!.target.sha256_cert_fingerprints.every((f) => FINGERPRINT.test(f)),
  JSON.stringify(app?.target.sha256_cert_fingerprints),
)

if (failed) {
  console.log(`${failed} check(s) failed`)
  process.exit(1)
}
console.log('all assetlinks checks passed')

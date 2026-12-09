// GET /.well-known/assetlinks.json (rewritten here by vercel.json): ties this domain to the Android app, so a
// wallet can check that a Mobile Wallet Adapter request naming this domain really comes from Second Look.
// Solana Mobile's verifier (used by its wallets) needs the content type to be exactly "application/json", with no
// charset, and gives up after one second, so the file is cached at the edge for a day (a new deployment clears it).

import { guard, send, type Req, type Res } from '../lib/http'

// SHA-256 of the release signing certificate. It is public (every installed APK carries it). If you sign the app
// with your own key, set APP_CERT_SHA256 (several separated by commas).
const RELEASE_CERT_SHA256 =
  '9B:09:73:1D:D9:6A:E2:64:A3:5D:09:83:55:A0:A7:38:1B:BB:E0:49:0A:E5:ED:0C:C0:00:9C:50:1D:A2:97:4F'

export default function handler(req: Req, res: Res) {
  if (!guard(req, res)) return
  const fingerprints = (process.env.APP_CERT_SHA256?.trim() || RELEASE_CERT_SHA256)
    .split(',')
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean)
  send(
    res,
    200,
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: process.env.APP_PACKAGE?.trim() || 'app.secondlook.mobile',
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ],
    86400,
    'application/json',
  )
}

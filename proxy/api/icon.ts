// GET /icon.png (rewritten here by vercel.json): the icon wallets show when Second Look asks to connect.

import { APP_ICON_PNG_BASE64 } from '../lib/app-icon'
import { guard, type Req, type Res } from '../lib/http'

const png = Buffer.from(APP_ICON_PNG_BASE64, 'base64')

export default function handler(req: Req, res: Res) {
  if (!guard(req, res)) return
  res.statusCode = 200
  res.setHeader('content-type', 'image/png')
  res.setHeader('access-control-allow-origin', '*')
  res.setHeader('cache-control', 'public, max-age=86400, s-maxage=86400')
  res.end(png)
}

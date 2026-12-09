// Local stand-in for Vercel: serves api/*.ts on http://localhost:8787 (the Android emulator reaches it at 10.0.2.2:8787).
// Reads CG_API_KEY from proxy/.env.local if that file exists. Without a key it uses CoinGecko's keyless public API.
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'

import assetlinks from './api/assetlinks'
import health from './api/health'
import icon from './api/icon'
import token from './api/token'
import trending from './api/trending'
import wallet from './api/wallet'
import watch from './api/watch'

if (existsSync('.env.local')) {
  for (const line of readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
}

const routes: Record<string, (req: any, res: any) => unknown> = {
  '/.well-known/assetlinks.json': assetlinks,
  '/api/assetlinks': assetlinks,
  '/api/health': health,
  '/api/icon': icon,
  '/icon.png': icon,
  '/api/token': token,
  '/api/trending': trending,
  '/api/wallet': wallet,
  '/api/watch': watch,
}

// Acts like Vercel's CDN: a 200 with `s-maxage=N` is served from memory for N seconds.
// Without it, local testing burns through the public API's limit of about 30 calls a minute.
const cache = new Map<string, { body: string; expires: number; headers: Record<string, string> }>()

const port = Number(process.env.PORT?.trim() || 8787)
createServer(async (req, res) => {
  const url = req.url ?? '/'
  const path = url.split('?')[0]
  const route = routes[path]
  const started = Date.now()
  if (!route) {
    res.statusCode = 404
    res.end('not found')
    return
  }
  const hit = req.method === 'GET' ? cache.get(url) : undefined
  if (hit && hit.expires > Date.now()) {
    res.statusCode = 200
    for (const [k, v] of Object.entries(hit.headers)) res.setHeader(k, v)
    res.end(hit.body)
    console.log(`${new Date().toISOString()} ${req.method} ${url} -> 200 (cached)`)
    return
  }
  const end = res.end.bind(res)
  ;(res as any).end = (chunk?: any, ...rest: any[]) => {
    const maxAge = /s-maxage=(\d+)/.exec(String(res.getHeader('cache-control') ?? ''))
    if (req.method === 'GET' && res.statusCode === 200 && maxAge && typeof chunk === 'string') {
      const headers: Record<string, string> = {}
      for (const k of ['content-type', 'access-control-allow-origin', 'cache-control']) {
        const v = res.getHeader(k)
        if (v !== undefined) headers[k] = String(v)
      }
      cache.set(url, { body: chunk, expires: Date.now() + Number(maxAge[1]) * 1000, headers })
    }
    return end(chunk, ...rest)
  }
  await route(req, res)
  console.log(`${new Date().toISOString()} ${req.method} ${url} -> ${res.statusCode} in ${Date.now() - started} ms`)
}).listen(port, () =>
  console.log(`Second Look proxy on http://localhost:${port} (key: ${process.env.CG_API_KEY ? 'set' : 'none, using public API'})`),
)

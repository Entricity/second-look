// Copies src/shared (used by the app) into proxy/lib/shared (used by the server), so both score tokens the same way.
// Edit the files in src/shared, then run: npm run sync-shared
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const from = 'src/shared'
const to = 'proxy/lib/shared'
rmSync(to, { force: true, recursive: true })
mkdirSync(to, { recursive: true })
for (const name of readdirSync(from)) {
  if (!name.endsWith('.ts')) continue
  const body = readFileSync(join(from, name), 'utf8')
  writeFileSync(join(to, name), `// GENERATED from src/shared/${name} by scripts/sync-shared.mjs. Do not edit here.\n${body}`)
}
console.log(`Copied ${from} -> ${to}`)

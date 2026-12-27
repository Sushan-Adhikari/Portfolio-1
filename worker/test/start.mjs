// Starts the real server on this computer, in Cloudflare's own runtime. Nothing here may use an account, so the model is left out.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const servers = []
export async function start(port, vars) {
  const folder = mkdtempSync(join(tmpdir(), 'portfolio-')), all = Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])
  const child = spawn('npx', ['wrangler', 'dev', '--local', '--port', String(port), '--ip', '127.0.0.1', '--inspector-port', '0', '--persist-to', folder, ...all], { cwd: new URL('..', import.meta.url), env: { ...process.env, CI: '1', CLOUDFLARE_API_TOKEN: 'none', CLOUDFLARE_ACCOUNT_ID: 'none', WRANGLER_SEND_METRICS: 'false' }, detached: true })
  let log = ''; for (const s of [child.stdout, child.stderr]) s.on('data', (d) => { log += d })
  servers.push({ child, folder })
  const base = `http://127.0.0.1:${port}`
  for (let i = 0; i < 160; i++) { try { if ((await fetch(base)).ok) return base } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 250)) }
  throw new Error(`the server did not start\n${log}`)
}
export const stopAll = () => Promise.all(servers.map(async ({ child, folder }) => { await new Promise((done) => { child.on('exit', done); process.kill(-child.pid, 'SIGINT') }); rmSync(folder, { recursive: true, force: true }) }))

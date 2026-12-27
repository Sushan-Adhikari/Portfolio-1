// Publishes changes from the panel as a commit. GitHub then tests, builds and publishes the site as always.
import { problems, placeName } from '../../src/data/schema.js'

const CONTENT = 'src/data/content.json'
const PICTURE = /^public\/img\/projects\/[a-z0-9]+(-[a-z0-9]+)*-640\.(webp|jpg)$/, CV = 'public/Sushan_Adhikari_CV.pdf'

async function ask(env, path, body, method = body ? 'POST' : 'GET') {
  const base = env.GITHUB_API ?? 'https://api.github.com'
  const reply = await fetch(`${base}/repos/${env.GITHUB_REPO}${path}`, { method, body: body && JSON.stringify(body), headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'portfolio-panel' } })
  const answer = await reply.json().catch(() => ({}))
  if (reply.ok) return answer
  console.error(`GitHub ${method} ${path.split('?')[0]}: ${reply.status} ${answer.message ?? ''}`)
  const why = reply.status === 401 ? 'GitHub does not accept the token any more. Make a new one and run: node setup.mjs editor' : reply.status === 403 || reply.status === 404 ? 'GitHub refused. The token needs read and write access to the contents of the portfolio.' : 'GitHub had a problem. Please try again.'
  throw Object.assign(new Error(why), { status: reply.status === 409 || reply.status === 422 ? 409 : 502, shown: true })
}
const decode = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, '')), (c) => c.charCodeAt(0)))

/** The text as it is on GitHub now, or as it was after the commit `at`. */
export async function readContent(env, at) {
  const file = await ask(env, `/contents/${CONTENT}?ref=${at ?? 'main'}`)
  return { content: JSON.parse(decode(file.content)), version: file.sha }
}
export async function history(env) {
  const commits = await ask(env, `/commits?path=${CONTENT}&sha=main&per_page=15`)
  return commits.map((c) => ({ id: c.sha, at: Date.parse(c.commit.committer.date), message: c.commit.message.split('\n')[0] }))
}

/** What is wrong with the files that come with a change, or ''. */
export function badFile({ path, data } = {}) {
  if (typeof data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return 'A file could not be read.'
  const start = atob(data.slice(0, 24))
  if (path === CV) return !start.startsWith('%PDF-') ? 'The CV has to be a PDF.' : data.length > 7_000_000 ? 'The CV is larger than 5 MB.' : ''
  if (!PICTURE.test(path ?? '')) return 'A file has a name that is not allowed.'
  const right = path.endsWith('.webp') ? start.startsWith('RIFF') && start.slice(8, 12) === 'WEBP' : start.startsWith('\xff\xd8\xff')
  return !right ? 'A picture has the wrong format.' : data.length > 900_000 ? 'A picture is too large.' : ''
}

/** Checks everything and makes one commit. Returns { commit } or throws an error that can be shown. */
export async function publish(env, { content, version, files = [], note }) {
  const refuse = (message, status = 400) => { throw Object.assign(new Error(message), { status, shown: true }) }
  const [first] = problems(content)
  if (first) refuse(`${placeName(content ?? {}, first.at) || 'The text'} ${first.message}.`)
  if (!Array.isArray(files) || files.length > 8) refuse('That are too many files at once.')
  for (const f of files) { const bad = badFile(f); if (bad) refuse(bad) }

  const head = (await ask(env, '/git/ref/heads/main')).object.sha
  const now = await ask(env, `/contents/${CONTENT}?ref=${head}`)
  if (now.sha !== version) refuse('The text was changed somewhere else in the meantime. Load it again before you publish.', 409)
  const tree = [{ path: CONTENT, mode: '100644', type: 'blob', content: `${JSON.stringify(content, null, 2)}\n` }]
  for (const f of files) tree.push({ path: f.path, mode: '100644', type: 'blob', sha: (await ask(env, '/git/blobs', { content: f.data, encoding: 'base64' })).sha })
  const base = (await ask(env, `/git/commits/${head}`)).tree.sha
  const made = await ask(env, '/git/trees', { base_tree: base, tree })
  if (made.sha === base) refuse('Nothing has changed.')
  const message = String(note ?? '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Edit the text of the site'
  const commit = await ask(env, '/git/commits', { message, tree: made.sha, parents: [head] })
  await ask(env, '/git/refs/heads/main', { sha: commit.sha, force: false }, 'PATCH')
  return { commit: commit.sha }
}

/** "waiting", "running", "live" or "failed". The newest run counts, because it replaces the ones before. */
export async function progress(env, commit) {
  const { workflow_runs: runs = [] } = await ask(env, `/actions/runs?head_sha=${commit}&per_page=5`)
  const run = runs.find((r) => /deploy-pages/.test(r.path)) ?? runs[0]
  if (!run) return { state: 'waiting' }
  return { state: run.status !== 'completed' ? 'running' : run.conclusion === 'success' ? 'live' : run.conclusion === 'cancelled' ? 'replaced' : 'failed', page: run.html_url }
}

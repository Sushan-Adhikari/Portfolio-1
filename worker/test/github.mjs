// A pretend GitHub with one repository, as far as the panel uses it.
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'

const sha = (x) => createHash('sha1').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex')
export async function startGitHub(token, repo, first, port = 0) {
  const blobs = new Map(), trees = new Map(), commits = new Map(), log = []
  const blob = (text) => { const id = sha(text); blobs.set(id, text); return id }
  const commit = (message, files, parent) => { const tree = sha(files); trees.set(tree, files); const id = sha([message, tree, parent, log.length]); commits.set(id, { message, tree, parent, at: new Date().toISOString() }); return id }
  let main = commit('First', { 'src/data/content.json': blob(first) }, null); log.push(main)
  const state = { run: null, get main() { return main }, files: () => Object.fromEntries(Object.entries(trees.get(commits.get(main).tree)).map(([k, v]) => [k, blobs.get(v)])), log, commits }
  const server = createServer(async (request, response) => {
    let body = ''; for await (const c of request) body += c
    body = body ? JSON.parse(body) : null
    const url = new URL(request.url, 'http://x'), send = (code, value) => { response.writeHead(code, { 'Content-Type': 'application/json' }); response.end(JSON.stringify(value)) }
    if (request.headers.authorization !== `Bearer ${token}`) return send(401, { message: 'Bad credentials' })
    const path = url.pathname.replace(`/repos/${repo}`, ''), at = (r) => (r === 'main' || !r ? main : r)
    if (path === '/git/ref/heads/main') return send(200, { object: { sha: main } })
    if (path === '/contents/src/data/content.json') { const id = trees.get(commits.get(at(url.searchParams.get('ref'))).tree)['src/data/content.json']; return send(200, { sha: id, content: Buffer.from(blobs.get(id)).toString('base64').replace(/(.{60})/g, '$1\n') }) }
    if (path === '/commits') return send(200, [...log].reverse().map((id) => ({ sha: id, commit: { message: commits.get(id).message, committer: { date: commits.get(id).at } } })))
    if (path === '/git/blobs') return send(201, { sha: blob(body.content) })
    if (path.startsWith('/git/commits/')) return send(200, { tree: { sha: commits.get(path.slice(13)).tree } })
    if (path === '/git/trees') { const files = { ...trees.get(body.base_tree) }; for (const f of body.tree) files[f.path] = f.sha ?? blob(f.content); const id = sha(files); trees.set(id, files); return send(201, { sha: id }) }
    if (path === '/git/commits') { const files = trees.get(body.tree); return send(201, { sha: commit(body.message, files, body.parents[0]) }) }
    if (path === '/git/refs/heads/main' && request.method === 'PATCH') { if (commits.get(body.sha).parent !== main) return send(422, { message: 'Update is not a fast forward' }); main = body.sha; log.push(main); return send(200, {}) }
    if (path === '/actions/runs') return send(200, { workflow_runs: state.run ? [{ path: '.github/workflows/deploy-pages.yml', html_url: 'https://github.com/x', ...state.run }] : [] })
    send(404, { message: 'Not Found' })
  })
  await new Promise((done) => server.listen(port, '127.0.0.1', done))
  return Object.assign(state, { url: `http://127.0.0.1:${server.address().port}`, stop: () => { server.closeAllConnections(); server.close() } })
}

import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, extname, isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = path => readFileSync(resolve(root, path), 'utf8')
const manifest = JSON.parse(read('package.json'))
const lock = JSON.parse(read('package-lock.json'))

function walk(directory) {
  return readdirSync(resolve(root, directory), { withFileTypes: true }).flatMap(entry => {
    const path = `${directory}/${entry.name}`
    return entry.isDirectory() ? walk(path) : [path]
  })
}

function localFile(from, link) {
  if (!link || /^(?:[a-z][\w+.-]*:|\/\/|#)/i.test(link)) return
  const decoded = decodeURIComponent(link.split(/[?#]/, 1)[0])
  if (!decoded) return
  const path = resolve(root, dirname(from), decoded)
  const inside = relative(root, path)
  assert.ok(!isAbsolute(inside) && inside !== '..' && !inside.startsWith(`..${sep}`), `${from}: link escapes repository: ${link}`)
  assert.ok(existsSync(path), `${from}: missing linked file: ${link}`)
}

assert.equal(manifest.type, 'module')
assert.equal(manifest.version, lock.version, 'package-lock.json version differs')
assert.equal(manifest.name, lock.name, 'package-lock.json package name differs')
assert.equal(manifest.version, lock.packages[''].version)
assert.deepEqual(manifest.dependencies, lock.packages[''].dependencies, 'lockfile dependencies differ')
assert.deepEqual(manifest.engines, lock.packages[''].engines, 'lockfile engines differ')
assert.equal(manifest.exports['.'], './index.js')
assert.equal(manifest.exports['./client'], './client.js')
assert.equal(manifest.dsh.client.platform, 'web')
assert.ok(manifest.files.includes('lib'))
assert.ok(manifest.files.includes('locale/*.json'))
assert.ok(!manifest.files.some(path => /^(?:node_modules|test|\.env|\.npmrc)(?:\/|$)/.test(path)), 'private/development files are not package assets')
for (const path of ['index.js', 'client.js', 'icon.svg', manifest.dsh.bundle.patch]) {
  assert.ok(existsSync(resolve(root, path)), `missing package entry: ${path}`)
}
for (const locale of ['zh', 'en']) {
  const { meta } = JSON.parse(read(`locale/${locale}.json`))
  assert.ok(typeof meta.title === 'string' && meta.title.trim())
  assert.ok(typeof meta.description === 'string' && meta.description.trim())
  if (meta.detail) localFile(`locale/${locale}.json`, `../${meta.detail}`)
}
const client = read('client.js')
assert.ok(client.includes(`id: '${manifest.name}'`), 'client loader id differs from package name')
assert.ok(read(manifest.dsh.bundle.patch).includes(`name: ${manifest.name}`), 'bundle patch does not reference the package')

const sourceFiles = ['index.js', 'client.js', ...walk('lib'), ...walk('test'), ...walk('scripts')]
  .filter(path => ['.js', '.mjs'].includes(extname(path))).sort()
for (const path of sourceFiles) {
  const result = spawnSync(process.execPath, ['--check', resolve(root, path)], { stdio: 'inherit' })
  if (result.error) throw result.error
  assert.equal(result.status, 0, `syntax check failed: ${path}`)
}
const documents = readdirSync(root).filter(path => path.endsWith('.md')).concat(walk('docs').filter(path => path.endsWith('.md')))
for (const path of documents) {
  const text = read(path)
  for (const match of text.matchAll(/!?\[[^\]\r\n]*\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\)/g)) {
    localFile(path, match[1] ?? match[2])
  }
  for (const match of text.matchAll(/\b(?:href|src)="([^"]+)"/g)) localFile(path, match[1])
}
console.log(`Check passed: ${sourceFiles.length} JavaScript files, ${documents.length} documents, package metadata and bilingual resources.`)

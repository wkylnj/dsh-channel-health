import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = new URL('../', import.meta.url)
const manifest = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'))
const errors = []
const repositoryValue = typeof manifest.repository === 'string' ? manifest.repository : manifest.repository?.url
const repository = repositoryValue?.replace(/^git\+/, '').replace(/\.git$/, '').replace(/\/$/, '')
const github = /^https:\/\/github\.com\/([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)$/.exec(repository ?? '')

if (manifest.private === true) errors.push('package.json is still private. Remove private: true only when the maintainer is ready to publish.')
if (!github || /^(?:owner|repo|username|your[-_].*)$/i.test(github[1]) || /^(?:repo|your[-_].*)$/i.test(github[2])) {
  errors.push('Set repository to the real public GitHub repository. Placeholder owner/repo values are not accepted.')
}
if (github && manifest.homepage !== `${repository}#readme` && manifest.homepage !== repository) {
  errors.push('Set homepage to the real repository URL, optionally followed by #readme.')
}
const bugs = typeof manifest.bugs === 'string' ? manifest.bugs : manifest.bugs?.url
if (github && bugs !== `${repository}/issues`) errors.push('Set bugs.url to the real repository issues URL.')
if (typeof manifest.license !== 'string' || !manifest.license.trim() || manifest.license === 'UNLICENSED') {
  errors.push('The maintainer must choose a project license and set the SPDX license field; dependency licenses are not a project license.')
}
const licensePath = new URL('LICENSE', root)
if (!existsSync(licensePath) || readFileSync(licensePath, 'utf8').trim().length < 100) {
  errors.push('Add the complete maintainer-approved LICENSE text before publishing.')
}
const changelog = readFileSync(new URL('CHANGELOG.md', root), 'utf8')
if (!changelog.split(/\r?\n/).some(line => line === `## ${manifest.version}`)) {
  errors.push(`Add release notes for ${manifest.version} to CHANGELOG.md.`)
}
if (errors.length) {
  console.error(`Release is not ready (${fileURLToPath(root)}):`)
  for (const message of errors) console.error(`- ${message}`)
  process.exitCode = 1
} else {
  console.log(`Local release metadata is ready for ${manifest.name}@${manifest.version}.`)
  console.log('This check does not verify repository visibility, npm permissions or market acceptance, and does not publish anything.')
}

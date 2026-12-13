// Resolve the actual contributor before integration or any release activity.
import { SCENARIOS } from '../../src/data/engineering.js'
import { pathToFileURL } from 'node:url'

export function authorName(value) {
  if (typeof value !== 'string' || !value.trim() || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(value)) {
    throw new TypeError('Each lesson must be attributed to its actual authoring model on a single line')
  }
  return value.trim()
}

export function scenarioAuthor(slug, entries = SCENARIOS) {
  const selected = entries.filter(row => row.slug === slug)
  if (selected.length !== 1) throw new Error('Expected exactly one scenario for ' + slug)
  return authorName(selected[0].authoringModel)
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [, , slug, value] = process.argv
  console.log(slug === '--name' ? authorName(value) : scenarioAuthor(slug))
}

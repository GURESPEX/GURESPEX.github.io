import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vite-plus/test'

/** Thirteen digits whose last one is the checksum, and which are not a time stamp of these years. */
function isNationalId(digits: string) {
  const sum = digits
    .slice(0, 12)
    .split('')
    .reduce((total, d, i) => total + Number(d) * (13 - i), 0)
  const years = Math.abs(Number(digits) - Date.now()) / (365 * 24 * 3600 * 1000)
  return (11 - (sum % 11)) % 10 === Number(digits[12]) && years > 5
}

// Shapes, not values, so this file does not hold what it looks for.
const PRIVATE: Record<string, (text: string) => boolean> = {
  'a Thai phone number': (text) => /(?:\+66|\b0)[ -]?\d{1,2}[ -]?\d{3}[ -]?\d{4}\b/.test(text),
  'a national ID number': (text) =>
    [...text.matchAll(/(?<![\d.])\d(?:-?\d){12}(?!\d)/g)].some(([match]) =>
      isNationalId(match.replaceAll('-', '')),
    ),
  'a student number': (text) => /\b\d{9}-\d\b/.test(text),
  'a work email': (text) => /@techconsbiz\./i.test(text),
  'a birth date': (text) => /date of birth|born on/i.test(text),
}
const SELF = 'tests/unit/private.test.ts'
const TEXT = /\.(?:tsx?|mjs|js|json|css|html|md|py|txt|yml|yaml|svg|xml)$/

function built(folder: string): Array<string> {
  if (!existsSync(folder)) return []
  return readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((name) =>
    join(folder, name),
  )
}

it('keeps private facts out of the repository and the build', () => {
  const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], {
    encoding: 'utf8',
  })
    .split('\n')
    .filter((name) => name && existsSync(name) && name !== 'pnpm-lock.yaml' && name !== SELF)
  // The bundles in assets/ hold library code full of long numbers. What we write there is in src.
  const pages = built('dist/client').filter((name) => !name.includes('assets'))
  const files = [...tracked, ...pages].filter((name) => TEXT.test(name))
  expect(files.length).toBeGreaterThan(20)

  const found = files.flatMap((name) => {
    const text = readFileSync(name, 'utf8')
    return Object.entries(PRIVATE)
      .filter(([, holds]) => holds(text))
      .map(([what]) => `${name}: ${what}`)
  })
  expect(found).toEqual([])
})

it('would notice each of them', () => {
  const samples = [
    'call +66 81 234 5678',
    'id 1-2345-67890-12-1.',
    'no. 123456789-0',
    'x@techconsbiz.com',
    'Date of birth',
  ]
  expect(Object.values(PRIVATE).map((holds, index) => holds(samples[index]!))).toEqual(
    samples.map(() => true),
  )
})

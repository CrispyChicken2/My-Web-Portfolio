// The Architecture Check: the two boundaries in architecture.config.json,
// checked on every pull request. It prints one line per rule, [PASS] or
// [FAIL], and a [FAIL] names the file and the import that broke the rule.
// It exits 1 if any rule fails. No dependencies: it reads the sources.
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { rules } = JSON.parse(readFileSync(join(root, 'architecture.config.json'), 'utf8'))
const rel = (file) => relative(root, file).replaceAll('\\', '/')

// Every module a file names: static and dynamic imports, and re-exports.
function importsOf(file) {
  const source = readFileSync(file, 'utf8')
  const pattern = /(?:^|[\s;])(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|(?:^|[\s;(=])import\s*\(?\s*['"]([^'"]+)['"]/gm
  return [...source.matchAll(pattern)].map((match) => match[1] ?? match[2])
}

// A relative import, resolved to a file of the project; null for a package.
function resolveImport(from, specifier) {
  if (!specifier.startsWith('.')) return null
  const base = join(dirname(from), specifier)
  for (const candidate of [base, `${base}.js`, `${base}.jsx`, join(base, 'index.js'), join(base, 'index.jsx')]) {
    if (existsSync(candidate) && /\.(m?js|jsx)$/.test(candidate)) return candidate
  }
  return null
}

const checks = {
  // Each listed file imports nothing at all.
  'seams-import-nothing': (rule) => {
    rule.checked = rule.files.length
    return rule.files.flatMap((file) => importsOf(join(root, file)).map((specifier) => `${file} imports '${specifier}'`))
  },

  // Nothing reachable from the entry lives under a forbidden folder.
  'plain-version-stays-plain': (rule) => {
    const failures = []
    const seen = new Set()
    const queue = [[join(root, rule.entry), [rule.entry]]]
    while (queue.length > 0) {
      const [file, chain] = queue.shift()
      if (seen.has(file)) continue
      seen.add(file)
      for (const specifier of importsOf(file)) {
        const target = resolveImport(file, specifier)
        if (!target) continue
        const path = rel(target)
        if (rule.mayNotReach.some((folder) => path.startsWith(folder))) {
          failures.push(`${[...chain, path].join(' → ')}`)
        } else {
          queue.push([target, [...chain, path]])
        }
      }
    }
    rule.checked = seen.size
    return failures
  },
}

let failed = false
for (const rule of rules) {
  const failures = checks[rule.name](rule)
  if (failures.length === 0) {
    console.log(`[PASS] ${rule.name} (${rule.checked} files checked)`)
  } else {
    failed = true
    for (const failure of failures) console.log(`[FAIL] ${rule.name}: ${failure}`)
    console.log(`       why: ${rule.why}`)
  }
}
process.exit(failed ? 1 : 0)

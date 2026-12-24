import { readFileSync, writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const path = join(dirname(fileURLToPath(import.meta.url)), '../src/components/simulation/RaceSimulator3D.vue')
let s = readFileSync(path, 'utf8')

const from =
  "const ROUND_NAMES = ['???', '???', '???', '???', '???']\r\n\r\nfunction roundLabel(index) {\r\n  return ROUND_NAMES[index] ?? `?${index + 1}?`\r\n}"

const to =
  "const ROUND_NAMES = ['第一轮', '第二轮', '第三轮', '第四轮', '第五轮']\r\n\r\nfunction roundLabel(index) {\r\n  return ROUND_NAMES[index] ?? `第${index + 1}轮`\r\n}"

if (!s.includes(from)) throw new Error('ROUND_NAMES block not found')
s = s.replace(from, to)

if (!s.includes('roundOutcomes:')) {
  s = s.replace(
    '  minimalChrome: { type: Boolean, default: false },\r\n})',
    '  minimalChrome: { type: Boolean, default: false },\r\n  roundOutcomes: { type: Array, default: () => [] },\r\n})',
  )
}

s = s.replace(
  "tPow === qPow ? '??' : tPow > qPow ? '???' : '???'",
  "tPow === qPow ? '持平' : tPow > qPow ? '田忌↑' : '齐王↑'",
)

s = s.replace('</motion>', '</div>')

writeFileSync(path, s, 'utf8')
console.log('patched', s.includes('第一轮'), s.includes('roundOutcomes:'))

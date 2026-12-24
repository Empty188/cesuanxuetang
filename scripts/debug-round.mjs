import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const path = join(dirname(fileURLToPath(import.meta.url)), '../src/components/simulation/RaceSimulator3D.vue')
const s = readFileSync(path, 'utf8')
const i = s.indexOf('const ROUND_NAMES')
const chunk = s.slice(i, i + 200)
console.log(JSON.stringify(chunk))

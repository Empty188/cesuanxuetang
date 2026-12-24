import { readFileSync, writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const dir = dirname(fileURLToPath(import.meta.url))
const vuePath = join(dir, '../src/components/simulation/RaceSimulator3D.vue')
const tplPath = join(dir, 'race3d-template.html')

let vue = readFileSync(vuePath, 'utf8')
let tpl = readFileSync(tplPath, 'utf8')
tpl = tpl.replace(/<\/?motion/g, (m) => m.replace('motion', 'div'))

const s = vue.indexOf('<template>')
const e = vue.indexOf('</template>') + '</template>'.length
if (s < 0 || e < 0) throw new Error('template not found')
vue = vue.slice(0, s) + tpl + vue.slice(e)

vue = vue.replace(/ctx\.fillText\(`\?\?\{index\}\?`,/, 'ctx.fillText(`第${index}匹`,')
vue = vue.replace(
  /\/\*\*[^*]*\*\/\nfunction buildHorseCutoutTexture/,
  '/** 去除纯色底，保留战马主体 */\nfunction buildHorseCutoutTexture',
)

if (!vue.includes('.race3d-wrap--embed')) {
  const styleInsert = `
.race3d-wrap--embed {
  margin-top: 0;
  padding-top: 0;
  border-top: none;
}
.race3d-wrap--embed .race3d-canvas-wrap {
  height: 100%;
  min-height: 280px;
}
.race3d-canvas-wrap--dispatch {
  background: linear-gradient(180deg, #2a2018 0%, #1a1410 100%);
}
.race3d-canvas-wrap :deep(.race3d-dispatch-title) {
  padding: 6px 16px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.55);
  color: #f5e6c8;
  font-size: 18px;
  font-weight: 900;
  letter-spacing: 0.2em;
  transform: translate(-50%, -50%);
}
`
  vue = vue.replace('<style scoped>', `<style scoped>${styleInsert}`)
}

writeFileSync(vuePath, vue, 'utf8')
console.log('ok')

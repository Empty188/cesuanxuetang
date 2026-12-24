<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import * as THREE from 'three'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import { DAY_NAMES } from '../../data/courseScheduleData.js'
import { cellKey as makeCellKey } from '../../utils/courseScheduleEngine.js'

const props = defineProps({
  timeSlots: { type: Array, required: true },
  rooms: { type: Array, required: true },
  cells: { type: Object, default: () => ({}) },
  conflictKeys: { type: Array, default: () => [] },
  selectedCellKey: { type: String, default: '' },
  dragPreview: { type: Object, default: null },
  activeDrag: { type: Object, default: null },
  boardHint: { type: String, default: '' },
  getClassName: { type: Function, required: true },
  getCourseName: { type: Function, required: true },
  getTeacherName: { type: Function, required: true },
})

const emit = defineEmits(['select-cell', 'drop-on-cell', 'drag-hover-cell'])

const DRAG_MIME = 'application/x-cs-schedule'
const mountRef = ref(null)
let renderer, labelRenderer, scene, camera, animId, resizeObs, threeClock
let boardGroup = null
let studentGroup = null
const dragOverKey = shallowRef('')

function parseDragPayload(dataTransfer) {
  if (!dataTransfer) return null
  try {
    const raw = dataTransfer.getData(DRAG_MIME) || dataTransfer.getData('text/plain')
    if (!raw) return null
    const payload = JSON.parse(raw)
    if (payload?.type && payload?.id) return payload
  } catch {
    /* ignore */
  }
  return null
}

const slotCount = computed(() => props.timeSlots.length)
const colCount = computed(() => props.rooms.length)

const gridRows = computed(() => {
  const rows = []
  let prevDay = null
  for (const slot of props.timeSlots) {
    if (prevDay !== null && slot.day !== prevDay) {
      rows.push({ type: 'divider', day: slot.day, label: DAY_NAMES[slot.day] ?? `第${slot.day + 1}天` })
    }
    rows.push({ type: 'slot', slot })
    prevDay = slot.day
  }
  return rows
})

const boardGridStyle = computed(() => {
  const rows = slotCount.value
  const gap = rows > 8 ? 4 : 6
  const rowMin = rows > 9 ? 44 : rows > 6 ? 50 : 56
  const colMin = Math.max(56, Math.floor(320 / Math.max(colCount.value, 1)))
  const minBoardWidth = 72 + colCount.value * colMin
  return {
    gap: `${gap}px`,
    gridTemplateColumns: `minmax(64px, 0.9fr) repeat(${colCount.value}, minmax(${colMin}px, 1fr))`,
    gridTemplateRows: [
      'minmax(26px, auto)',
      ...gridRows.value.map((r) => (r.type === 'divider' ? '20px' : `minmax(${rowMin}px, auto)`)),
    ].join(' '),
    minWidth: `${minBoardWidth}px`,
  }
})

function makeLabel(text, cls = 'cs3d-label') {
  const div = document.createElement('div')
  div.className = cls
  div.textContent = text
  return new CSS2DObject(div)
}

/** 每格固定三行：班/课/师，拖入后立即可见 */
function cellDisplayLines(key) {
  const cell = props.cells[key] ?? {}
  const previewType = props.dragPreview?.cellKey === key ? props.dragPreview.payload?.type : ''
  const selected = key === props.selectedCellKey
  const hasAny = cell.classId || cell.courseId || cell.teacherId || previewType

  if (!hasAny && !selected) return null

  const cls = cell.classId ? props.getClassName(cell.classId) : ''
  const crs = cell.courseId ? props.getCourseName(cell.courseId) : ''
  const tch = cell.teacherId ? props.getTeacherName(cell.teacherId) : ''

  return [
    {
      kind: 'b',
      tag: '班',
      val: cls,
      preview: previewType === 'class',
      pending: !cls && previewType !== 'class',
    },
    {
      kind: 'c',
      tag: '课',
      val: crs,
      preview: previewType === 'course',
      pending: !crs && previewType !== 'course',
    },
    {
      kind: 't',
      tag: '师',
      val: tch,
      preview: previewType === 'teacher',
      pending: !tch && previewType !== 'teacher',
    },
  ]
}

function cellCardClass(key) {
  const cell = props.cells[key]
  const has = cell?.classId || cell?.courseId || cell?.teacherId
  const previewType = props.dragPreview?.cellKey === key ? props.dragPreview.payload?.type : ''
  const complete = cell?.classId && cell?.courseId && cell?.teacherId
  return {
    'cs-hall-cell--filled': !!has || !!previewType,
    'cs-hall-cell--complete': !!complete,
    'cs-hall-cell--selected': key === props.selectedCellKey,
    'cs-hall-cell--conflict': props.conflictKeys.includes(key),
    'cs-hall-cell--hover': key === dragOverKey.value,
    [`cs-hall-cell--pv-${previewType}`]: !!previewType,
  }
}

function rowHeadClass(slot) {
  const idx = props.timeSlots.findIndex((s) => s.id === slot.id)
  const prev = props.timeSlots[idx - 1]
  return {
    'cs-hall-row-head--day-start': !prev || prev.day !== slot.day,
    'cs-hall-row-head--selected-row': props.selectedCellKey.startsWith(`${slot.id}|`),
  }
}

function onCellClick(slotId, roomId) {
  emit('select-cell', { slotId, roomId })
}

function onCellDragOver(e, key) {
  e.preventDefault()
  e.stopPropagation()
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'
  if (dragOverKey.value !== key) {
    dragOverKey.value = key
    emit('drag-hover-cell', key)
  }
}

function onCellDragLeave(e, key) {
  const related = e.relatedTarget
  if (related instanceof Node && e.currentTarget instanceof Node && e.currentTarget.contains(related)) return
  if (dragOverKey.value === key) {
    dragOverKey.value = ''
    emit('drag-hover-cell', null)
  }
}

function onCellDrop(e, slotId, roomId) {
  e.preventDefault()
  e.stopPropagation()
  dragOverKey.value = ''
  emit('drag-hover-cell', null)
  let payload = parseDragPayload(e.dataTransfer)
  if (!payload && props.activeDrag?.type && props.activeDrag?.id) {
    payload = { type: props.activeDrag.type, id: props.activeDrag.id }
  }
  if (!payload) return
  emit('drop-on-cell', { slotId, roomId, payload })
}

function buildDecorBoard() {
  if (boardGroup) {
    scene.remove(boardGroup)
    boardGroup.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose())
        else o.material.dispose()
      }
    })
  }

  boardGroup = new THREE.Group()
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.06, 3.8),
    new THREE.MeshStandardMaterial({ color: 0xff9800, roughness: 0.55 }),
  )
  boardGroup.add(frame)
  const top = new THREE.Mesh(
    new THREE.BoxGeometry(5.4, 0.03, 3.6),
    new THREE.MeshStandardMaterial({ color: 0xfff8e1, roughness: 0.9 }),
  )
  top.position.y = 0.03
  boardGroup.add(top)
  boardGroup.rotation.x = -0.12
  boardGroup.position.set(0, 0.2, -0.5)
  scene.add(boardGroup)
}

function buildStudent() {
  if (studentGroup) scene.remove(studentGroup)
  const g = new THREE.Group()
  g.scale.setScalar(0.6)
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.14, 0.38, 6, 10),
    new THREE.MeshStandardMaterial({ color: 0xff8844 }),
  )
  body.position.y = 0.45
  g.add(body)
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xffdbac }),
  )
  head.position.y = 0.88
  g.add(head)
  const tag = makeLabel('我', 'cs3d-label cs3d-label--student')
  tag.position.y = 1.12
  g.add(tag)
  g.position.set(-4.8, 0, -2.8)
  studentGroup = g
  scene.add(g)
}

function setupCamera(w, h) {
  const aspect = w / h
  const viewH = 7
  camera = new THREE.OrthographicCamera(
    (-viewH * aspect) / 2,
    (viewH * aspect) / 2,
    viewH / 2,
    -viewH / 2,
    0.1,
    100,
  )
  camera.position.set(0, 8, 7)
  camera.lookAt(0, 0, 0)
  camera.updateProjectionMatrix()
}

function build() {
  const el = mountRef.value
  if (!el) return

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0xb8d4f0)

  const w = el.clientWidth || 640
  const h = el.clientHeight || 480
  setupCamera(w, h)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(w, h)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.domElement.style.pointerEvents = 'none'
  el.appendChild(renderer.domElement)

  labelRenderer = new CSS2DRenderer()
  labelRenderer.setSize(w, h)
  labelRenderer.domElement.style.position = 'absolute'
  labelRenderer.domElement.style.inset = '0'
  labelRenderer.domElement.style.pointerEvents = 'none'
  el.appendChild(labelRenderer.domElement)

  scene.add(new THREE.AmbientLight(0xffffff, 0.76))
  const dir = new THREE.DirectionalLight(0xffffff, 0.85)
  dir.position.set(4, 10, 6)
  scene.add(dir)

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 14),
    new THREE.MeshStandardMaterial({ color: 0xa5c8e8, roughness: 0.92 }),
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)

  buildDecorBoard()
  buildStudent()

  threeClock = new THREE.Clock()
  const tick = () => {
    animId = requestAnimationFrame(tick)
    const t = threeClock.getElapsedTime()
    if (studentGroup) {
      studentGroup.position.y = Math.sin(t * 1.1) * 0.012
      studentGroup.rotation.y = Math.sin(t * 0.35) * 0.05
    }
    renderer.render(scene, camera)
    labelRenderer.render(scene, camera)
  }
  tick()

  resizeObs = new ResizeObserver(() => {
    const nw = el.clientWidth
    const nh = el.clientHeight
    if (!nw || !nh) return
    setupCamera(nw, nh)
    renderer.setSize(nw, nh)
    labelRenderer.setSize(nw, nh)
  })
  resizeObs.observe(el)
}

function dispose() {
  cancelAnimationFrame(animId)
  resizeObs?.disconnect()
  renderer?.dispose()
  mountRef.value?.replaceChildren?.()
  scene = null
}

onMounted(build)
onBeforeUnmount(dispose)
</script>

<template>
  <div class="cs3d-hall-mount">
    <div ref="mountRef" class="cs3d-hall-canvas" aria-hidden="true" />

    <div class="cs-hall-board-wrap">
      <p v-if="boardHint" class="cs-hall-tip">{{ boardHint }}</p>

      <div
        class="cs-hall-board"
        :style="boardGridStyle"
        aria-label="排课表"
        @dragover.prevent
      >
        <div class="cs-hall-corner">时段＼教室</div>

        <div
          v-for="(room, ri) in rooms"
          :key="'h-' + room.id"
          class="cs-hall-col-head"
          :style="{ gridColumn: ri + 2, gridRow: 1 }"
        >
          {{ room.name }}
        </div>

        <template v-for="(row, ri) in gridRows" :key="row.type === 'divider' ? 'd-' + row.day : row.slot.id">
          <div
            v-if="row.type === 'divider'"
            class="cs-hall-day-divider"
            :style="{ gridColumn: '1 / -1', gridRow: ri + 2 }"
          >
            —— {{ row.label }} ——
          </div>

          <template v-else>
            <div
              class="cs-hall-row-head"
              :class="rowHeadClass(row.slot)"
              :style="{ gridColumn: 1, gridRow: ri + 2 }"
            >
              {{ row.slot.label }}
            </div>
            <div
              v-for="(room, rj) in rooms"
              :key="row.slot.id + room.id"
              class="cs-hall-cell"
              :class="cellCardClass(makeCellKey(row.slot.id, room.id))"
              :style="{ gridColumn: rj + 2, gridRow: ri + 2 }"
              data-schedule-cell
              :data-slot-id="row.slot.id"
              :data-room-id="room.id"
              @click="onCellClick(row.slot.id, room.id)"
              @dragover="onCellDragOver($event, makeCellKey(row.slot.id, room.id))"
              @dragleave="onCellDragLeave($event, makeCellKey(row.slot.id, room.id))"
              @drop="onCellDrop($event, row.slot.id, room.id)"
            >
              <template v-if="cellDisplayLines(makeCellKey(row.slot.id, room.id))">
                <div
                  v-for="line in cellDisplayLines(makeCellKey(row.slot.id, room.id))"
                  :key="line.kind"
                  class="cs-hall-line"
                  :class="[
                    `cs-hall-line--${line.kind}`,
                    {
                      'cs-hall-line--preview': line.preview,
                      'cs-hall-line--pending': line.pending,
                    },
                  ]"
                >
                  <i class="cs-hall-stripe" />
                  <span>{{ line.tag }} {{ line.val || (line.preview ? '…' : '—') }}</span>
                </div>
              </template>
              <span v-else class="cs-hall-empty">拖入安排</span>
            </div>
          </template>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cs3d-hall-mount {
  position: relative;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  height: 100%;
  min-height: 280px;
  flex: 1;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: #b8d4f0;
}

.cs3d-hall-canvas {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none !important;
  opacity: 0.38;
}

.cs3d-hall-canvas canvas {
  pointer-events: none !important;
}

.cs-hall-board-wrap {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  height: 100%;
  padding: 10px 12px;
  box-sizing: border-box;
  gap: 8px;
  overflow: hidden;
  pointer-events: auto;
}

.cs-hall-tip {
  flex-shrink: 0;
  margin: 0;
  padding: 7px 12px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.45;
  color: #1e3a5f;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid #90caf9;
  border-radius: 10px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}

.cs-hall-board {
  flex: 1;
  min-height: 0;
  min-width: 0;
  max-width: 100%;
  display: grid;
  overflow: auto;
  padding: 10px;
  box-sizing: border-box;
  background: rgba(255, 255, 255, 0.96);
  border: 3px solid #ff9800;
  border-radius: 14px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.1);
  -webkit-overflow-scrolling: touch;
  position: relative;
  z-index: 3;
  pointer-events: auto;
}

.cs-hall-corner {
  grid-column: 1;
  grid-row: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  font-size: 11px;
  font-weight: 800;
  color: #546e7a;
  background: #eceff1;
  border-radius: 8px;
  text-align: center;
  line-height: 1.3;
}

.cs-hall-col-head {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6px 4px;
  font-size: 12px;
  font-weight: 800;
  color: #fff;
  background: linear-gradient(135deg, #42a5f5, #1e88e5);
  border-radius: 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cs-hall-day-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 800;
  color: #e65100;
  background: linear-gradient(90deg, transparent, #fff3e0, transparent);
  border-radius: 4px;
}

.cs-hall-row-head {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 4px 8px;
  font-size: 12px;
  font-weight: 700;
  color: #1565c0;
  background: #fff;
  border: 1px solid #90caf9;
  border-radius: 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cs-hall-row-head--day-start {
  border-left: 4px solid #ff9800;
  font-weight: 800;
}

.cs-hall-row-head--selected-row {
  background: #fff8e1;
  border-color: #ffb74d;
}

.cs-hall-cell {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-height: 0;
  padding: 4px;
  border-radius: 8px;
  background: #fafafa;
  border: 2px solid #e0e0e0;
  overflow: hidden;
  cursor: pointer;
  transition: border-color 0.15s, box-shadow 0.15s;
  position: relative;
  z-index: 1;
  pointer-events: auto;
}

.cs-hall-cell--filled {
  background: #fff;
  border-color: #bdbdbd;
}

.cs-hall-cell--complete {
  border-color: #66bb6a;
}

.cs-hall-cell--selected {
  border-color: #ff9800;
  box-shadow: 0 0 0 2px rgba(255, 152, 0, 0.35);
}

.cs-hall-cell--conflict {
  border-color: #f44336;
  background: #ffebee;
}

.cs-hall-cell--hover {
  border-color: #2196f3;
  box-shadow: 0 0 0 2px rgba(33, 150, 243, 0.25);
}

.cs-hall-empty {
  display: block;
  text-align: center;
  font-size: 12px;
  font-weight: 700;
  color: #bdbdbd;
}

.cs-hall-line {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 2px 4px 2px 2px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.2;
  overflow: hidden;
  flex-shrink: 0;
}

.cs-hall-line span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  flex: 1;
}

.cs-hall-line--pending {
  opacity: 0.55;
  border: 1px dashed #bdbdbd;
  background: #f5f5f5 !important;
  color: #9e9e9e !important;
}

.cs-hall-stripe {
  flex-shrink: 0;
  width: 4px;
  height: 14px;
  border-radius: 3px;
}

.cs-hall-line--b {
  color: #1565c0;
  background: #e3f2fd;
}

.cs-hall-line--b .cs-hall-stripe {
  background: #2196f3;
}

.cs-hall-line--c {
  color: #e65100;
  background: #fff3e0;
}

.cs-hall-line--c .cs-hall-stripe {
  background: #ff9800;
}

.cs-hall-line--t {
  color: #2e7d32;
  background: #e8f5e9;
}

.cs-hall-line--t .cs-hall-stripe {
  background: #4caf50;
}

.cs-hall-line--preview {
  animation: cs-hall-pulse 0.65s ease-in-out infinite alternate;
}

@keyframes cs-hall-pulse {
  from {
    filter: brightness(1);
  }
  to {
    filter: brightness(1.12);
  }
}
</style>

<style>
.cs3d-label--student {
  padding: 3px 8px;
  border-radius: 999px;
  background: #ff8844;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
}
</style>

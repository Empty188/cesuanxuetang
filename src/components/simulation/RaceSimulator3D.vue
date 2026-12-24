<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import {
  Z,
  roundName,
  roundField,
  compareRoundLabel,
  decisionTitle,
  resultDeltaText,
  powerCompareTag,
  horseSideLabel,
  cmpLineTag,
  horsesCountLine,
  powerLine,
} from './race3dText.js'

const props = defineProps({
  sceneActive: { type: Boolean, default: false },
  mode: { type: String, default: 'battle' },
  venue: { type: String, default: 'track' }, // dispatch | track
  tianjiLineup: { type: Array, default: () => [] },
  qiLineup: { type: Array, default: () => [] },
  totalRounds: { type: Number, default: 0 },
  activeRoundIndex: { type: Number, default: -1 },
  currentRoundData: { type: Object, default: null },
  challengePhase: { type: String, default: 'idle' },
  strategyLabel: { type: String, default: Z.greedy },
  enableDragReorder: { type: Boolean, default: false },
  minimalChrome: { type: Boolean, default: false },
  roundOutcomes: { type: Array, default: () => [] },
})

const emit = defineEmits(['reorder'])

const GRASS_IMG = '/images/race3d/grassland.jpg'
const HORSE_TJ_IMG = '/images/race3d/horse-tianji.png'
const HORSE_QI_IMG = '/images/race3d/horse-qi.png'
const USE_PHOTO_ARENA_BG = false
/** ??????????????????? */
const TRACK_SKY_COLOR = 0xf7f7f7
const TRACK_FOG_COLOR = 0xefefef

const CAM_SWITCH_MS = 220
const TRACK_START_Z = -12
const TRACK_FINISH_Z = 12
const TRACK_LEN = TRACK_FINISH_Z - TRACK_START_Z
const RACE_REF_POWER = 85
const RACE_MIN_MS = 1600
const RACE_MAX_MS = 5200
/** ??????????????????? */
const TJ_LANE_X = -2.4
const QIN_LANE_X = 2.4
const CHIDAO_HALF_W = 5.5
/** 3D ???????????????????? y=0 */
const TRACK_SURFACE_Y = 0.2

function isPhotoArenaTrack() {
  return USE_PHOTO_ARENA_BG && props.venue === 'track'
}
/** ???????????????????? */
const STADIUM_STRAIGHT_HALF = 16
const STADIUM_HALF_W = 6.5
const STADIUM_TURN_R = 7.5

function horseGroundY() {
  if (props.venue !== 'track') return 0
  return isPhotoArenaTrack() ? 0 : TRACK_SURFACE_Y
}

function displaceArenaGround(geo) {
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    let h =
      Math.sin(x * 0.06) * 0.22 +
      Math.cos(y * 0.05) * 0.18 +
      Math.sin(x * 0.04 + y * 0.05) * 0.14
    const ax = Math.abs(x)
    const ay = Math.abs(y)
    const inStadium = ax < 22 && ay < 24 ? 0.35 : 1
    h *= inStadium
    pos.setZ(i, h)
  }
  geo.computeVertexNormals()
}

function sampleArenaGroundHeight(x, z) {
  let h =
    Math.sin(x * 0.06) * 0.22 +
    Math.cos(z * 0.05) * 0.18 +
    Math.sin(x * 0.04 + z * 0.05) * 0.14
  if (Math.abs(x) < 22 && Math.abs(z) < 24) h *= 0.35
  return h
}

/** ??????????????? Z??????? */
function sampleStadiumCenterline(t) {
  const sh = STADIUM_STRAIGHT_HALF
  const hw = STADIUM_HALF_W
  const arcLen = Math.PI * hw
  const straightLen = sh * 2
  const total = 2 * straightLen + 2 * arcLen
  let d = ((t % 1) + 1) % 1 * total

  if (d <= straightLen) {
    return { x: -hw + (d / straightLen) * (2 * hw), z: -sh }
  }
  d -= straightLen
  if (d <= arcLen) {
    const theta = Math.PI + (d / arcLen) * Math.PI
    return { x: Math.cos(theta) * hw, z: -sh + Math.sin(theta) * hw }
  }
  d -= arcLen
  if (d <= straightLen) {
    return { x: hw - (d / straightLen) * (2 * hw), z: sh }
  }
  d -= straightLen
  const theta = (d / arcLen) * Math.PI
  return { x: Math.cos(theta) * hw, z: sh - Math.sin(theta) * hw }
}

function addStadiumTrackLoop(group, sandMat) {
  const sh = STADIUM_STRAIGHT_HALF
  const hw = STADIUM_HALF_W
  const y = TRACK_SURFACE_Y

  const straightMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(hw * 2 + 1.2, sh * 2 + 2),
    sandMat,
  )
  straightMesh.rotation.x = -Math.PI / 2
  straightMesh.position.y = y
  group.add(straightMesh)

  const arcSegs = 32
  for (const sign of [1, -1]) {
    const cz = sign * sh
    for (let i = 0; i <= arcSegs; i++) {
      const theta = sign > 0 ? Math.PI - (i / arcSegs) * Math.PI : (i / arcSegs) * Math.PI
      const px = Math.cos(theta) * hw
      const pz = cz + Math.sin(theta) * hw * sign
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.6), sandMat)
      seg.rotation.x = -Math.PI / 2
      seg.rotation.z = -theta + (sign > 0 ? Math.PI / 2 : -Math.PI / 2)
      seg.position.set(px, y, pz)
      group.add(seg)
    }
  }

  for (let z = TRACK_START_Z + 1.5; z < TRACK_FINISH_Z; z += 2.5) {
    const rut = new THREE.Mesh(
      new THREE.PlaneGeometry(0.35, 2.2),
      new THREE.MeshStandardMaterial({ color: 0xc4a878, roughness: 0.92 }),
    )
    rut.rotation.x = -Math.PI / 2
    rut.position.set(-1.2 + ((z * 3) % 2.4), y + 0.01, z)
    group.add(rut)
    const rut2 = rut.clone()
    rut2.position.x = 1.2 - ((z * 3) % 2.4)
    group.add(rut2)
  }
}

function addStadiumStoneWall(group, stoneMat) {
  const steps = 72
  const wallOut = STADIUM_HALF_W + 1.15
  for (let i = 0; i < steps; i++) {
    const t0 = i / steps
    const t1 = (i + 1) / steps
    const p0 = sampleStadiumCenterline(t0)
    const p1 = sampleStadiumCenterline(t1)
    const mx = (p0.x + p1.x) / 2
    const mz = (p0.z + p1.z) / 2
    const dx = p1.x - p0.x
    const dz = p1.z - p0.z
    const len = Math.hypot(dx, dz) || 1
    const nx = -dz / len
    const nz = dx / len
    const dist = Math.hypot(mx, mz)
    const scale = dist > 0.01 ? (wallOut + dist * 0.08) / dist : 1
    const wx = mx + nx * wallOut * 0.92
    const wz = mz + nz * wallOut * 0.92

    const block = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.62, len + 0.35), stoneMat)
    block.position.set(wx, TRACK_SURFACE_Y + 0.32, wz)
    block.rotation.y = Math.atan2(dx, dz)
    group.add(block)
  }
}

function addTrackStartFinishLines(group) {
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf2efe6 })
  for (const z of [TRACK_START_Z, TRACK_FINISH_Z]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(CHIDAO_HALF_W * 2 + 0.8, 0.32), lineMat)
    line.rotation.x = -Math.PI / 2
    line.position.set(0, TRACK_SURFACE_Y + 0.035, z)
    group.add(line)
    for (const x of [-3.6, -1.2, 1.2, 3.6]) {
      const emblem = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.32, 12), lineMat)
      emblem.rotation.x = -Math.PI / 2
      emblem.position.set(x, TRACK_SURFACE_Y + 0.04, z)
      group.add(emblem)
    }
  }
}

function addCrowdOnTier(group, x, y, spanZ, colors) {
  for (let z = -spanZ / 2 + 0.6; z < spanZ / 2; z += 0.85) {
    for (let row = 0; row < 4; row++) {
      const c = colors[(Math.abs(Math.floor(z * 5 + row * 3)) % colors.length)]
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 0.5, 6),
        new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }),
      )
      body.position.set(x + row * 0.32, y + 0.26, z + (row - 1.5) * 0.2)
      group.add(body)
    }
  }
}

function buildHippodromeGrandstand(group, stoneMat, woodMat, roofMat) {
  const baseX = 11.5
  const robeColors = [0x9b2d2d, 0x3d5a7a, 0xc9a86c, 0x6b4a32, 0x8b7355, 0xa0522d, 0x4a6741]

  const podium = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.35, 36), stoneMat)
  podium.position.set(baseX + 2.2, 0.68, 0)
  group.add(podium)

  let seatY = 1.35
  for (let tier = 0; tier < 6; tier++) {
    const tierDepth = 1.15
    const tierH = 0.58
    const tierX = baseX + tier * 0.95
    const spanZ = 34 - tier * 1.5
    const seat = new THREE.Mesh(new THREE.BoxGeometry(tierDepth, tierH, spanZ), stoneMat)
    seat.position.set(tierX + tierDepth / 2, seatY + tierH / 2, 0)
    group.add(seat)
    addCrowdOnTier(group, tierX + 0.35, seatY + tierH, spanZ, robeColors)
    seatY += tierH + 0.06
  }

  const colZ = 15
  const colX = baseX + 7.8
  for (let z = -colZ; z <= colZ; z += 3.2) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 3.4, 10), stoneMat)
    col.position.set(colX, seatY + 1.7, z)
    group.add(col)
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2, 0.28, 36), roofMat)
  roof.position.set(colX + 0.5, seatY + 3.45, 0)
  group.add(roof)

  const vipMat = new THREE.MeshStandardMaterial({ color: 0x9b2d2d, roughness: 0.88 })
  const vip = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 7), vipMat)
  vip.position.set(baseX + 2.5, seatY + 0.15, 0)
  group.add(vip)
  const vipRoof = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.12, 7.5), woodMat)
  vipRoof.position.set(baseX + 2.5, seatY + 1.1, 0)
  group.add(vipRoof)

  for (let s = 0; s < 14; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.13, 0.48), stoneMat)
    step.position.set(baseX - 1.2 - s * 0.38, 0.07 + s * 0.13, 0)
    group.add(step)
  }

  for (let z = -12; z <= 12; z += 4) {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 2.8), stoneMat)
    arch.position.set(baseX + 0.3, 0.9, z)
    group.add(arch)
  }
}

const CAMERA_PRESETS = {
  panorama: {
    pos: [2, 52, 42],
    target: [0, 0, 0],
    fov: 52,
    minPolar: 0.35,
    maxPolar: Math.PI / 2.15,
    minDist: 8,
    maxDist: 58,
  },
  /** ??????????????????????????? */
  track: {
    pos: [0, 40, 1.2],
    target: [0, 0, 0],
    fov: 46,
    minPolar: 0.06,
    maxPolar: Math.PI / 2.08,
    minDist: 10,
    maxDist: 68,
  },
  decision: {
    pos: [0.1, 32, 0.1],
    target: [0, 0, 0],
    fov: 38,
    minPolar: 0.02,
    maxPolar: 0.12,
    minDist: 28,
    maxDist: 48,
  },
  dispatch: {
    pos: [0, 16, 20],
    target: [0, 1.5, 0],
    fov: 50,
    minPolar: 0.42,
    maxPolar: Math.PI / 2.15,
    minDist: 10,
    maxDist: 40,
  },
}

const canvasWrapRef = ref(null)
const hudRef = ref(null)
const cameraMode = ref('panorama')
const animating = ref(false)
const selectedSide = ref(null)
const flashOutcome = ref(null)

const visible = computed(() => props.sceneActive)
const horseCount = computed(() =>
  Math.max(props.tianjiLineup.length, props.qiLineup.length, props.totalRounds, 0),
)
const displayRound = computed(() => (props.activeRoundIndex >= 0 ? props.activeRoundIndex + 1 : 0))
const maxPower = computed(() => {
  const all = [...props.tianjiLineup, ...props.qiLineup].map(Number).filter((x) => !Number.isNaN(x))
  return all.length ? Math.max(...all) : 100
})

const roundHint = computed(() => props.currentRoundData?.pick ?? '')
const powerT = computed(() => props.currentRoundData?.studentT ?? props.currentRoundData?.t ?? Z.emDash)
const powerQ = computed(() => props.currentRoundData?.q ?? Z.emDash)
const resultText = computed(() => resultDeltaText(props.currentRoundData?.delta))

function roundLabel(index) {
  return roundName(index)
}

function roundOutcome(index) {
  const item = props.roundOutcomes?.[index]
  return item && item.label ? item : null
}

const compareRows = computed(() => {
  const n = Math.max(props.tianjiLineup.length, props.qiLineup.length)
  const rows = []
  for (let i = 0; i < n; i++) {
    const t = Number(props.tianjiLineup[i] ?? 0)
    const q = Number(props.qiLineup[i] ?? 0)
    rows.push({
      round: i + 1,
      t,
      q,
      tPct: maxPower.value ? (t / maxPower.value) * 100 : 0,
      qPct: maxPower.value ? (q / maxPower.value) * 100 : 0,
      tag: powerCompareTag(t, q),
    })
  }
  return rows
})

let renderer
let labelRenderer
let scene
let camera
let controls
let rafId
let resizeObs
const tianjiHorseUnits = []
const qiHorseUnits = []
const campMarkers = []
const characterFigures = []
const raceMarkers = []
let powerBarGroup
let glowRing
let floatLabel
let meetMarker
let envGroup
let trackLightsGroup
let dispatchGroup
let dispatchTetherGroup
const clock = new THREE.Clock()

let dragReorder = null
const _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const _dragHit = new THREE.Vector3()

let horseTextureTj = null
let horseTextureQi = null
let grassTexture = null
let tagTextureCache = new Map()
let texturesReady = false

let camAnim = null
let raceAnim = null

const _camFrom = new THREE.Vector3()
const _camTo = new THREE.Vector3()
const _tgtFrom = new THREE.Vector3()
const _tgtTo = new THREE.Vector3()
const _raycaster = new THREE.Raycaster()
const _pointer = new THREE.Vector2()
const _billboardVec = new THREE.Vector3()

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = url
  })
}

/** ?????? / ???????? */
function buildHorseCutoutTexture(img, side) {
  const w = img.naturalWidth || img.width
  const h = img.naturalHeight || img.height
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h)
  const px = data.data
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i]
    const g = px[i + 1]
    const b = px[i + 2]
    const lum = (r + g + b) / 3
    const darkBg = lum < 42 && Math.max(r, g, b) - Math.min(r, g, b) < 28
    const nearBlack = r < 38 && g < 38 && b < 38
    const nearWhite = r > 238 && g > 238 && b > 238
    const lightBg = lum > 248
    if (darkBg || nearBlack || nearWhite || lightBg) {
      let edge = 0
      if (nearBlack || darkBg) edge = nearBlack ? 1 : Math.min(1, (52 - lum) / 52)
      else edge = nearWhite ? 1 : Math.min(1, (lum - 238) / 17)
      px[i + 3] = Math.floor(px[i + 3] * (1 - edge))
    }
  }
  ctx.putImageData(data, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

async function loadTextures() {
  const [grassImg, horseTjImg, horseQiImg] = await Promise.all([
    loadImage(GRASS_IMG),
    loadImage(HORSE_TJ_IMG),
    loadImage(HORSE_QI_IMG),
  ])

  grassTexture = new THREE.Texture(grassImg)
  grassTexture.colorSpace = THREE.SRGBColorSpace
  grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping
  grassTexture.repeat.set(6, 10)
  grassTexture.needsUpdate = true

  horseTextureTj = buildHorseCutoutTexture(horseTjImg, 'tianji')
  horseTextureQi = buildHorseCutoutTexture(horseQiImg, 'qi')
  texturesReady = true
}

function dispatchLaneSpan(total) {
  const n = Math.max(1, total)
  return props.venue === 'dispatch' ? Math.max(8, n * 3.2) : 17.5
}

function horseLaneZ(index, total) {
  const span = dispatchLaneSpan(total)
  if (total <= 1) return 0
  const start = -span / 2
  const gap = span / Math.max(total - 1, 1)
  return start + index * gap
}

function disposeObject3D(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose()
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach((m) => m?.dispose?.())
      else o.material.dispose()
    }
  })
}

function rebuildDispatchTethers(count) {
  if (!dispatchTetherGroup) return
  const n = Math.max(1, Math.min(count, 8))
  while (dispatchTetherGroup.children.length) {
    const child = dispatchTetherGroup.children[0]
    dispatchTetherGroup.remove(child)
    disposeObject3D(child)
  }

  const span = Math.max(8, n * 3.2)
  const slotZs = Array.from({ length: n }, (_, i) => horseLaneZ(i, n))
  const dividerZs = Array.from({ length: n + 1 }, (_, i) => -span / 2 + (i * span) / n)

  const hayMat = new THREE.MeshStandardMaterial({ color: 0xd8bc6e, roughness: 0.92 })
  const hayMatDeep = new THREE.MeshStandardMaterial({ color: 0xc4a35a, roughness: 0.95 })
  const stallMat = new THREE.MeshStandardMaterial({ color: 0x8a6644, roughness: 0.82 })

  for (const x of [DISPATCH_TJ_X, DISPATCH_QI_X]) {
    const hayPad = new THREE.Mesh(new THREE.PlaneGeometry(4.2, span + 1.5), hayMat)
    hayPad.rotation.x = -Math.PI / 2
    hayPad.position.set(x, 0.05, 0)
    dispatchTetherGroup.add(hayPad)
    const hayScatter = new THREE.Mesh(new THREE.PlaneGeometry(3.6, span + 0.5), hayMatDeep)
    hayScatter.rotation.x = -Math.PI / 2
    hayScatter.position.set(x, 0.055, 0.15)
    dispatchTetherGroup.add(hayScatter)
  }

  for (const wallX of [-DISPATCH_TETHER_WALL_X, DISPATCH_TETHER_WALL_X]) {
    const horseX = wallX < 0 ? DISPATCH_TJ_X : DISPATCH_QI_X
    dividerZs.forEach((z) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.14), stallMat)
      post.position.set(wallX, 0.72, z)
      dispatchTetherGroup.add(post)
    })
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, span + 0.8), stallMat)
    beam.position.set(wallX, 1.45, 0)
    dispatchTetherGroup.add(beam)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.55, span + 0.8), stallMat)
    rail.position.set(wallX + (wallX < 0 ? 0.35 : -0.35), 0.55, 0)
    dispatchTetherGroup.add(rail)
    slotZs.forEach((z) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 6, 12), stallMat)
      ring.rotation.y = Math.PI / 2
      ring.position.set(horseX + (wallX < 0 ? -0.55 : 0.55), 1.05, z)
      dispatchTetherGroup.add(ring)
    })
  }
}

/** ?????????????????????? */
const DISPATCH_TJ_X = -8.2
const DISPATCH_QI_X = 8.2
const DISPATCH_TETHER_WALL_X = 9.35

function makeHorseTagTexture(index, power, side) {
  const key = `${side}-${index}-${power}-round-v4`
  const cached = tagTextureCache.get(key)
  if (cached) return cached

  const canvas = document.createElement('canvas')
  canvas.width = 192
  canvas.height = 108
  const ctx = canvas.getContext('2d')
  const color = side === 'tianji' ? '#2e6b8a' : '#9b2d2d'

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = 'rgba(20, 20, 20, 0.82)'
  ctx.beginPath()
  const r = 14
  ctx.moveTo(r, 0)
  ctx.lineTo(canvas.width - r, 0)
  ctx.quadraticCurveTo(canvas.width, 0, canvas.width, r)
  ctx.lineTo(canvas.width, canvas.height - r)
  ctx.quadraticCurveTo(canvas.width, canvas.height, canvas.width - r, canvas.height)
  ctx.lineTo(r, canvas.height)
  ctx.quadraticCurveTo(0, canvas.height, 0, canvas.height - r)
  ctx.lineTo(0, r)
  ctx.quadraticCurveTo(0, 0, r, 0)
  ctx.fill()

  ctx.fillStyle = '#f8e9b2'
  ctx.font = '700 22px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(roundName(index), canvas.width / 2, 28)

  ctx.fillStyle = '#ffffff'
  ctx.font = '900 42px sans-serif'
  ctx.fillText(String(power), canvas.width / 2, 66)

  ctx.fillStyle = color
  ctx.font = '700 20px sans-serif'
  ctx.fillText(horseSideLabel(side), canvas.width / 2, 92)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  tagTextureCache.set(key, texture)
  return texture
}

function makePowerLabel(index, power, side) {
  const texture = makeHorseTagTexture(index, power, side)
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  })
  const sprite = new THREE.Sprite(material)
  sprite.position.set(0, 3.2, 0.1)
  sprite.scale.set(2.55, 1.45, 1)
  sprite.renderOrder = 20
  sprite.userData.isHorseTag = true
  return sprite
}

function createHorseBillboard(side, power, index) {
  const group = new THREE.Group()
  group.userData = { side, power, index, selectable: true }

  const tex = side === 'tianji' ? horseTextureTj : horseTextureQi
  const ratio = maxPower.value > 0 ? power / maxPower.value : 0.65
  const height = 2.25 + ratio * 2.25
  const width = height * 0.92

  const faceGeo = new THREE.PlaneGeometry(width, height)
  const faceMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    opacity: 0.99,
  })

  const frontMesh = new THREE.Mesh(faceGeo, faceMat)
  frontMesh.position.set(0, height * 0.48, 0)
  group.add(frontMesh)

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(width * 0.34, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(0, 0.04, 0)
  shadow.scale.set(1.1, 0.62, 1)
  group.add(shadow)

  if (side === 'qi') {
    frontMesh.scale.x = -1
  }

  const label = makePowerLabel(index, power, side)
  group.add(label)

  group.userData.mesh = frontMesh
  group.userData.baseY = frontMesh.position.y
  group.userData.height = height
  return group
}

function buildEnvironment() {
  envGroup = new THREE.Group()

  const earthMat = new THREE.MeshStandardMaterial({
    color: 0xd4bc8a,
    roughness: 0.97,
    metalness: 0,
  })
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xddc49a,
    roughness: 0.82,
  })
  const infieldMat = new THREE.MeshStandardMaterial({ color: 0xb8a878, roughness: 0.95 })
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc8b8a0, roughness: 0.88 })
  const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0xa89880, roughness: 0.9 })
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.9 })
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.86 })
  const dryGrassMat = new THREE.MeshStandardMaterial({ color: 0x9a9a62, roughness: 0.98 })

  const groundGeo = new THREE.PlaneGeometry(120, 100, 48, 36)
  displaceArenaGround(groundGeo)
  const field = new THREE.Mesh(groundGeo, earthMat)
  field.rotation.x = -Math.PI / 2
  field.receiveShadow = true
  envGroup.add(field)

  const infield = new THREE.Mesh(new THREE.CircleGeometry(9.5, 48), infieldMat)
  infield.rotation.x = -Math.PI / 2
  infield.position.y = 0.04
  envGroup.add(infield)

  const shrubs = [
    [-42, 32, 1.4],
    [44, 28, 1.2],
    [-40, -30, 1.5],
    [42, -28, 1.3],
    [-28, 38, 1],
    [30, 36, 1.1],
  ]
  shrubs.forEach(([px, pz, r]) => {
    const gy = sampleArenaGroundHeight(px, pz)
    const bush = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), dryGrassMat)
    bush.scale.set(1.1, 0.55, 1)
    bush.position.set(px, gy + 0.2, pz)
    envGroup.add(bush)
  })

  addStadiumTrackLoop(envGroup, sandMat)
  addStadiumStoneWall(envGroup, stoneDarkMat)
  addTrackStartFinishLines(envGroup)
  buildHippodromeGrandstand(envGroup, stoneMat, woodMat, roofMat)

  const skyGeo = new THREE.SphereGeometry(140, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2)
  const skyMat = new THREE.MeshBasicMaterial({
    color: TRACK_SKY_COLOR,
    side: THREE.BackSide,
  })
  const sky = new THREE.Mesh(skyGeo, skyMat)
  sky.position.y = -4
  envGroup.add(sky)

  scene.add(envGroup)

  trackLightsGroup = new THREE.Group()
  trackLightsGroup.add(new THREE.HemisphereLight(0xfff6e8, 0xc4a878, 0.95))
  const sun = new THREE.DirectionalLight(0xffe8c8, 1.05)
  sun.position.set(-28, 38, 22)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.near = 2
  sun.shadow.camera.far = 100
  sun.shadow.camera.left = -45
  sun.shadow.camera.right = 45
  sun.shadow.camera.top = 45
  sun.shadow.camera.bottom = -45
  trackLightsGroup.add(sun)
  const fill = new THREE.DirectionalLight(0xfff0dc, 0.32)
  fill.position.set(16, 18, -12)
  trackLightsGroup.add(fill)
  scene.add(trackLightsGroup)
}

function buildDispatchRoom() {
  dispatchGroup = new THREE.Group()

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 14),
    new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 0.88 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = 0.02
  dispatchGroup.add(floor)

  dispatchTetherGroup = new THREE.Group()
  dispatchGroup.add(dispatchTetherGroup)
  rebuildDispatchTethers(3)

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x6b5544, roughness: 0.9 })
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(22, 5, 0.35), wallMat)
  backWall.position.set(0, 2.5, -7)
  dispatchGroup.add(backWall)
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5, 14), wallMat)
  sideL.position.set(-11, 2.5, 0)
  dispatchGroup.add(sideL)
  const sideR = sideL.clone()
  sideR.position.x = 11
  dispatchGroup.add(sideR)

  const table = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.18, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x8a6644 }),
  )
  table.position.set(0, 0.85, -2.2)
  dispatchGroup.add(table)

  const scroll = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xf2e6c8, side: THREE.DoubleSide }),
  )
  scroll.position.set(0, 1.05, -2.15)
  scroll.rotation.x = -0.35
  dispatchGroup.add(scroll)

  const torchMat = new THREE.MeshStandardMaterial({
    color: 0xffc14d,
    emissive: 0xff8c00,
    emissiveIntensity: 0.65,
  })
  for (const x of [-9, 9]) {
    const torch = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.5, 8), torchMat)
    torch.position.set(x, 2.2, -6.2)
    dispatchGroup.add(torch)
  }

  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x9b2d2d, side: THREE.DoubleSide }),
  )
  banner.position.set(0, 3.6, -6.7)
  dispatchGroup.add(banner)

  const bannerEl = document.createElement('div')
  bannerEl.className = 'race3d-dispatch-title'
  bannerEl.textContent = Z.dispatchRoom
  const bannerLbl = new CSS2DObject(bannerEl)
  bannerLbl.position.set(0, 4.1, -6.7)
  dispatchGroup.add(bannerLbl)

  dispatchGroup.add(new THREE.AmbientLight(0xfff4e8, 0.78))
  dispatchGroup.add(new THREE.HemisphereLight(0xfff8f0, 0x9a7b5c, 0.72))
  const warm = new THREE.PointLight(0xffd9a0, 1.45, 36)
  warm.position.set(0, 4.5, 0)
  dispatchGroup.add(warm)
  const fill = new THREE.DirectionalLight(0xfff6e8, 0.55)
  fill.position.set(6, 12, 10)
  dispatchGroup.add(fill)

  dispatchGroup.visible = false
  scene.add(dispatchGroup)
}

function applyVenue() {
  const isDispatch = props.venue === 'dispatch'
  const photoTrack = isPhotoArenaTrack()
  if (envGroup) envGroup.visible = !isDispatch && !photoTrack
  if (trackLightsGroup) trackLightsGroup.visible = !isDispatch
  if (dispatchGroup) dispatchGroup.visible = isDispatch
  raceMarkers.forEach((m) => {
    m.visible = !isDispatch && !photoTrack
  })
  characterFigures.forEach((m) => {
    m.visible = !isDispatch && !photoTrack
  })
  if (glowRing) glowRing.visible = true
  if (scene) {
    if (isDispatch) {
      scene.background = new THREE.Color(0x6e5c4c)
      scene.fog = new THREE.Fog(0x7a6a58, 22, 58)
    } else if (photoTrack) {
      scene.background = null
      scene.fog = null
    } else {
      scene.background = new THREE.Color(TRACK_SKY_COLOR)
      scene.fog = new THREE.Fog(TRACK_FOG_COLOR, 58, 128)
    }
  }
  if (renderer) {
    if (photoTrack) {
      renderer.setClearColor(0x000000, 0)
      renderer.toneMappingExposure = 1.08
      renderer.shadowMap.enabled = false
    } else {
      renderer.setClearColor(TRACK_SKY_COLOR, 1)
      renderer.toneMappingExposure = isDispatch ? 1.22 : 1.1
      renderer.shadowMap.enabled = !isDispatch
    }
  }
  if (isDispatch) {
    cameraMode.value = 'dispatch'
    applyCameraPreset('dispatch', true)
  } else {
    cameraMode.value = 'track'
    applyCameraPreset('track', true)
    if (controls) {
      controls.enableRotate = true
      controls.enableZoom = true
      controls.enablePan = true
    }
  }
  layoutAllHorses()
  syncPowerBars()
}

function buildFlagMarker(x, z, color, title, sub) {
  const g = new THREE.Group()
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 0.88 })
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.9 })
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.38, 10), stoneMat)
  base.position.y = 0.19
  g.add(base)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.5, 8), woodMat)
  pole.position.y = 2.05
  g.add(pole)
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.75),
    new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide }),
  )
  flag.position.set(0.85, 3.35, 0)
  flag.rotation.z = -0.12
  g.add(flag)
  g.position.set(x, TRACK_SURFACE_Y, z)

  const el = document.createElement('div')
  el.className = 'race3d-race-flag'
  el.innerHTML = `<strong>${title}</strong><span>${sub}</span>`
  const lbl = new CSS2DObject(el)
  lbl.position.set(0, 3.6, 0)
  g.add(lbl)

  scene.add(g)
  raceMarkers.push(g)
  return g
}

function createCharacterFigure(name, robeColor, x, z, faceY) {
  const g = new THREE.Group()
  const robe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.62, 1.75, 10),
    new THREE.MeshStandardMaterial({ color: robeColor, roughness: 0.85 }),
  )
  robe.position.y = 0.88
  g.add(robe)
  const belt = new THREE.Mesh(
    new THREE.TorusGeometry(0.48, 0.06, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xc9a227 }),
  )
  belt.rotation.x = Math.PI / 2
  belt.position.y = 1.05
  g.add(belt)
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xf0d8b8 }),
  )
  head.position.y = 2
  g.add(head)
  const hat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.32, 0.28, 8),
    new THREE.MeshStandardMaterial({ color: 0x2c2420 }),
  )
  hat.position.y = 2.28
  g.add(hat)
  g.position.set(x, 0, z)
  g.rotation.y = faceY

  const el = document.createElement('div')
  el.className = 'race3d-character-name'
  el.textContent = name
  const lbl = new CSS2DObject(el)
  lbl.position.set(0, 2.75, 0)
  g.add(lbl)

  scene.add(g)
  characterFigures.push(g)
  return g
}

function buildRaceMarkers() {
  buildFlagMarker(0, TRACK_START_Z, 0x2e8b57, Z.startLine, Z.startSub)
  buildFlagMarker(0, TRACK_FINISH_Z, 0xc9a227, Z.finishLine, Z.finishSub)
}

function buildCharacters() {
  const standY = 4.8
  createCharacterFigure(Z.tianji, 0x3d7ea6, 14.5, -5, -Math.PI / 2)
  createCharacterFigure(Z.qi, 0x9b2d2d, 14.5, 5, -Math.PI / 2)
  characterFigures[0].position.y = standY
  characterFigures[1].position.y = standY
}

function clearHorseUnits(list) {
  while (list.length) {
    const u = list.pop()
    scene.remove(u)
    u.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) {
        if (Array.isArray(o.material)) {
          o.material.forEach((m) => m?.dispose?.())
        } else {
          o.material.dispose()
        }
      }
    })
  }
}

function syncHorseLineup() {
  if (!scene || !texturesReady) return

  clearHorseUnits(tianjiHorseUnits)
  clearHorseUnits(qiHorseUnits)

  props.tianjiLineup.forEach((p, i) => {
    const power = Number(p)
    const unit = createHorseBillboard('tianji', power, i)
    tianjiHorseUnits.push(unit)
    scene.add(unit)
  })

  props.qiLineup.forEach((p, i) => {
    const power = Number(p)
    const unit = createHorseBillboard('qi', power, i)
    qiHorseUnits.push(unit)
    scene.add(unit)
  })

  layoutAllHorses()
  syncPowerBars()
}

function layoutAllHorses() {
  const total = Math.max(props.tianjiLineup.length, props.qiLineup.length, 1)
  const decision = cameraMode.value === 'decision' && props.venue !== 'dispatch'
  const dispatch = props.venue === 'dispatch'

  tianjiHorseUnits.forEach((u, i) => {
    const z = horseLaneZ(i, total)
    if (dispatch) {
      u.position.set(DISPATCH_TJ_X, 0, z)
      u.rotation.y = Math.PI / 2
    } else if (decision) {
      u.position.set(-6.2, 0, z)
      u.rotation.y = Math.PI / 2
    } else {
      u.position.set(TJ_LANE_X, horseGroundY(), z)
      u.rotation.y = 0
    }
    if (dragReorder?.unit !== u) {
      const active = props.activeRoundIndex === i
      setHorseHighlight(u, active)
    }
  })

  qiHorseUnits.forEach((u, i) => {
    const z = horseLaneZ(i, total)
    if (dispatch) {
      u.position.set(DISPATCH_QI_X, 0, z)
      u.rotation.y = -Math.PI / 2
    } else if (decision) {
      u.position.set(6.2, 0, z)
      u.rotation.y = -Math.PI / 2
    } else {
      u.position.set(QIN_LANE_X, horseGroundY(), z)
      u.rotation.y = 0
    }
    if (dragReorder?.unit !== u) {
      const active = props.activeRoundIndex === i
      setHorseHighlight(u, active)
    }
  })
}

function pickHorseUnit(clientX, clientY) {
  if (!renderer || !camera) return null
  const rect = renderer.domElement.getBoundingClientRect()
  _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
  _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
  _raycaster.setFromCamera(_pointer, camera)
  const meshes = []
  ;[...tianjiHorseUnits, ...qiHorseUnits].forEach((g) => {
    if (g.userData.mesh) meshes.push(g.userData.mesh)
  })
  const hits = _raycaster.intersectObjects(meshes, true)
  if (!hits.length) return null
  return hits[0].object.parent
}

function dropIndexForZ(side, z) {
  const total =
    side === 'tianji' ? tianjiHorseUnits.length : qiHorseUnits.length
  if (total <= 1) return 0
  let best = 0
  let bestDist = Infinity
  for (let i = 0; i < total; i++) {
    const laneZ = horseLaneZ(i, total)
    const d = Math.abs(z - laneZ)
    if (d < bestDist) {
      bestDist = d
      best = i
    }
  }
  return best
}

function pointerWorldOnPlane(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect()
  _pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
  _pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
  _raycaster.setFromCamera(_pointer, camera)
  return _raycaster.ray.intersectPlane(_dragPlane, _dragHit) ? _dragHit.clone() : null
}

function setHorseHighlight(unit, active) {
  const mesh = unit.userData.mesh
  if (!mesh) return
  const base = unit.userData.baseY ?? mesh.position.y
  mesh.position.y = active ? base + 0.35 : base
  mesh.material.opacity = active ? 1 : 0.84
  const tag = unit.children.find((c) => c.userData?.isHorseTag)
  if (tag?.material) {
    tag.material.opacity = active ? 1 : 0.92
    tag.scale.set(active ? 2.75 : 2.55, active ? 1.58 : 1.45, 1)
  }
}

function syncPowerBars() {
  if (powerBarGroup) {
    scene.remove(powerBarGroup)
    powerBarGroup.traverse((o) => {
      if (o.geometry) o.geometry.dispose()
      if (o.material) o.material.dispose()
    })
    powerBarGroup = null
  }
  if (cameraMode.value !== 'decision') return

  powerBarGroup = new THREE.Group()
  const n = Math.max(tianjiHorseUnits.length, qiHorseUnits.length)
  const barMaxH = 5

  for (let i = 0; i < n; i++) {
    const z = horseLaneZ(i, n)
    const tPow = Number(props.tianjiLineup[i] ?? 0)
    const qPow = Number(props.qiLineup[i] ?? 0)
    const tH = maxPower.value ? (tPow / maxPower.value) * barMaxH : 0
    const qH = maxPower.value ? (qPow / maxPower.value) * barMaxH : 0

    if (tPow) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, tH, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x3d7ea6, transparent: true, opacity: 0.75 }),
      )
      bar.position.set(-7.2, tH / 2, z)
      powerBarGroup.add(bar)
    }
    if (qPow) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, qH, 0.5),
        new THREE.MeshStandardMaterial({ color: 0xa63d3d, transparent: true, opacity: 0.75 }),
      )
      bar.position.set(7.2, qH / 2, z)
      powerBarGroup.add(bar)
    }

    const tag = powerCompareTag(tPow, qPow)
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-5.5, 0.2, z),
      new THREE.Vector3(5.5, 0.2, z),
    ])
    const line = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0xc9a227, transparent: true, opacity: 0.5 }),
    )
    powerBarGroup.add(line)

    const el = document.createElement('div')
    el.className = 'race3d-cmp-tag'
    el.textContent = cmpLineTag(i, tag)
    const lbl = new CSS2DObject(el)
    lbl.position.set(0, 0.5, z)
    powerBarGroup.add(lbl)
  }

  scene.add(powerBarGroup)
}

function applyCameraPreset(mode, instant = false) {
  const preset = CAMERA_PRESETS[mode]
  if (!preset || !camera || !controls) return

  _camTo.set(...preset.pos)
  _tgtTo.set(...preset.target)

  if (instant) {
    camera.position.copy(_camTo)
    controls.target.copy(_tgtTo)
    camera.fov = preset.fov
    camera.updateProjectionMatrix()
    controls.minPolarAngle = preset.minPolar
    controls.maxPolarAngle = preset.maxPolar
    controls.minDistance = preset.minDist
    controls.maxDistance = preset.maxDist
    if (mode === 'decision') controls.enableRotate = false
    else controls.enableRotate = true
    controls.update()
    return
  }

  _camFrom.copy(camera.position)
  _tgtFrom.copy(controls.target)
  const startFov = camera.fov
  const endFov = preset.fov
  let t0 = performance.now()

  if (camAnim) cancelAnimationFrame(camAnim)
  const step = (now) => {
    const k = Math.min(1, (now - t0) / CAM_SWITCH_MS)
    const ease = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
    camera.position.lerpVectors(_camFrom, _camTo, ease)
    controls.target.lerpVectors(_tgtFrom, _tgtTo, ease)
    camera.fov = startFov + (endFov - startFov) * ease
    camera.updateProjectionMatrix()
    controls.minPolarAngle = preset.minPolar
    controls.maxPolarAngle = preset.maxPolar
    controls.minDistance = preset.minDist
    controls.maxDistance = preset.maxDist
    controls.enableRotate = mode !== 'decision'
    controls.update()
    if (k < 1) camAnim = requestAnimationFrame(step)
    else camAnim = null
  }
  camAnim = requestAnimationFrame(step)
}

function showFloatOutcome(text, delta) {
  if (floatLabel) scene.remove(floatLabel)
  const el = document.createElement('div')
  el.className = 'race3d-float-outcome'
  if (delta > 0) el.classList.add('win')
  else if (delta < 0) el.classList.add('lose')
  else el.classList.add('draw')
  el.textContent = text
  floatLabel = new CSS2DObject(el)
  floatLabel.position.set(0, 4, 0)
  scene.add(floatLabel)
  setTimeout(() => {
    if (floatLabel) {
      scene.remove(floatLabel)
      floatLabel = null
    }
  }, 900)
}

function raceFinishMs(power) {
  const p = Math.max(Number(power) || 0, 40)
  return Math.min(RACE_MAX_MS, Math.max(RACE_MIN_MS, (2600 * RACE_REF_POWER) / p))
}

function raceZAt(elapsedMs, power) {
  const dur = raceFinishMs(power)
  const k = Math.min(1, elapsedMs / dur)
  const ease = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
  return TRACK_START_Z + TRACK_LEN * ease
}

function setAllHorsesVisible(show) {
  ;[...tianjiHorseUnits, ...qiHorseUnits].forEach((u) => {
    u.visible = show
  })
}

function animateRound(data, roundIndex) {
  if (!data || roundIndex < 0) return
  if (props.venue !== 'track') return
  const tUnit = tianjiHorseUnits[roundIndex]
  const qUnit = qiHorseUnits[roundIndex]
  if (!tUnit || !qUnit) return

  if (raceAnim) {
    cancelAnimationFrame(raceAnim)
    raceAnim = null
  }

  const tPow = Number(data.studentT ?? data.t ?? 0)
  const qPow = Number(data.q ?? 0)
  const totalMs = Math.max(raceFinishMs(tPow), raceFinishMs(qPow)) + 350

  setAllHorsesVisible(false)
  tUnit.visible = true
  qUnit.visible = true
  const gy = horseGroundY()
  tUnit.position.set(TJ_LANE_X, gy, TRACK_START_Z)
  qUnit.position.set(QIN_LANE_X, gy, TRACK_START_Z)
  tUnit.rotation.y = 0
  qUnit.rotation.y = 0

  animating.value = true
  setHorseHighlight(tUnit, true)
  setHorseHighlight(qUnit, true)

  if (glowRing) {
    glowRing.position.set(0, gy + 0.05, TRACK_FINISH_Z)
    glowRing.material.opacity = 0.15
    glowRing.scale.setScalar(1)
  }

  const t0 = performance.now()

  const step = (now) => {
    const elapsed = now - t0
    const zT = raceZAt(elapsed, tPow)
    const zQ = raceZAt(elapsed, qPow)
    tUnit.position.set(TJ_LANE_X, gy, zT)
    qUnit.position.set(QIN_LANE_X, gy, zQ)

    const leadZ = Math.max(zT, zQ)
    if (glowRing) {
      glowRing.position.set(0, gy + 0.05, leadZ)
      glowRing.material.opacity = 0.2 + Math.min(0.45, elapsed / totalMs)
    }

    if (elapsed < totalMs) {
      raceAnim = requestAnimationFrame(step)
    } else {
      raceAnim = null
      animating.value = false
      tUnit.position.set(TJ_LANE_X, gy, TRACK_FINISH_Z)
      qUnit.position.set(QIN_LANE_X, gy, TRACK_FINISH_Z)
      showFloatOutcome(resultText.value, data.delta ?? 0)
      flashOutcome.value = data.delta
      setTimeout(() => {
        flashOutcome.value = null
      }, 1000)
      if (glowRing) glowRing.material.opacity = 0
      const isLastRound = roundIndex >= Math.max(props.totalRounds, 1) - 1
      if (isLastRound) {
        setAllHorsesVisible(true)
        layoutAllHorses()
      }
    }
  }
  raceAnim = requestAnimationFrame(step)
}

function setCameraMode(mode) {
  if (props.venue === 'dispatch' && mode !== 'dispatch') return
  cameraMode.value = mode
  applyCameraPreset(mode)
  if (controls && mode !== 'decision') {
    controls.enableRotate = true
    controls.enableZoom = true
    controls.enablePan = true
  }
  layoutAllHorses()
  syncPowerBars()
}

function onCanvasClick(ev) {
  if (!renderer || !camera || props.enableDragReorder) return
  const hit = pickHorseUnit(ev.clientX, ev.clientY)
  if (!hit) return
  selectedSide.value = hit.userData?.side ?? null
  const all = [...tianjiHorseUnits, ...qiHorseUnits]
  all.forEach((u) => setHorseHighlight(u, u === hit))
}

function onPointerDown(ev) {
  if (!props.enableDragReorder || !renderer) return
  const unit = pickHorseUnit(ev.clientX, ev.clientY)
  if (!unit?.userData?.side) return
  dragReorder = {
    side: unit.userData.side,
    index: unit.userData.index,
    unit,
    offset: new THREE.Vector3(),
  }
  const world = pointerWorldOnPlane(ev.clientX, ev.clientY)
  if (world) dragReorder.offset.copy(unit.position).sub(world)
  setHorseHighlight(unit, true)
  controls.enabled = false
  ev.preventDefault()
}

function onPointerMove(ev) {
  if (!dragReorder) return
  const world = pointerWorldOnPlane(ev.clientX, ev.clientY)
  if (!world) return
  const u = dragReorder.unit
  const x =
    props.venue === 'dispatch'
      ? dragReorder.side === 'tianji'
        ? DISPATCH_TJ_X
        : DISPATCH_QI_X
      : u.position.x
  u.position.set(x, 0, world.z + dragReorder.offset.z)
  setHorseHighlight(u, true)
}

function onPointerUp(ev) {
  if (!dragReorder) return
  const { side, index, unit } = dragReorder
  const to = dropIndexForZ(side, unit.position.z)
  controls.enabled = true
  dragReorder = null
  layoutAllHorses()
  if (to !== index) emit('reorder', { side, from: index, to })
}

function bindPointerHandlers() {
  const el = renderer?.domElement
  if (!el) return
  el.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
}

function unbindPointerHandlers() {
  const el = renderer?.domElement
  if (el) el.removeEventListener('pointerdown', onPointerDown)
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
}

function animate() {
  rafId = requestAnimationFrame(animate)
  const dt = clock.getDelta()
  controls?.update()

  const all = [...tianjiHorseUnits, ...qiHorseUnits]
  if (camera && all.length) {
    all.forEach((g) => {
      const mesh = g.userData.mesh
      if (!mesh) return
      mesh.getWorldPosition(_billboardVec)
      mesh.lookAt(camera.position.x, _billboardVec.y, camera.position.z)
      const active = g.children.some((c) => c.userData?.isHorseTag && c.material?.opacity === 1)
      if (active && !animating.value) {
        const bobY = (g.userData.baseY ?? mesh.position.y) + Math.sin(clock.elapsedTime * 4) * 0.06
        mesh.position.y = bobY
      }
    })
  }

  if (meetMarker && animating.value) {
    meetMarker.rotation.z += dt * 2
  }

  renderer?.render(scene, camera)
  labelRenderer?.render(scene, camera)
}

async function initThree() {
  const wrap = canvasWrapRef.value
  if (!wrap) return

  await loadTextures()

  scene = new THREE.Scene()
  scene.background = new THREE.Color(TRACK_SKY_COLOR)
  scene.fog = new THREE.Fog(TRACK_FOG_COLOR, 58, 128)

  const w = wrap.clientWidth || 640
  const h = wrap.clientHeight || 360
  camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 200)
  camera.position.set(26, 22, 26)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(w, h)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  wrap.appendChild(renderer.domElement)
  renderer.domElement.addEventListener('click', onCanvasClick)
  bindPointerHandlers()

  labelRenderer = new CSS2DRenderer()
  labelRenderer.setSize(w, h)
  labelRenderer.domElement.className = 'race3d-label-layer'
  wrap.appendChild(labelRenderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.06
  controls.enableRotate = true
  controls.enableZoom = true
  controls.enablePan = true
  controls.target.set(0, 0.5, 0)

  buildEnvironment()
  buildDispatchRoom()
  buildRaceMarkers()
  buildCharacters()
  applyVenue()

  glowRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.6, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    }),
  )
  glowRing.rotation.x = -Math.PI / 2
  scene.add(glowRing)

  syncHorseLineup()
  applyCameraPreset(cameraMode.value, true)
  animate()

  resizeObs = new ResizeObserver(() => {
    const nw = wrap.clientWidth
    const nh = wrap.clientHeight
    if (!nw || !nh) return
    camera.aspect = nw / nh
    camera.updateProjectionMatrix()
    renderer.setSize(nw, nh)
    labelRenderer.setSize(nw, nh)
  })
  resizeObs.observe(wrap)
}

function disposeThree() {
  if (camAnim) cancelAnimationFrame(camAnim)
  if (raceAnim) cancelAnimationFrame(raceAnim)
  if (rafId) cancelAnimationFrame(rafId)
  resizeObs?.disconnect()

  clearHorseUnits(tianjiHorseUnits)
  clearHorseUnits(qiHorseUnits)
  campMarkers.forEach((m) => scene?.remove(m))
  campMarkers.length = 0
  raceMarkers.forEach((m) => scene?.remove(m))
  raceMarkers.length = 0
  characterFigures.forEach((m) => scene?.remove(m))
  characterFigures.length = 0

  horseTextureTj?.dispose()
  horseTextureQi?.dispose()
  grassTexture?.dispose()
  tagTextureCache.forEach((t) => t?.dispose?.())
  tagTextureCache.clear()

  renderer?.domElement?.removeEventListener('click', onCanvasClick)
  unbindPointerHandlers()
  renderer?.dispose()
  renderer?.domElement?.remove()
  labelRenderer?.domElement?.remove()

  renderer = labelRenderer = scene = camera = controls = null
}

onMounted(() => {
  initThree()
})

onBeforeUnmount(() => {
  disposeThree()
})

watch(
  () => [props.tianjiLineup, props.qiLineup],
  () => syncHorseLineup(),
  { deep: true },
)

watch(
  () => [props.tianjiLineup.length, props.qiLineup.length, props.venue],
  () => {
    const n = Math.max(props.tianjiLineup.length, props.qiLineup.length, 1)
    rebuildDispatchTethers(n)
    if (props.venue === 'dispatch') layoutAllHorses()
  },
)

watch(cameraMode, () => {
  if (props.venue === 'dispatch' && cameraMode.value !== 'dispatch') return
  layoutAllHorses()
  syncPowerBars()
})

watch(
  () => props.venue,
  () => applyVenue(),
)

watch(
  () => props.enableDragReorder,
  (on) => {
    if (controls) controls.enableRotate = !on
  },
)

watch(
  () => props.activeRoundIndex,
  (idx) => {
    layoutAllHorses()
    if (idx >= 0) {
      tianjiHorseUnits.forEach((u, i) => setHorseHighlight(u, i === idx))
      qiHorseUnits.forEach((u, i) => setHorseHighlight(u, i === idx))
    }
  },
)

watch(
  () => [props.activeRoundIndex, props.currentRoundData, visible.value],
  ([idx, data, on], [prevIdx, prevData, prevOn] = []) => {
    if (!on || idx < 0 || !data || !texturesReady) return
    const sameRound = idx === prevIdx
    const sameData = JSON.stringify(data) === JSON.stringify(prevData)
    if (sameRound && sameData && prevOn === on) return
    animateRound(data, idx)
  },
)
</script>

<template>
  <section
    class="race3d-wrap"
    :class="{
      'race3d-wrap--dim': !visible,
      'race3d-wrap--embed': minimalChrome,
      'race3d-wrap--dispatch': venue === 'dispatch',
    }"
  >
    <div v-if="!minimalChrome" class="race3d-head">
      <div>
        <h3 class="race3d-title">
          {{ venue === 'dispatch' ? Z.dispatchTitle : Z.trackTitle }}
        </h3>
        <p class="race3d-lead muted small">
          <template v-if="venue === 'dispatch'">{{ Z.dispatchLead }}</template>
          <template v-else>{{ Z.trackLead }}</template>
        </p>
      </div>
      <div v-if="venue !== 'dispatch'" class="race3d-cam-btns">
        <button type="button" class="btn ghost small" :class="{ active: cameraMode === 'panorama' }" @click="setCameraMode('panorama')">{{ Z.panorama }}</button>
        <button type="button" class="btn ghost small" :class="{ active: cameraMode === 'track' }" @click="setCameraMode('track')">{{ Z.trackCam }}</button>
        <button type="button" class="btn ghost small" :class="{ active: cameraMode === 'decision' }" @click="setCameraMode('decision')">{{ Z.decisionCam }}</button>
      </div>
    </div>

    <div v-if="!visible && !minimalChrome" class="race3d-placeholder muted">{{ Z.placeholder }}</div>

    <div
      ref="canvasWrapRef"
      class="race3d-canvas-wrap"
      :class="{
        'race3d-canvas-wrap--dispatch': venue === 'dispatch',
        'race3d-canvas-wrap--arena': venue === 'track',
      }"
    >
      <aside v-if="visible && tianjiLineup.length" class="race3d-side-board side-tianji">
        <header class="side-board-head">{{ Z.tianji }}</header>
        <p class="side-board-sub muted small">{{ Z.tianjiSub }}</p>
        <ul class="side-board-list">
          <li
            v-for="(power, i) in tianjiLineup"
            :key="`tj-${i}-${power}`"
            class="side-board-item"
            :class="{ active: activeRoundIndex === i, 'side-win': roundOutcome(i)?.side === 'tianji' }"
          >
            <span class="side-horse-no">{{ roundLabel(i) }}</span>
            <div class="side-item-right">
              <strong class="side-power">{{ power }}</strong>
              <span v-if="roundOutcome(i)" class="side-outcome" :class="roundOutcome(i).side">
                {{ roundOutcome(i).label }}
              </span>
            </div>
          </li>
        </ul>
      </aside>
      <aside v-if="visible && qiLineup.length" class="race3d-side-board side-qin">
        <header class="side-board-head">{{ Z.qi }}</header>
        <p class="side-board-sub muted small">{{ Z.qiSub }}</p>
        <ul class="side-board-list">
          <li
            v-for="(power, i) in qiLineup"
            :key="`qin-${i}-${power}`"
            class="side-board-item"
            :class="{ active: activeRoundIndex === i, 'side-win': roundOutcome(i)?.side === 'qi' }"
          >
            <span class="side-horse-no">{{ roundLabel(i) }}</span>
            <div class="side-item-right">
              <strong class="side-power">{{ power }}</strong>
              <span v-if="roundOutcome(i)" class="side-outcome" :class="roundOutcome(i).side">
                {{ roundOutcome(i).label }}
              </span>
            </div>
          </li>
        </ul>
      </aside>
      <div v-if="flashOutcome != null" class="race3d-flash" :class="{ win: flashOutcome > 0, lose: flashOutcome < 0, draw: flashOutcome === 0 }">{{ resultText }}</div>
      <div v-if="cameraMode === 'decision' && venue !== 'dispatch'" class="race3d-decision-panel">
        <div class="decision-title">{{ decisionTitle(displayRound) }}</div>
        <div v-for="row in compareRows" :key="row.round" class="decision-row">
          <span class="mono">{{ compareRoundLabel(row.round) }}</span>
          <div class="bar-wrap bar-tj"><div class="bar-fill" :style="{ width: `${row.tPct}%` }" /><span>{{ row.t }}</span></div>
          <span class="cmp-tag">{{ row.tag }}</span>
          <div class="bar-wrap bar-qi"><div class="bar-fill" :style="{ width: `${row.qPct}%` }" /><span>{{ row.q }}</span></div>
        </div>
      </div>
    </div>

    <div v-if="visible && !minimalChrome" ref="hudRef" class="race3d-hud">
      <div class="race3d-hud-card"><span class="race3d-hud-label">{{ Z.strategy }}</span><strong>{{ strategyLabel }}</strong></div>
      <div class="race3d-hud-card"><span class="race3d-hud-label">{{ Z.horses }}</span><strong>{{ horsesCountLine(horseCount, totalRounds || horseCount) }}</strong></div>
      <template v-if="venue === 'track'">
        <div class="race3d-hud-card"><span class="race3d-hud-label">{{ Z.roundHud }} {{ displayRound }} {{ Z.roundHudSuffix }}</span><strong>{{ resultText }}</strong></div>
        <div class="race3d-hud-card wide"><span class="race3d-hud-label">{{ Z.battlePower }}</span><span class="mono">{{ powerLine(powerT, powerQ) }}</span></div>
        <div v-if="roundHint" class="race3d-hud-card wide strategy"><span class="race3d-hud-label">{{ Z.pickStrategy }}</span><span>{{ roundHint }}</span></div>
      </template>
      <div v-if="selectedSide && enableDragReorder" class="race3d-hud-card"><span class="race3d-hud-label">{{ Z.selected }}</span><strong>{{ selectedSide === 'tianji' ? Z.tianji : Z.qi }}</strong></div>
      <div v-if="animating" class="race3d-hud-pill">{{ Z.animating }}</div>
    </div>
  </section>
</template>


<style scoped>
.race3d-wrap--embed {
  margin-top: 0;
  padding-top: 0;
  border-top: none;
}
.race3d-canvas-wrap--dispatch {
  background: linear-gradient(180deg, #8a7358 0%, #6e5c4c 50%, #5a4d40 100%);
}
.race3d-canvas-wrap--arena {
  background: #f7f7f7;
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

.race3d-wrap {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px dashed var(--border);
}

.race3d-wrap--dim .race3d-canvas-wrap {
  opacity: 0.5;
  filter: grayscale(0.35);
}

.race3d-head {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 10px;
}

.race3d-title {
  margin: 0 0 6px;
  font-size: 16px;
  color: var(--text-h);
}

.race3d-lead {
  margin: 0;
  max-width: 52rem;
  line-height: 1.65;
}

.race3d-cam-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.race3d-cam-btns .btn.active {
  border-color: var(--brand);
  color: var(--brand);
  background: var(--brand-bg-subtle);
}

.race3d-placeholder {
  text-align: center;
  padding: 12px;
  margin-bottom: 8px;
  background: rgba(255, 255, 255, 0.7);
  border-radius: 8px;
  border: 1px solid var(--border);
}

.race3d-canvas-wrap {
  position: relative;
  width: 100%;
  height: min(440px, 54vh);
  min-height: 320px;
  border-radius: var(--radius-lg);
  overflow: hidden;
  border: 1px solid var(--border);
  background: #2a2a2a;
}

.race3d-wrap--embed .race3d-canvas-wrap {
  height: 100%;
  min-height: 280px;
  border-radius: 0;
  border: none;
}

.race3d-side-board {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 7;
  width: min(108px, 22vw);
  padding: 10px 10px 8px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.9);
  border: 2px solid rgba(0, 0, 0, 0.1);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.2);
  pointer-events: none;
}

.race3d-side-board.side-tianji {
  left: 8px;
  border-color: rgba(61, 126, 166, 0.55);
}

.race3d-side-board.side-qin {
  right: 8px;
  border-color: rgba(155, 45, 45, 0.55);
}

.side-board-head {
  margin: 0;
  font-size: 16px;
  font-weight: 900;
  color: var(--text-h);
  letter-spacing: 0.08em;
}

.side-tianji .side-board-head {
  color: #2e6b8a;
}

.side-qin .side-board-head {
  color: #9b2d2d;
}

.side-board-sub {
  margin: 2px 0 8px;
  font-size: 10px;
}

.side-board-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.side-board-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 5px 7px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.04);
  font-size: 11px;
}

.side-board-item.active {
  background: rgba(201, 162, 39, 0.22);
  box-shadow: inset 0 0 0 1px rgba(201, 162, 39, 0.65);
}

.side-horse-no {
  color: var(--text-muted, #666);
  font-weight: 700;
  white-space: nowrap;
}

.side-item-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.side-outcome {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 6px;
  white-space: nowrap;
}

.side-outcome.tianji {
  background: rgba(26, 122, 58, 0.2);
  color: #1a7a3a;
}

.side-outcome.qi {
  background: rgba(155, 45, 45, 0.2);
  color: #9b2d2d;
}

.side-outcome.draw {
  background: rgba(120, 100, 20, 0.15);
  color: #6b5a10;
}

.side-board-item.side-win {
  box-shadow: inset 0 0 0 1px rgba(201, 162, 39, 0.55);
}

.side-power {
  font-size: 15px;
  font-weight: 900;
  color: var(--text-h);
  font-variant-numeric: tabular-nums;
}

.race3d-canvas-wrap :deep(canvas) {
  display: block;
  width: 100% !important;
  height: 100% !important;
}

.race3d-canvas-wrap :deep(.race3d-label-layer) {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

@media (max-width: 960px) {
  .race3d-side-board {
    width: min(96px, 24vw);
    padding: 8px 8px 6px;
  }

  .race3d-canvas-wrap :deep(.race3d-power-tag) {
    padding: 3px 6px;
    font-size: 10px;
  }

  .race3d-canvas-wrap :deep(.race3d-power-tag strong) {
    font-size: 13px;
  }
}

.race3d-canvas-wrap :deep(.race3d-power-tag) {
  min-width: 58px;
  padding: 4px 8px;
  border-radius: 8px;
  background: rgba(20, 20, 20, 0.72);
  color: #fff;
  font-size: 11px;
  text-align: center;
  white-space: nowrap;
  transform: translate(-50%, -100%);
  pointer-events: none;
}

.race3d-canvas-wrap :deep(.race3d-power-tag em) {
  display: block;
  font-style: normal;
  font-size: 10px;
  font-weight: 700;
  line-height: 1.1;
  opacity: 0.88;
}

.race3d-canvas-wrap :deep(.race3d-power-tag strong) {
  display: block;
  font-size: 15px;
  font-weight: 900;
  line-height: 1.1;
}

.race3d-canvas-wrap :deep(.race3d-power-tag span) {
  font-size: 10px;
  opacity: 0.9;
}

.race3d-canvas-wrap :deep(.race3d-power-tag.active) {
  background: rgba(201, 162, 39, 0.88);
  box-shadow: 0 0 12px rgba(255, 220, 120, 0.5);
}

.race3d-canvas-wrap--arena :deep(.race3d-race-flag) {
  background: rgba(90, 64, 40, 0.88);
  border: 1px solid rgba(201, 162, 39, 0.45);
  color: #f5e6c8;
}

.race3d-canvas-wrap :deep(.race3d-race-flag) {
  padding: 4px 10px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.62);
  color: #fff;
  text-align: center;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.race3d-canvas-wrap :deep(.race3d-race-flag strong) {
  display: block;
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.12em;
}

.race3d-canvas-wrap :deep(.race3d-race-flag span) {
  display: block;
  font-size: 10px;
  opacity: 0.88;
  margin-top: 2px;
}

.race3d-canvas-wrap :deep(.race3d-character-name) {
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.6);
  color: #f5e6c8;
  font-size: 13px;
  font-weight: 900;
  letter-spacing: 0.15em;
  transform: translate(-50%, -50%);
  pointer-events: none;
  border: 1px solid rgba(201, 162, 39, 0.5);
}

.race3d-canvas-wrap :deep(.race3d-cmp-tag) {
  padding: 2px 6px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.85);
  color: #333;
  font-size: 10px;
  font-weight: 800;
  transform: translate(-50%, -50%);
}

.race3d-canvas-wrap :deep(.race3d-float-outcome) {
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 900;
  color: #fff;
  background: rgba(30, 30, 30, 0.85);
  transform: translate(-50%, -50%);
}

.race3d-canvas-wrap :deep(.race3d-float-outcome.win) {
  background: rgba(21, 100, 50, 0.9);
}

.race3d-canvas-wrap :deep(.race3d-float-outcome.lose) {
  background: rgba(140, 35, 35, 0.9);
}

.race3d-canvas-wrap :deep(.race3d-float-outcome.draw) {
  background: rgba(90, 80, 20, 0.9);
}

.race3d-flash {
  position: absolute;
  left: 50%;
  top: 42%;
  transform: translate(-50%, -50%);
  z-index: 8;
  padding: 10px 18px;
  border-radius: 12px;
  font-size: 18px;
  font-weight: 900;
  color: #fff;
  background: rgba(20, 20, 20, 0.82);
  animation: race3d-pop 0.9s ease-out forwards;
  pointer-events: none;
}

.race3d-flash.win {
  background: rgba(21, 100, 50, 0.88);
}

.race3d-flash.lose {
  background: rgba(140, 35, 35, 0.88);
}

.race3d-flash.draw {
  background: rgba(90, 80, 20, 0.88);
}

@keyframes race3d-pop {
  0% {
    opacity: 0;
    transform: translate(-50%, -30%) scale(0.85);
  }
  18% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -90%) scale(1.05);
  }
}

.race3d-decision-panel {
  position: absolute;
  left: 50%;
  bottom: 10px;
  transform: translateX(-50%);
  width: min(92%, 520px);
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.88);
  border: 1px solid rgba(0, 0, 0, 0.12);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
  z-index: 6;
  backdrop-filter: blur(6px);
  pointer-events: none;
}

.decision-title {
  font-size: 12px;
  font-weight: 800;
  color: var(--text-h);
  margin-bottom: 8px;
}

.decision-row {
  display: grid;
  grid-template-columns: 52px 1fr auto 1fr;
  gap: 6px;
  align-items: center;
  font-size: 11px;
  margin-bottom: 4px;
}

.bar-wrap {
  position: relative;
  height: 18px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.06);
  overflow: hidden;
}

.bar-wrap span {
  position: absolute;
  right: 4px;
  top: 50%;
  transform: translateY(-50%);
  font-size: 10px;
  font-weight: 800;
  color: #fff;
  text-shadow: 0 0 3px rgba(0, 0, 0, 0.5);
  z-index: 1;
}

.bar-fill {
  height: 100%;
  border-radius: 6px;
  transition: width 0.2s ease;
}

.bar-tj .bar-fill {
  background: linear-gradient(90deg, #3d7ea6, #5eb3e8);
}

.bar-qi .bar-fill {
  background: linear-gradient(90deg, #a63d3d, #e07070);
}

.cmp-tag {
  font-size: 10px;
  font-weight: 800;
  color: var(--text-h);
  white-space: nowrap;
}

.race3d-hud {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.race3d-hud-card {
  background: var(--surface, #fff);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 8px 12px;
  font-size: 13px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.race3d-hud-card.wide {
  flex: 1;
  min-width: 200px;
}

.race3d-hud-card.strategy {
  border-color: #c9a227;
  background: linear-gradient(135deg, rgba(201, 162, 39, 0.08), transparent);
}

.race3d-hud-label {
  font-size: 11px;
  color: var(--text-muted, #666);
  font-weight: 700;
}

.race3d-hud-pill {
  align-self: center;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--brand-bg-subtle);
  color: var(--brand);
  font-size: 12px;
  font-weight: 700;
}
</style>

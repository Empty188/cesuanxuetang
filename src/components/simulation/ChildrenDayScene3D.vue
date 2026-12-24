<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import {
  CHILDREN_DAY_ACTIVITIES,
  CHILDREN_DAY_ENTRANCE,
} from '../../data/childrenDayActivities.js'

const AVATAR_SCALE = 0.020

// 默认相机（拉近，摊位区放大）
const DEFAULT_CAM_POS  = new THREE.Vector3(0, 12, 22)
const DEFAULT_CAM_LOOK = new THREE.Vector3(0, 0, -2)

const props = defineProps({
  selectedIds:    { type: Array,  default: () => [] },
  currentSlotId:  { type: String, default: null },
  phase:          { type: String, default: 'idle' },
  walkSpeed:      { type: Number, default: 5 },
  stayScale:      { type: Number, default: 1 },
  demoActivityId: { type: String, default: null },
})

const emit = defineEmits(['select-activity'])

const mountRef = ref(null)
const loading  = ref(true)
const loadMsg  = ref('加载场景中…')
const loadPct  = ref(0)

let renderer, labelRenderer, scene, camera, controls, animId
let avatar       = null
let avatarTarget = null
let avatarTurnTarget = null   // 到达后目标旋转角（朝向相机）
let mixer        = null
let walkAction   = null
let stallTemplate = null
const clock = new THREE.Clock()

const hitboxes       = []
const stallGroups    = new Map()
const highlightRings = new Map()
const pulseRings     = new Map()
const dimOverlays    = new Map()

const raycaster = new THREE.Raycaster()
const mouse     = new THREE.Vector2()

let resizeObs
let lastW = 0, lastH = 0

// ─── 重置到默认视角 ───────────────────────────────────────
function resetCamera() {
  if (!camera || !controls) return
  camera.position.copy(DEFAULT_CAM_POS)
  controls.target.copy(DEFAULT_CAM_LOOK)
  controls.update()
}

// ─── 单行简洁标签 ─────────────────────────────────────────
function makeStallLabel(act) {
  const div = document.createElement('div')
  div.className = 'cd3d-stall-label'
  div.innerHTML = `<span class="cd3d-sl-name">${act.name}</span><span class="cd3d-sl-meta">${act.timeLabel} · 排队${act.queueMinutes}分</span>`
  return new CSS2DObject(div)
}

// ─── 场景环境 ─────────────────────────────────────────────
function buildEnvironment() {
  scene.background = new THREE.Color(0x7cc96a)
  scene.fog = new THREE.Fog(0x7cc96a, 45, 90)

  scene.add(new THREE.AmbientLight(0xfff5e0, 0.9))
  const sun = new THREE.DirectionalLight(0xfffcf0, 1.1)
  sun.position.set(12, 30, 14)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  scene.add(sun)
  const fill = new THREE.DirectionalLight(0xd0e8ff, 0.35)
  fill.position.set(-10, 14, -8)
  scene.add(fill)

  // 草地
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshStandardMaterial({ color: 0x72c957, roughness: 0.92 }),
  )
  grass.rotation.x = -Math.PI / 2
  grass.receiveShadow = true
  scene.add(grass)

  // 活动广场
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(22, 60),
    new THREE.MeshStandardMaterial({ color: 0xf5d98e, roughness: 0.8 }),
  )
  plaza.rotation.x = -Math.PI / 2
  plaza.position.y = 0.01
  scene.add(plaza)

  // 装饰同心圆环
  const ringColors = [0xff9966, 0xffcc55, 0x77dd99, 0x88bbff, 0xcc88ff, 0xff8899]
  for (let i = 0; i < 6; i++) {
    const r = 5 + i * 1.5
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r, r + 0.6, 60),
      new THREE.MeshStandardMaterial({
        color: ringColors[i], roughness: 0.7,
        transparent: true, opacity: 0.25, side: THREE.DoubleSide,
      }),
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.02 + i * 0.001
    scene.add(ring)
  }

  // 彩旗
  const flagColors = [0xff5555, 0xffcc33, 0x55cc77, 0x5599ff, 0xff77cc]
  const corners = [[-22, -22], [22, -22], [-22, 18], [22, 18]]
  corners.forEach(([cx, cz], ci) => {
    for (let k = 0; k < 3; k++) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.07, 3.2, 6),
        new THREE.MeshStandardMaterial({ color: 0xffffff }),
      )
      pole.position.set(cx + k * 2.5 - 2.5, 1.6, cz)
      scene.add(pole)
      const flag = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 0.65),
        new THREE.MeshStandardMaterial({ color: flagColors[(ci * 3 + k) % 5], side: THREE.DoubleSide }),
      )
      flag.position.set(cx + k * 2.5 - 2.5 + 0.55, 2.65, cz)
      scene.add(flag)
    }
  })

  // 入口标签
  const gateDiv = document.createElement('div')
  gateDiv.className = 'cd3d-gate-label'
  gateDiv.textContent = '活动入口 14:00–18:00'
  const gateObj = new CSS2DObject(gateDiv)
  gateObj.position.set(CHILDREN_DAY_ENTRANCE.x, 5.0, CHILDREN_DAY_ENTRANCE.z)
  scene.add(gateObj)

  // 入口旗
  const flagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.07, 3, 6),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
  )
  flagPole.position.set(CHILDREN_DAY_ENTRANCE.x + 1.5, 1.5, CHILDREN_DAY_ENTRANCE.z)
  scene.add(flagPole)
  const gateFlag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.75),
    new THREE.MeshStandardMaterial({ color: 0xff5533, side: THREE.DoubleSide }),
  )
  gateFlag.position.set(CHILDREN_DAY_ENTRANCE.x + 2.1, 2.65, CHILDREN_DAY_ENTRANCE.z)
  scene.add(gateFlag)
}

// ─── 加载 stall.glb 原型 ──────────────────────────────────
function loadStallTemplate() {
  return new Promise((resolve) => {
    new GLTFLoader().load(
      '/models/children-day/stall.glb',
      (gltf) => {
        const model = gltf.scene
        // 计算包围盒，缩放让高度 ≈ 2.6 单位
        const box = new THREE.Box3().setFromObject(model)
        const size = new THREE.Vector3()
        box.getSize(size)
        const targetH = 2.6
        const s = size.y > 0.01 ? targetH / size.y : 1
        model.scale.setScalar(s)
        // 底部对齐 y=0
        const box2 = new THREE.Box3().setFromObject(model)
        model.position.y = -box2.min.y
        model.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true } })
        stallTemplate = model
        resolve(true)
      },
      undefined,
      () => { stallTemplate = null; resolve(false) },
    )
  })
}

// ─── 放置摊位 ─────────────────────────────────────────────
function placeStall(act) {
  const group = new THREE.Group()
  group.position.set(act.x, 0, act.z)
  group.userData.baseY = 0

  // craft / ring / show 用几何体；其他用 GLB
  const USE_GEO = new Set(['craft', 'ring', 'show'])
  if (stallTemplate && !USE_GEO.has(act.id)) {
    const clone = stallTemplate.clone(true)
    clone.traverse((c) => {
      if (c.isMesh && c.material) {
        const m = c.material.clone()
        m.color = new THREE.Color(act.color).lerp(new THREE.Color(0xffffff), 0.55)
        c.material = m
      }
    })
    group.add(clone)
  } else {
    // 几何体摊位
    const matColor = new THREE.MeshStandardMaterial({ color: act.color, roughness: 0.55, metalness: 0.05 })
    const matBody  = new THREE.MeshStandardMaterial({ color: 0xfef8ec, roughness: 0.6 })
    const matDark  = new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.8 })
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.22, 24), matColor)
    base.position.y = 0.11; base.castShadow = true; group.add(base)
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.7, 1.8), matBody)
    body.position.y = 1.18; body.castShadow = true; group.add(body)
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 2.2), matColor)
    awning.position.y = 2.2; awning.rotation.x = 0.12; group.add(awning)
    for (let s = 0; s < 4; s++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.14, 2.22),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
      )
      stripe.position.set(-0.96 + s * 0.64, 2.22, 0); group.add(stripe)
    }
    ;[-0.85, 0.85].forEach((xOff) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.3, 8), matDark)
      pillar.position.set(xOff, 1.15, 0.9); group.add(pillar)
    })
  }

  // 金色高亮圈（选中）
  const hlRing = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 2.85, 48),
    new THREE.MeshBasicMaterial({ color: 0xf5a623, transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
  )
  hlRing.rotation.x = -Math.PI / 2; hlRing.position.y = 0.08; hlRing.visible = false
  group.add(hlRing)
  highlightRings.set(act.id, hlRing)

  // 蓝色脉冲圈（可点击）
  const pulse = new THREE.Mesh(
    new THREE.RingGeometry(2.9, 3.7, 48),
    new THREE.MeshBasicMaterial({ color: 0x44aaff, transparent: true, opacity: 0, side: THREE.DoubleSide }),
  )
  pulse.rotation.x = -Math.PI / 2; pulse.position.y = 0.1; pulse.visible = false
  group.add(pulse)
  pulseRings.set(act.id, pulse)

  // 遮罩（非当前时段）
  const dim = new THREE.Mesh(
    new THREE.CircleGeometry(2.5, 32),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.52, depthWrite: false }),
  )
  dim.rotation.x = -Math.PI / 2; dim.position.y = 2.5; dim.visible = false
  group.add(dim)
  dimOverlays.set(act.id, dim)

  // 不可见碰撞体
  const hitbox = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.4, 4.5, 16),
    new THREE.MeshBasicMaterial({ visible: false }),
  )
  hitbox.position.y = 2.25; hitbox.userData.actId = act.id
  group.add(hitbox)
  hitboxes.push(hitbox)

  // 单行标签
  const label = makeStallLabel(act)
  label.position.set(0, 3.6, 0)
  group.add(label)

  scene.add(group)
  stallGroups.set(act.id, group)
}

// ─── 加载 FBX 角色 ────────────────────────────────────────
function loadAvatar() {
  return new Promise((resolve) => {
    loadMsg.value = '加载角色模型…'
    new FBXLoader().load(
      '/models/children-day/avatar.fbx',
      (fbx) => {
        fbx.scale.setScalar(AVATAR_SCALE)
        // 入口前方（+3 朝相机方向），初始静止
        fbx.position.set(CHILDREN_DAY_ENTRANCE.x, 0, CHILDREN_DAY_ENTRANCE.z + 3)
        fbx.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true } })
        scene.add(fbx)
        avatar = fbx
        if (fbx.animations && fbx.animations.length > 0) {
          // 删除根骨骼的位移轨道（root motion），只保留旋转，避免动画驱动世界坐标偏移
          const clip = fbx.animations[0]
          clip.tracks = clip.tracks.filter((track) => {
            const isPositionTrack = track.name.endsWith('.position')
            // 保留非位移轨道；位移轨道只保留非根骨骼（Hips）的，让其他骨骼位移正常
            if (!isPositionTrack) return true
            const boneName = track.name.split('.')[0].toLowerCase()
            return !boneName.includes('hips') && !boneName.includes('root')
          })
          mixer = new THREE.AnimationMixer(fbx)
          walkAction = mixer.clipAction(clip)
          walkAction.play()
          walkAction.paused = true   // 初始静止
        }
        loadPct.value = 90
        resolve()
      },
      (xhr) => { if (xhr.total) loadPct.value = 20 + Math.round((xhr.loaded / xhr.total) * 68) },
      () => {
        // 降级胶囊人物
        const g = new THREE.Group()
        const torso = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.52, 1.2, 4, 8),
          new THREE.MeshStandardMaterial({ color: 0xff6600 }),
        )
        torso.position.y = 1.2; g.add(torso)
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.40, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xffddbb }),
        )
        head.position.y = 2.4; g.add(head)
        g.position.set(CHILDREN_DAY_ENTRANCE.x, 0, CHILDREN_DAY_ENTRANCE.z + 3)
        scene.add(g); avatar = g; loadPct.value = 90; resolve()
      },
    )
  })
}

// ─── 角色移动 + 动画控制 ──────────────────────────────────
let avatarWalkTime = 0
let wasWalking = false
// 朝向相机的 rotation.y（Mixamo 默认 -z 朝前，面向 +z 即相机方向 = Math.PI）
const FACE_CAMERA_ROT = 0

function updateAvatarMovement(delta) {
  mixer?.update(delta)

  if (!avatar) return

  // ② 匀速移动
  if (avatarTarget) {
    const dir = new THREE.Vector3().subVectors(avatarTarget, avatar.position)
    dir.y = 0
    const dist = dir.length()
    if (dist > 0.05) {
      const step = props.walkSpeed * 0.5 * delta   // 滑块 2-10 → 实际 1-5 单位/秒
      avatar.position.addScaledVector(dir.normalize(), Math.min(step, dist))
      avatar.rotation.y = Math.atan2(dir.x, dir.z)
      avatarTurnTarget = null   // 走路期间不转身
    } else {
      avatar.position.x = avatarTarget.x
      avatar.position.z = avatarTarget.z
      avatarTarget = null
      avatarTurnTarget = FACE_CAMERA_ROT   // 到达后准备转身朝相机
    }
  }

  const isWalking = !!avatarTarget

  // ③ 动画状态切换
  if (isWalking && !wasWalking) {
    if (walkAction) walkAction.paused = false
  } else if (!isWalking && wasWalking) {
    if (walkAction) walkAction.paused = true
  }
  wasWalking = isWalking

  // ④ 到达后平滑转身朝相机
  if (!isWalking && avatarTurnTarget !== null) {
    avatar.rotation.y = THREE.MathUtils.lerp(avatar.rotation.y, avatarTurnTarget, 0.08)
    if (Math.abs(avatar.rotation.y - avatarTurnTarget) < 0.01) {
      avatar.rotation.y = avatarTurnTarget
      avatarTurnTarget = null
    }
  }

  // ⑤ 无 FBX 动画时的程序化备用
  if (!mixer) {
    avatarWalkTime += delta
    if (isWalking) {
      avatar.position.y = 0.12 * Math.abs(Math.sin(avatarWalkTime * 7))
      avatar.rotation.z = 0.06 * Math.sin(avatarWalkTime * 7)
    } else {
      avatar.position.y = THREE.MathUtils.lerp(avatar.position.y, 0, 0.12)
      avatar.rotation.z = THREE.MathUtils.lerp(avatar.rotation.z, 0, 0.12)
    }
  }
}

// ─── 每帧动画：脉冲 + 浮动 ────────────────────────────────
function updateAnimations() {
  if (!renderer) return
  const t = performance.now() / 1000
  for (const act of CHILDREN_DAY_ACTIVITIES) {
    const isClickable =
      props.phase === 'selecting' &&
      props.currentSlotId === act.slot &&
      !props.selectedIds.includes(act.id)

    const pulse = pulseRings.get(act.id)
    const group = stallGroups.get(act.id)

    if (pulse) {
      pulse.visible = isClickable
      if (isClickable)
        pulse.material.opacity = 0.14 + 0.24 * Math.abs(Math.sin(t * 1.4 + act.x * 0.35))
    }
    if (group) {
      const baseY = group.userData.baseY ?? 0
      if (isClickable) {
        group.position.y = baseY + 0.15 * Math.sin(t * 1.1 + act.x * 0.42)
      } else if (Math.abs(group.position.y - baseY) > 0.005) {
        group.position.y = THREE.MathUtils.lerp(group.position.y, baseY, 0.12)
      } else {
        group.position.y = baseY
      }
    }
  }
}

// ─── 摊位视觉状态 ─────────────────────────────────────────
function updateStallVisuals() {
  if (!renderer) return
  for (const act of CHILDREN_DAY_ACTIVITIES) {
    const ring = highlightRings.get(act.id)
    const dim  = dimOverlays.get(act.id)
    if (!ring || !dim) continue
    ring.visible = props.selectedIds.includes(act.id)
    dim.visible  = props.phase === 'selecting' && !!props.currentSlotId && act.slot !== props.currentSlotId
  }
}

// ─── 点击处理 ────────────────────────────────────────────
function onCanvasClick(e) {
  if (props.phase !== 'selecting' || !props.currentSlotId) return
  const rect = renderer.domElement.getBoundingClientRect()
  mouse.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1,
  )
  raycaster.setFromCamera(mouse, camera)
  const hits = raycaster.intersectObjects(hitboxes)
  if (!hits.length) return
  const actId = hits[0].object.userData.actId
  const act   = CHILDREN_DAY_ACTIVITIES.find((a) => a.id === actId)
  if (!act || act.slot !== props.currentSlotId) return
  avatarTarget = new THREE.Vector3(act.x, 0, act.z + 2.5)
  emit('select-activity', actId)
}

// ─── 初始化 ───────────────────────────────────────────────
async function initScene() {
  const el = mountRef.value
  if (!el) return
  loading.value = true; loadPct.value = 0

  scene  = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(54, el.clientWidth / el.clientHeight, 0.1, 180)
  camera.position.copy(DEFAULT_CAM_POS)
  camera.lookAt(DEFAULT_CAM_LOOK)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(el.clientWidth, el.clientHeight, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.domElement.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;z-index:0;display:block;'
  el.appendChild(renderer.domElement)

  // OrbitControls — 自由旋转/缩放/平移
  controls = new OrbitControls(camera, renderer.domElement)
  controls.target.copy(DEFAULT_CAM_LOOK)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.minDistance = 6
  controls.maxDistance = 65
  controls.maxPolarAngle = Math.PI / 2.05   // 不穿地面
  controls.update()

  labelRenderer = new CSS2DRenderer()
  labelRenderer.setSize(el.clientWidth, el.clientHeight)
  labelRenderer.domElement.style.cssText =
    'position:absolute;inset:0;pointer-events:none;z-index:2;overflow:visible;'
  el.appendChild(labelRenderer.domElement)

  loadMsg.value = '构建场景…'; loadPct.value = 5
  buildEnvironment(); loadPct.value = 20

  loadMsg.value = '加载摊位模型…'
  await loadStallTemplate()
  loadMsg.value = '放置摊位…'
  for (const act of CHILDREN_DAY_ACTIVITIES) placeStall(act)
  loadPct.value = 50

  await loadAvatar(); loadPct.value = 95

  renderer.domElement.addEventListener('click', onCanvasClick)
  loadPct.value = 100; loading.value = false
  updateStallVisuals()

  const tick = () => {
    animId = requestAnimationFrame(tick)
    const delta = clock.getDelta()
    controls.update()
    updateAvatarMovement(delta)
    updateAnimations()
    renderer.render(scene, camera)
    labelRenderer.render(scene, camera)
  }
  tick()
}

// ─── Resize ───────────────────────────────────────────────
function onResize() {
  const el = mountRef.value
  if (!el || !renderer || !camera) return
  const w = Math.max(1, Math.round(el.clientWidth))
  const h = Math.max(1, Math.round(el.clientHeight))
  if (w === lastW && h === lastH) return
  lastW = w; lastH = h
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setSize(w, h, false)
  labelRenderer.setSize(w, h)
}

function dispose() {
  cancelAnimationFrame(animId)
  resizeObs?.disconnect()
  controls?.dispose()
  renderer?.domElement.removeEventListener('click', onCanvasClick)
  renderer?.dispose()
  if (mountRef.value) mountRef.value.innerHTML = ''
  stallGroups.clear(); highlightRings.clear()
  pulseRings.clear(); dimOverlays.clear()
  hitboxes.length = 0
}

onMounted(() => {
  initScene()
  resizeObs = new ResizeObserver(onResize)
  resizeObs.observe(mountRef.value)
})
onBeforeUnmount(dispose)

watch(() => [props.selectedIds, props.currentSlotId, props.phase], updateStallVisuals, { deep: true })

watch(() => props.demoActivityId, (id) => {
  if (!id || !renderer) return
  const act = CHILDREN_DAY_ACTIVITIES.find((a) => a.id === id)
  if (!act) return
  avatarTarget = new THREE.Vector3(act.x, 0, act.z + 2.5)
})

// 暴露重置视角方法给父组件
function resetAvatar() {
  if (!avatar) return
  avatarTarget = null
  avatarTurnTarget = null
  wasWalking = false
  avatar.position.set(CHILDREN_DAY_ENTRANCE.x, 0, CHILDREN_DAY_ENTRANCE.z + 3)
  avatar.rotation.y = FACE_CAMERA_ROT
  if (walkAction) walkAction.paused = true
}

defineExpose({ resetCamera, resetAvatar })
</script>

<template>
  <div class="cd3d-wrap">
    <div ref="mountRef" class="cd3d-canvas" />

    <!-- 重置视角按钮 -->
    <button
      v-if="!loading"
      type="button"
      class="cd3d-reset-btn"
      title="重置到默认视角"
      @click="resetCamera"
    >
      ⊙ 重置视角
    </button>

    <Transition name="cd3d-fade">
      <div v-if="loading" class="cd3d-loading">
        <div class="cd3d-loading-inner">
          <p class="cd3d-loading-msg">{{ loadMsg }}</p>
          <div class="cd3d-loading-track">
            <div class="cd3d-loading-fill" :style="{ width: `${loadPct}%` }" />
          </div>
          <p class="cd3d-loading-pct">{{ loadPct }}%</p>
        </div>
      </div>
    </Transition>

    <Transition name="cd3d-fade">
      <div v-if="!loading && phase === 'selecting' && currentSlotId" class="cd3d-pick-tip">
        点击发光摊位选择活动 · 再次点击可取消
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.cd3d-wrap {
  position: relative; width: 100%; height: 100%; min-height: 520px;
  overflow: hidden; background: #7cc96a;
  border-radius: var(--radius-md); touch-action: none; isolation: isolate;
}
.cd3d-canvas { position: absolute; inset: 0; width: 100%; height: 100%; }

.cd3d-reset-btn {
  position: absolute; top: 10px; right: 10px; z-index: 12;
  padding: 5px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.5);
  background: rgba(255,255,255,0.82); backdrop-filter: blur(6px);
  font-size: 12px; font-weight: 700; color: #1a2f5a;
  cursor: pointer; transition: background 0.15s;
  pointer-events: auto;
}
.cd3d-reset-btn:hover { background: rgba(255,255,255,0.96); }

.cd3d-loading {
  position: absolute; inset: 0; z-index: 30;
  display: flex; align-items: center; justify-content: center;
  background: rgba(120,200,100,0.88); backdrop-filter: blur(4px);
}
.cd3d-loading-inner { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 220px; }
.cd3d-loading-msg { margin: 0; font-size: 13px; font-weight: 700; color: #fff; }
.cd3d-loading-track { width: 100%; height: 8px; border-radius: 999px; background: rgba(255,255,255,0.3); overflow: hidden; }
.cd3d-loading-fill { height: 100%; background: linear-gradient(90deg, #fff, #f5a623); border-radius: 999px; transition: width 0.3s ease; }
.cd3d-loading-pct { margin: 0; font-size: 12px; font-weight: 700; color: rgba(255,255,255,0.85); }

.cd3d-pick-tip {
  position: absolute; bottom: 18px; left: 50%; transform: translateX(-50%);
  z-index: 20; padding: 8px 20px; border-radius: 999px;
  background: rgba(26,47,90,0.82); color: #fff;
  font-size: 13px; font-weight: 700; white-space: nowrap; pointer-events: none;
}
.cd3d-fade-enter-active, .cd3d-fade-leave-active { transition: opacity 0.35s ease; }
.cd3d-fade-enter-from, .cd3d-fade-leave-to { opacity: 0; }
</style>

<style>
.cd3d-stall-label {
  display: flex; flex-direction: column; align-items: center; gap: 2px;
  pointer-events: none; transform: translate(-50%, -100%);
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.35));
}
.cd3d-sl-name {
  display: block; padding: 3px 10px; border-radius: 8px 8px 0 0;
  background: rgba(26,47,90,0.93); color: #fff;
  font-size: 13px; font-weight: 800; white-space: nowrap; line-height: 1.5;
}
.cd3d-sl-meta {
  display: block; padding: 2px 10px; border-radius: 0 0 8px 8px;
  background: rgba(0,0,0,0.68); color: #ffd;
  font-size: 11px; font-weight: 700; white-space: nowrap; line-height: 1.5;
}
.cd3d-gate-label {
  display: block; padding: 4px 12px; border-radius: 8px;
  background: rgba(245,166,35,0.95); color: #1a2f5a;
  font-size: 12px; font-weight: 800; white-space: nowrap;
  transform: translate(-50%, -100%);
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));
  pointer-events: none;
}
</style>

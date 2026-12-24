<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ALL_DENOMINATIONS } from '../../utils/shopChangeEngine.js'

const props = defineProps({
  customers:            { type: Array,   default: () => [] },
  activeCustomerId:     { type: String,  default: '' },
  activeCustomer:       { type: Object,  default: null },
  selectedBills:        { type: Array,   default: () => [] },
  enabledDenominations: { type: Array,   default: () => ALL_DENOMINATIONS },
  maxBills:             { type: Number,  default: 5 },
  limitDisplay:         { type: Number,  default: 5 },
  playing:              { type: Boolean, default: false },
  canSelect:            { type: Boolean, default: true },
  lastResult:           { type: Object,  default: null },
  phase:                { type: String,  default: 'idle' },
})

const emit = defineEmits(['pick-bill', 'submit', 'clear', 'customer-exited'])

const mountRef = ref(null)
const loading  = ref(true)
const loadMsg  = ref('加载场景…')
const loadPct  = ref(0)

const BILL_COLORS = { 100: 0xb03020, 50: 0x1d7a44, 20: 0x1a6ea8, 10: 0x6c3fa0, 5: 0xc07a00, 1: 0x607070 }

// 根据 shop.glb 实际尺寸动态计算的位置（加载后赋值）
let shopBounds  = null
let ENTRANCE_POS    = new THREE.Vector3(0, 0, 12)
let COUNTER_FRONT   = new THREE.Vector3(0, 0, 3.5)
let CASHIER_POS     = new THREE.Vector3(1.2, 0, 1.8)
let TRAY_POS        = new THREE.Vector3(1.8, 1.18, 3.0)
let BILLS_X         = 5.0    // 钱的 x 位置
let BILLS_Y         = 1.14   // 钱的 y 高度
let BILLS_Z_START   = 3.0    // 钱排列的 z 起点
let BILLS_Z_END     = 4.5    // 钱排列的 z 终点
let DEFAULT_CAM_POS  = new THREE.Vector3(-1.5, 1.85, 2.0)
let DEFAULT_CAM_LOOK = new THREE.Vector3(0, 1.25, -3.0)

// 3D 浮窗投影世界坐标
let PANEL_WORLD_POS  = new THREE.Vector3(-2.5, 2.2, 2.8)
let RESULT_WORLD_POS = new THREE.Vector3(0, 3.0, 3.5)

const billPanelPos   = reactive({ x: 0, y: 0, visible: false })
const resultPanelPos = reactive({ x: 0, y: 0, visible: false })

let renderer, labelRenderer, scene, camera, controls, animId
let resizeObs, raycaster, pointer
const clock = new THREE.Clock()

let avatar = null, mixer = null, walkAction = null
let avatarTarget = null, avatarTurnTarget = null, wasWalking = false
let avatarWaypoints = []   // 路径点队列，走完当前点自动弹出下一个
let cashier = null
let billMeshes = [], trayBillMeshes = [], trayGroup = null

// ─── 工具 ─────────────────────────────────────────────────
function matDispose(mat) {
  if (!mat) return
  Array.isArray(mat) ? mat.forEach(m => m.dispose?.()) : mat.dispose?.()
}

function makeLabel(html, cls = 'shop3d-label') {
  const div = document.createElement('div')
  div.className = cls
  div.innerHTML = html
  return new CSS2DObject(div)
}

const BILL_HEX = { 100: '#b03020', 50: '#1d7a44', 20: '#1a6ea8', 10: '#6c3fa0', 5: '#c07a00', 1: '#607070' }
function makeBillTexture(value) {
  const canvas = document.createElement('canvas')
  canvas.width = 256; canvas.height = 128
  const ctx = canvas.getContext('2d')
  // 彩色背景
  ctx.fillStyle = BILL_HEX[value] ?? '#607070'
  ctx.fillRect(0, 0, 256, 128)
  // 白色半透明内框
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4; ctx.strokeRect(8, 8, 240, 112)
  // 白色大字，带黑色描边增强对比
  ctx.font = 'bold 68px sans-serif'
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 6
  ctx.strokeText(`¥${value}`, 128, 68)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(`¥${value}`, 128, 68)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function buildBillMesh(value, interactive = false) {
  const tex = makeBillTexture(value)
  const sideCol = BILL_COLORS[value] ?? 0x888888
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.004, 0.065),
    [
      new THREE.MeshStandardMaterial({ color: sideCol, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ color: sideCol, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0 }),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0 }),
      new THREE.MeshStandardMaterial({ color: sideCol, roughness: 0.5 }),
      new THREE.MeshStandardMaterial({ color: sideCol, roughness: 0.5 }),
    ],
  )
  mesh.userData = { type: 'bill', value, interactive }
  return mesh
}

// ─── 世界坐标 → 屏幕投影 ────────────────────────────────
function projectToScreen(worldPos, el) {
  if (!camera || !el) return { x: 0, y: 0, visible: false }
  const p = worldPos.clone().project(camera)
  const x = (p.x * 0.5 + 0.5) * el.clientWidth
  const y = (-p.y * 0.5 + 0.5) * el.clientHeight
  const visible = p.z < 1 && x > -200 && y > -200 && x < el.clientWidth + 200 && y < el.clientHeight + 200
  return { x, y, visible }
}

// ─── 加载 shop.glb ────────────────────────────────────────
function loadShop() {
  return new Promise(resolve => {
    loadMsg.value = '加载商店模型…'; loadPct.value = 5

    // 拦截纹理路径：GLB 在 source/ 子目录，内部引用 ./textures/ 解析为 /source/textures/
    // 实际纹理文件在上一级 /the-convenience-store/textures/，需重写路径
    const manager = new THREE.LoadingManager()
    manager.setURLModifier(url => {
      if (url.includes('/source/textures/')) {
        return url.replace('/source/textures/', '/textures/')
      }
      return url
    })

    new GLTFLoader(manager).load(
      '/models/shop/the-convenience-store2.0/source/8%2016%2020%20conveniance_store.glb',
      gltf => {
        const model = gltf.scene
        // 自动缩放：宽度 14 单位
        const box0 = new THREE.Box3().setFromObject(model)
        const size0 = new THREE.Vector3(); box0.getSize(size0)
        const s = size0.x > 0.01 ? 14 / size0.x : 1
        model.scale.setScalar(s)

        // 底部贴地，X/Z 居中
        const box1 = new THREE.Box3().setFromObject(model)
        const ctr1 = new THREE.Vector3(); box1.getCenter(ctr1)
        model.position.x = -ctr1.x
        model.position.y = -box1.min.y
        model.position.z = -ctr1.z

        // 最终世界包围盒
        const finalBox = new THREE.Box3().setFromObject(model)
        const finalSize = new THREE.Vector3(); finalBox.getSize(finalSize)
        shopBounds = finalBox

        const height = finalSize.y
        const depth  = finalSize.z

        // 模型方向：max.z 是收银台/入口侧，min.z 是货架/内部深处
        const frontZ = finalBox.max.z   // 收银台前方（z最大侧）
        const backZ  = finalBox.min.z   // 货架后方（z最小侧）

        // frontZ=6.62 backZ=-6.62 depth=13.24 X:-7~7
        // 门在右侧墙（x≈7），顾客从右侧墙外进来，走到收银台顾客侧
        ENTRANCE_POS  = new THREE.Vector3(0.0, 0,  7.0)   // 右侧门外
        COUNTER_FRONT = new THREE.Vector3(4.0, 0,  4.0)   // 收银台顾客侧
        CASHIER_POS      = new THREE.Vector3(1.0,  0,              frontZ - depth * 0.22)
        // 台面高度约 1.1，z≈5.2（frontZ=6.62，台面在前墙内侧约1.4单位处）
        TRAY_POS         = new THREE.Vector3(5.0,  1.12,  4.0)  // 托盘在钱旁边（z居中）
        BILLS_X        = 5.0    // 钱的 x 位置
        BILLS_Y        = 1.14   // 钱的 y 高度（台面）
        BILLS_Z_START  = 4.3    // 钱排列 z 终点
        BILLS_Z_END    = 5.0    // 钱排列 z 起点（大的话是向门边）
        // 浮窗投影到收银台左上方，在画面左上角附近
        PANEL_WORLD_POS  = new THREE.Vector3(2.5,  2.8,  5.0)
        RESULT_WORLD_POS = new THREE.Vector3(2.5,  2.8,  5.0)

        // 相机：紧贴收银台后方（cashier 站立眼睛高度），朝店内中后方看
        // depth*0.04 ≈ 刚进收银台后方，1.55 = 站立眼睛高度
        DEFAULT_CAM_POS  = new THREE.Vector3(6.0, 1.65, frontZ - depth * 0.12)
        DEFAULT_CAM_LOOK = new THREE.Vector3(-3,  0,  backZ  + depth * 0.50)

        // 外部纹理：按文件名映射材质名，GLB 加载后替换 material.map
        const TEX_BASE = '/models/shop/the-convenience-store2.0/textures/'
        const EXT_TEXTURES = {
          'registar_screen_user': 'registar_screen_user_0.png',
          'gradient':             'gradient_1.png',
          'poster_1':             'poster_1_2.png',
          'poster_2':             'poster_2_3.png',
          'poster_wide':          'poster_wide_4.png',
          'cardboard_box':        'cardboard_box_5.png',
          'mart':                 'mart_6.png',
          'checkout':             'checkout_8.png',
          'resetroom':            'resetroom_9.png',
          'welcome':              'welcome_10.png',
          'tile':                 'tile_11.png',
          'tile_2':               'tile_2_13.png',
          'front_sign_color':     'front_sign_color_12.png',
          'text866':              'text866_7.png',
        }
        const texLoader = new THREE.TextureLoader()
        const texCache = {}
        function getExtTex(filename) {
          if (!texCache[filename]) {
            const t = texLoader.load(TEX_BASE + filename)
            t.colorSpace = THREE.SRGBColorSpace
            texCache[filename] = t
          }
          return texCache[filename]
        }

        // 无纹理材质的颜色补偿（GLB 原色极暗，需要覆盖才能看清结构）
        // GLB 里所有结构材质均无颜色数据（baseColorFactor 未定义）
        // 必须手动指定颜色，对照 Meshy AI 网站预览配色
        // 参考儿童节配色风格：有温度的自然鲜色，不用纯色neon
        const MAT_COLORS = {
          'building':       0xe04828,  // 暖红橙墙（近Sketchfab原色）
          'cieling':        0xe8e8e0,  // 浅暖灰天花
          'shelf':          0xc83a18,  // 深暖红货架
          'register':       0x1a2a5e,  // 深海蓝收银台
          'fridge':         0x3a9ab8,  // 自然天蓝冰柜（不neon）
          'soda':           0x3a9ab8,
          'door':           0x22346a,
          'light':          0xfff8e0,
          'toilet':         0xf0f0ec,
          'merch':          0xe06030,  // 暖橙货品
          'pastry':         0xe8a818,  // 暖金黄烘焙
          'book':           0x7a38b8,  // 自然紫书
          'backroom_floor': 0xb8b0a0,
          'outline':        0x1a1a1a,
        }

        model.traverse(c => {
          if (!c.isMesh) return
          c.castShadow = true; c.receiveShadow = true
          const mats = Array.isArray(c.material) ? c.material : [c.material]
          mats.forEach(m => {
            if (!m) return
            m.side = THREE.DoubleSide
            const matName = (m.name || '').toLowerCase().trim()
            // 有外部纹理的材质用 PNG（海报/地砖/收银屏等）
            const texKey = Object.keys(EXT_TEXTURES).find(k => matName.includes(k))
            if (texKey) {
              m.map = getExtTex(EXT_TEXTURES[texKey])
              m.needsUpdate = true
            } else {
              // 无纹理的结构材质用手动配色
              const colorKey = Object.keys(MAT_COLORS).find(k => matName.includes(k))
              if (colorKey) m.color = new THREE.Color(MAT_COLORS[colorKey])
            }
          })
        })
        scene.add(model)
        loadPct.value = 35
        resolve()
      },
      xhr => { if (xhr.total) loadPct.value = 5 + Math.round((xhr.loaded / xhr.total) * 28) },
      () => { buildFallbackShop(); loadPct.value = 35; resolve() },
    )
  })
}

function buildFallbackShop() {
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(18, 7, 0.4),
    new THREE.MeshStandardMaterial({ color: 0xf5f0e8 }),
  )
  wall.position.set(0, 3.5, -6); scene.add(wall)
  ;[-8, 8].forEach(x => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7, 20),
      new THREE.MeshStandardMaterial({ color: 0xefe8dc }))
    sw.position.set(x, 3.5, 4); scene.add(sw)
  })
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(14, 4, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x6d4c41 }))
  shelf.position.set(0, 2, -5); scene.add(shelf)
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(18, 0.3, 22),
    new THREE.MeshStandardMaterial({ color: 0xffffff }))
  ceil.position.set(0, 7, 4); scene.add(ceil)
}

// ─── 加载 cashier.glb ─────────────────────────────────────
function loadCashier() {
  return new Promise(resolve => {
    loadMsg.value = '加载收银员…'; loadPct.value = 35
    new GLTFLoader().load(
      '/models/shop/cashier.glb',
      gltf => {
        cashier = gltf.scene
        const box = new THREE.Box3().setFromObject(cashier)
        const size = new THREE.Vector3(); box.getSize(size)
        const s = size.y > 0.01 ? 1.8 / size.y : 1
        cashier.scale.setScalar(s)
        const box2 = new THREE.Box3().setFromObject(cashier)
        cashier.position.y = -box2.min.y
        cashier.position.set(CASHIER_POS.x, 0, CASHIER_POS.z)
        cashier.rotation.y = 0   // 面朝 +z（面向顾客）
        cashier.traverse(c => { if (c.isMesh) c.castShadow = true })
        scene.add(cashier)
        loadPct.value = 60
        resolve()
      },
      undefined,
      () => {
        const g = new THREE.Group()
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.6, 4, 8),
          new THREE.MeshStandardMaterial({ color: 0xff8c00 }))
        body.position.y = 0.7; g.add(body)
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xffddbb }))
        head.position.y = 1.32; g.add(head)
        g.position.set(CASHIER_POS.x, 0, CASHIER_POS.z)
        scene.add(g); cashier = g; loadPct.value = 60; resolve()
      },
    )
  })
}

// ─── 加载 avatar.fbx（顾客） ──────────────────────────────
function loadAvatar() {
  return new Promise(resolve => {
    loadMsg.value = '加载顾客角色…'; loadPct.value = 60
    new FBXLoader().load(
      '/models/children-day/avatar.fbx',
      fbx => {
        fbx.scale.setScalar(0.010)
        fbx.position.copy(ENTRANCE_POS)
        fbx.position.y = 0   // 贴地
        fbx.rotation.y = Math.PI
        fbx.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true } })
        scene.add(fbx); avatar = fbx
        if (fbx.animations?.length) {
          const clip = fbx.animations[0]
          clip.tracks = clip.tracks.filter(track => {
            if (!track.name.endsWith('.position')) return true
            const bone = track.name.split('.')[0].toLowerCase()
            return !bone.includes('hips') && !bone.includes('root')
          })
          mixer = new THREE.AnimationMixer(fbx)
          walkAction = mixer.clipAction(clip)
          walkAction.play(); walkAction.paused = true
        }
        loadPct.value = 90; resolve()
      },
      xhr => { if (xhr.total) loadPct.value = 60 + Math.round((xhr.loaded / xhr.total) * 28) },
      () => {
        const g = new THREE.Group()
        const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 1.2, 4, 8),
          new THREE.MeshStandardMaterial({ color: 0xff6600 }))
        torso.position.y = 1.2; g.add(torso)
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.40, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xffddbb }))
        head.position.y = 2.4; g.add(head)
        g.position.copy(ENTRANCE_POS); g.rotation.y = Math.PI
        scene.add(g); avatar = g; loadPct.value = 90; resolve()
      },
    )
  })
}

// ─── 角色移动 ─────────────────────────────────────────────
function updateAvatar(delta) {
  mixer?.update(delta)
  if (!avatar) return
  if (avatarTarget) {
    const dir = new THREE.Vector3().subVectors(avatarTarget, avatar.position)
    dir.y = 0
    const dist = dir.length()
    if (dist > 0.08) {
      avatar.position.addScaledVector(dir.normalize(), Math.min(3.0 * delta, dist))
      avatar.rotation.y = Math.atan2(dir.x, dir.z)
      avatarTurnTarget = null
    } else {
      avatar.position.x = avatarTarget.x
      avatar.position.z = avatarTarget.z
      avatarTarget = avatarWaypoints.length ? avatarWaypoints.shift() : null
      // 到达终点且没有下一个目标：检查是否是走出动画完成
      if (!avatarTarget && !props.activeCustomerId) {
        emit('customer-exited')
      }
    }
  }
  const isWalking = !!avatarTarget
  if (isWalking && !wasWalking) { if (walkAction) walkAction.paused = false }
  else if (!isWalking && wasWalking) { if (walkAction) walkAction.paused = true }
  wasWalking = isWalking
  if (!isWalking && avatarTurnTarget !== null) {
    avatar.rotation.y = THREE.MathUtils.lerp(avatar.rotation.y, avatarTurnTarget, 0.08)
    if (Math.abs(avatar.rotation.y - avatarTurnTarget) < 0.01) {
      avatar.rotation.y = avatarTurnTarget; avatarTurnTarget = null
    }
  }
}

// ─── 找零托盘（只保留托盘，不添加几何体柜台） ────────────
function buildTray() {
  trayGroup = new THREE.Group()
  trayGroup.position.copy(TRAY_POS)

  const trayBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.005, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xffcc80, roughness: 0.4 }),
  )
  trayGroup.add(trayBase)

  const trayLabel = makeLabel('找零托盘', 'shop3d-label shop3d-label--tray')
  trayLabel.position.set(0, 0.1, 0)
  trayGroup.add(trayLabel)
  scene.add(trayGroup)
}

// ─── 纸币栈 ───────────────────────────────────────────────
function rebuildBillStacks() {
  billMeshes.forEach(m => { scene.remove(m); m.geometry?.dispose(); matDispose(m.material) })
  billMeshes = []
  const denoms = ALL_DENOMINATIONS.filter(d => props.enabledDenominations.includes(d))
  const zStep = denoms.length > 1 ? (BILLS_Z_END - BILLS_Z_START) / (denoms.length - 1) : 0
  denoms.forEach((value, idx) => {
    const z = BILLS_Z_START + idx * zStep
    for (let i = 0; i < 3; i++) {
      const mesh = buildBillMesh(value, true)
      mesh.position.set(BILLS_X, BILLS_Y + i * 0.005, z)
      mesh.rotation.y = Math.PI / 2 + (Math.random() - 0.5) * 0.15
      scene.add(mesh); billMeshes.push(mesh)
    }
  })
}

// ─── 托盘纸币 ─────────────────────────────────────────────
function rebuildTrayBills() {
  if (!trayGroup) return
  trayBillMeshes.forEach(m => { trayGroup.remove(m); m.geometry?.dispose(); matDispose(m.material) })
  trayBillMeshes = []
  // 托盘尺寸 0.22×0.2，钞票 0.12×0.065，最多排 2 列
  // 每张往上叠 0.006，同时小幅随机偏移模拟自然摆放
  const cols = 2
  props.selectedBills.forEach((value, idx) => {
    const mesh = buildBillMesh(value, false)
    const col = idx % cols
    const row = Math.floor(idx / cols)
    const xOff = (col - (cols - 1) / 2) * 0.07 + (Math.random() - 0.5) * 0.015
    const zOff = (row - 1) * 0.055 + (Math.random() - 0.5) * 0.012
    const yOff = idx * 0.006
    const rot  = (Math.random() - 0.5) * 0.25
    mesh.position.set(xOff, 0.008 + yOff, zOff)
    mesh.rotation.y = Math.PI / 2 + rot
    trayGroup.add(mesh); trayBillMeshes.push(mesh)
  })
  const old = trayGroup.children.find(c => c.element?.classList?.contains('shop3d-tray-count'))
  if (old) trayGroup.remove(old)
  const cnt = makeLabel(`已选 ${props.selectedBills.length} / ${props.limitDisplay} 张`, 'shop3d-label shop3d-label--tray shop3d-tray-count')
  cnt.position.set(0, 0.3, 0.38); trayGroup.add(cnt)
}

// ─── 顾客气泡 ─────────────────────────────────────────────
let customerBubble = null
function updateCustomerBubble() {
  if (customerBubble) { avatar?.remove(customerBubble); customerBubble = null }
  const c = props.activeCustomer   // 直接用 prop，避免数组更新时序问题
  if (!c || !avatar) return
  customerBubble = makeLabel(
    `<div class="shop3d-bubble">
      <div>商品 <strong>${c.itemPrice}</strong> 元</div>
      <div>实付 <strong>${c.payment}</strong> 元</div>
      <div class="shop3d-bubble--change">需找零 <strong>${c.changeAmount}</strong> 元</div>
    </div>`,
    'shop3d-label shop3d-label--bubble',
  )
  customerBubble.position.set(0, 2.8, 0)
  avatar.add(customerBubble)
}

// ─── 室内环境光照 ──────────────────────────────────────────
function buildEnvironment() {
  scene.background = new THREE.Color(0xfff8f0)
  scene.fog = null

  // 室内补光：IBL + 较强直射光，确保室内足够明亮
  // 参考儿童节实验灯光：暖主光 + 冷补光，不过曝
  scene.add(new THREE.AmbientLight(0xfff5e0, 1.8))
  const ceil1 = new THREE.DirectionalLight(0xfffcf0, 2.2)
  ceil1.position.set(2, 10, 4); ceil1.castShadow = true
  ceil1.shadow.mapSize.set(1024, 1024)
  scene.add(ceil1)
  const fill = new THREE.DirectionalLight(0xd0e8ff, 0.6)
  fill.position.set(-4, 6, -2)
  scene.add(fill)

  // 地板（防止穿地）
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshStandardMaterial({ color: 0xd0c8bc, roughness: 0.9 }),
  )
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor)
}

// 模型加载后微调方向光位置（确保覆盖整个室内）
function repositionLights() {
  if (!shopBounds) return
  const h = shopBounds.max.y * 1.2
  scene.children
    .filter(c => c.isDirectionalLight)
    .forEach(l => { l.position.y = h })
}

// ─── 重置视角 ─────────────────────────────────────────────
function resetCamera() {
  if (!camera || !controls) return
  camera.position.copy(DEFAULT_CAM_POS)
  controls.target.copy(DEFAULT_CAM_LOOK)
  controls.update()
}

// ─── 重置角色 ─────────────────────────────────────────────
function resetAvatar() {
  if (!avatar) return
  avatarTarget = null; avatarTurnTarget = null; wasWalking = false
  avatar.position.copy(ENTRANCE_POS)
  avatar.rotation.y = Math.PI
  if (walkAction) walkAction.paused = true
}

defineExpose({ resetCamera, resetAvatar })

// ─── 点击拾取纸币 ─────────────────────────────────────────
function onPointerDown(e) {
  if (!props.canSelect || !mountRef.value) return
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1
  pointer.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)
  const hits = raycaster.intersectObjects(billMeshes, false)
  if (!hits.length) return
  const value = hits[0].object.userData.value
  if (value) emit('pick-bill', value)
}

// ─── 动画循环 ─────────────────────────────────────────────
function tick() {
  animId = requestAnimationFrame(tick)
  const delta = clock.getDelta()
  updateAvatar(delta)
  controls.update()
  renderer.render(scene, camera)
  labelRenderer.render(scene, camera)

  const el = mountRef.value
  if (el) {
    const bp = projectToScreen(PANEL_WORLD_POS, el)
    billPanelPos.x = bp.x; billPanelPos.y = bp.y; billPanelPos.visible = bp.visible
    const rp = projectToScreen(RESULT_WORLD_POS, el)
    resultPanelPos.x = rp.x; resultPanelPos.y = rp.y; resultPanelPos.visible = rp.visible
  }
}

// ─── 初始化 ───────────────────────────────────────────────
async function initScene() {
  const el = mountRef.value
  if (!el) return
  loading.value = true; loadPct.value = 0

  scene  = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(62, el.clientWidth / el.clientHeight, 0.1, 120)

  // 临时相机位置，加载后会更新
  camera.position.copy(DEFAULT_CAM_POS)
  camera.lookAt(DEFAULT_CAM_LOOK)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(el.clientWidth, el.clientHeight, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // 颜色空间 + 色调映射，使 GLB 颜色正确还原
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:0;'
  el.appendChild(renderer.domElement)

  // PBR 材质需要环境贴图（IBL）才能正确显示颜色，否则金属/高光全黑
  const pmrem = new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 1.0).texture
  pmrem.dispose()

  labelRenderer = new CSS2DRenderer()
  labelRenderer.setSize(el.clientWidth, el.clientHeight)
  labelRenderer.domElement.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:2;overflow:visible;'
  el.appendChild(labelRenderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true; controls.dampingFactor = 0.08
  controls.minDistance = 0.4; controls.maxDistance = 12
  controls.maxPolarAngle = Math.PI * 0.88
  controls.update()

  raycaster = new THREE.Raycaster()
  pointer   = new THREE.Vector2()

  buildEnvironment()

  // 先加载 shop，得到包围盒后再确定相机和其他物体位置
  await loadShop()

  // 更新相机到模型内部
  camera.position.copy(DEFAULT_CAM_POS)
  camera.lookAt(DEFAULT_CAM_LOOK)
  controls.target.copy(DEFAULT_CAM_LOOK)
  controls.update()

  repositionLights()

  buildTray()
  rebuildBillStacks()

  await loadAvatar()

  renderer.domElement.addEventListener('pointerdown', onPointerDown)
  loadPct.value = 100; loading.value = false
  tick()

  resizeObs = new ResizeObserver(() => {
    if (!el || !renderer) return
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight)
    camera.aspect = w / h; camera.updateProjectionMatrix()
    renderer.setSize(w, h, false); labelRenderer.setSize(w, h)
  })
  resizeObs.observe(el)
}

function dispose() {
  cancelAnimationFrame(animId)
  resizeObs?.disconnect()
  renderer?.domElement?.removeEventListener('pointerdown', onPointerDown)
  billMeshes.forEach(m => { m.geometry?.dispose(); matDispose(m.material) })
  trayBillMeshes.forEach(m => { m.geometry?.dispose(); matDispose(m.material) })
  mixer?.stopAllAction()
  renderer?.dispose()
  if (mountRef.value) mountRef.value.innerHTML = ''
}

// ─── Watchers ─────────────────────────────────────────────
watch(() => props.enabledDenominations, () => { if (!loading.value) rebuildBillStacks() }, { deep: true })
watch(() => [props.selectedBills, props.maxBills, props.limitDisplay], () => rebuildTrayBills(), { deep: true })

let arrivalTimer = null
watch(() => props.activeCustomerId, (id) => {
  if (!avatar) return
  if (arrivalTimer) { clearInterval(arrivalTimer); arrivalTimer = null }
  if (id) {
    // 两段路径：先走到 (0,0,0) 中转点，再走到收银台前
    avatarWaypoints = [COUNTER_FRONT.clone()]
    avatarTarget = new THREE.Vector3(0, 0, 5)
    avatarTurnTarget = null
    arrivalTimer = setInterval(() => {
      if (!avatarTarget) {
        clearInterval(arrivalTimer); arrivalTimer = null
      }
    }, 100)
  } else {
    avatarTarget = ENTRANCE_POS.clone()
    avatarTurnTarget = null
  }
  updateCustomerBubble()
})

watch(() => props.activeCustomer, () => updateCustomerBubble(), { deep: true })

onMounted(initScene)
onBeforeUnmount(() => {
  if (arrivalTimer) clearInterval(arrivalTimer)
  dispose()
})

const selectedSum = computed(() => props.selectedBills.reduce((a, b) => a + b, 0))
</script>

<template>
  <div ref="mountRef" class="shop3d-mount" aria-label="小卖部三维场景">

    <!-- 加载遮罩 -->
    <Transition name="shop3d-fade">
      <div v-if="loading" class="shop3d-loading">
        <div class="shop3d-loading-inner">
          <p class="shop3d-loading-msg">{{ loadMsg }}</p>
          <div class="shop3d-loading-track">
            <div class="shop3d-loading-fill" :style="{ width: `${loadPct}%` }" />
          </div>
          <p class="shop3d-loading-pct">{{ loadPct }}%</p>
        </div>
      </div>
    </Transition>

    <!-- 重置视角按钮 -->
    <button v-if="!loading" type="button" class="shop3d-reset-btn" @click="resetCamera">
      ⊙ 收银员视角
    </button>


    <!-- 空闲状态提示 -->
    <div v-if="!loading && phase === 'idle'" class="shop3d-idle-tip">
      点击下方「开始实验」配置参数
    </div>
  </div>
</template>

<style scoped>
.shop3d-mount {
  position: relative; width: 100%; height: 100%; min-height: 0;
  border-radius: var(--radius-md) var(--radius-md) 0 0;
  overflow: hidden; background: #fff8f0; touch-action: none;
}

.shop3d-loading {
  position: absolute; inset: 0; z-index: 30;
  display: flex; align-items: center; justify-content: center;
  background: rgba(255, 248, 240, 0.92); backdrop-filter: blur(4px);
}
.shop3d-loading-inner { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 220px; }
.shop3d-loading-msg { margin: 0; font-size: 13px; font-weight: 700; color: #1a2f5a; }
.shop3d-loading-track { width: 100%; height: 8px; border-radius: 999px; background: rgba(26,47,90,0.15); overflow: hidden; }
.shop3d-loading-fill { height: 100%; background: linear-gradient(90deg, #1a2f5a, #f5a623); border-radius: 999px; transition: width 0.3s ease; }
.shop3d-loading-pct { margin: 0; font-size: 12px; font-weight: 700; color: #1a2f5a; }

.shop3d-reset-btn {
  position: absolute; top: 10px; right: 10px; z-index: 12;
  padding: 5px 12px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.5);
  background: rgba(255,255,255,0.82); backdrop-filter: blur(6px);
  font-size: 12px; font-weight: 700; color: #1a2f5a;
  cursor: pointer; transition: background 0.15s;
}
.shop3d-reset-btn:hover { background: rgba(255,255,255,0.96); }

.shop3d-idle-tip {
  position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%);
  z-index: 10; padding: 8px 18px; border-radius: 999px;
  background: rgba(255,255,255,0.85); backdrop-filter: blur(6px);
  font-size: 13px; font-weight: 700; color: #1a2f5a;
  pointer-events: none; white-space: nowrap;
}

/* ─── 3D 投影浮窗 ─── */
.shop3d-floating-panel {
  position: absolute; z-index: 20;
  transform: translate(-50%, -100%) translateY(-14px);
  background: rgba(255, 255, 255, 0.96);
  border: 1.5px solid rgba(190, 170, 130, 0.55);
  border-radius: 12px; padding: 12px 14px;
  min-width: 260px; max-width: 310px;
  box-shadow: 0 6px 28px rgba(0,0,0,0.16);
  backdrop-filter: blur(10px);
  pointer-events: auto;
}
.shop3d-floating-panel::after {
  content: ''; position: absolute; bottom: -10px; left: 50%; transform: translateX(-50%);
  border: 5px solid transparent; border-top-color: rgba(190,170,130,0.55);
}

.sfp-title {
  font-size: 13px; font-weight: 800; color: #1a2f5a;
  margin-bottom: 7px; padding-bottom: 6px;
  border-bottom: 1px solid rgba(0,0,0,0.07);
}
.sfp-info { font-size: 11.5px; color: #444; margin-bottom: 8px; line-height: 1.7; }
.sfp-info strong { color: #e65100; }

.sfp-denoms { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 8px; }
.sfp-denom-btn {
  padding: 5px 9px; border-radius: 7px;
  border: 1.5px solid #c8a96e;
  background: linear-gradient(135deg, #fff9ee, #fdefc5);
  color: #5a3a00; font-size: 13px; font-weight: 800;
  cursor: pointer; transition: all 0.14s;
}
.sfp-denom-btn:hover:not(:disabled) { background: #ffd966; transform: translateY(-1px); }
.sfp-denom-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.sfp-tray {
  min-height: 26px; display: flex; flex-wrap: wrap; gap: 4px;
  padding: 4px 6px; border-radius: 6px;
  background: rgba(255,248,230,0.8); border: 1px dashed #d4a84b;
  margin-bottom: 8px;
}
.sfp-bill-chip {
  display: inline-block; padding: 2px 7px; border-radius: 5px;
  background: #fff3cd; border: 1px solid #ffc107;
  font-size: 11px; font-weight: 700; color: #5a3a00;
}
.sfp-tray-empty { font-size: 11px; color: #bbb; align-self: center; }

.sfp-actions { display: flex; gap: 8px; }
.sfp-btn {
  flex: 1; padding: 7px 10px; border-radius: 8px;
  font-size: 12px; font-weight: 800; cursor: pointer; transition: all 0.14s;
  border: 1.5px solid transparent;
}
.sfp-btn--ghost { background: rgba(0,0,0,0.04); border-color: rgba(0,0,0,0.14); color: #444; }
.sfp-btn--ghost:hover:not(:disabled) { background: rgba(0,0,0,0.08); }
.sfp-btn--primary { background: #1a2f5a; color: #fff; }
.sfp-btn--primary:hover:not(:disabled) { background: #223872; }
.sfp-btn:disabled { opacity: 0.38; cursor: not-allowed; }

/* 结果面板 */
.shop3d-result-panel { min-width: 210px; }
.shop3d-result--success .sfp-title { color: #2e7d32; }
.shop3d-result--fail_amount .sfp-title,
.shop3d-result--fail_count .sfp-title,
.shop3d-result--fail .sfp-title { color: #c62828; }
.sfp-result-row { font-size: 12px; color: #444; line-height: 1.75; }
.sfp-result-row strong { color: #1a2f5a; }
.sfp-result-greedy { color: #777; }
.sfp-optimal { color: #2e7d32; font-weight: 800; }

.shop3d-fade-enter-active, .shop3d-fade-leave-active { transition: opacity 0.35s ease; }
.shop3d-fade-enter-from, .shop3d-fade-leave-to { opacity: 0; }
</style>

<style>
.shop3d-label {
  padding: 4px 8px; border-radius: 6px;
  background: rgba(255,255,255,0.92); color: #222;
  font-size: 11px; font-weight: 700; white-space: nowrap;
  box-shadow: 0 2px 8px rgba(0,0,0,0.12); pointer-events: none;
  transform: translate(-50%, -100%);
}
.shop3d-label--tray { background: #fff3e0; border: 1px solid #ffb74d; }
.shop3d-label--bubble { background: transparent; box-shadow: none; padding: 0; }
.shop3d-bubble {
  background: #fff; border: 2px solid #ddd; border-radius: 10px;
  padding: 8px 10px; font-size: 12px; line-height: 1.6; text-align: left; min-width: 130px;
}
.shop3d-bubble--change { color: #e65100; font-weight: 800; margin-top: 2px; }
</style>

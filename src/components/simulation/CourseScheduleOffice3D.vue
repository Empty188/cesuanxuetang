<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js'

const props = defineProps({
  showBulletin: { type: Boolean, default: false },
  activeSpeaker: { type: String, default: '' },
  activeDialogueText: { type: String, default: '' },
})

const mountRef = ref(null)
let renderer, labelRenderer, scene, camera, animId, resizeObs, clock
const actorMap = new Map()
let studentGroup = null

function makeLabel(text, cls = 'cs3d-label', html = false) {
  const div = document.createElement('div')
  div.className = cls
  if (html) div.innerHTML = text
  else div.textContent = text
  return new CSS2DObject(div)
}

function buildTeacher(x, z, color, name, faceY = 0) {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  g.rotation.y = faceY
  const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.48, emissive: 0x000000, emissiveIntensity: 0 })
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.38, 4, 8), bodyMat)
  body.position.y = 0.5
  g.add(body)
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xffddbb }),
  )
  head.position.y = 0.88
  g.add(head)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.36, 24),
    new THREE.MeshBasicMaterial({ color: 0xf5a623, transparent: true, opacity: 0, side: THREE.DoubleSide }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = 0.02
  g.add(ring)
  const tag = makeLabel(name, 'cs3d-label cs3d-label--teacher')
  tag.position.set(0, 1.22, 0)
  g.add(tag)
  const bubble = makeLabel('', 'cs3d-label cs3d-label--speech', true)
  bubble.position.set(0, 1.55, 0)
  bubble.visible = false
  g.add(bubble)
  actorMap.set(name, { group: g, bodyMat, ring, bubble, tag })
  return g
}

function applySpeakerHighlight() {
  const active = props.activeSpeaker
  const text = String(props.activeDialogueText ?? '').trim()
  actorMap.forEach(({ bodyMat, ring, bubble }, name) => {
    const on = Boolean(active && name === active)
    if (bodyMat?.emissive !== undefined) bodyMat.emissive.setHex(on ? 0xf5a623 : 0x000000)
    if (bodyMat) bodyMat.emissiveIntensity = on ? 0.42 : 0
    if (ring) ring.material.opacity = on ? 0.92 : 0
    if (bubble) {
      bubble.visible = on && Boolean(text)
      if (on && text) {
        bubble.element.innerHTML = text.length > 42 ? `${text.slice(0, 42)}…` : text
      }
    }
  })
}

function initScene() {
  const el = mountRef.value
  if (!el) return
  clock = new THREE.Clock()

  scene = new THREE.Scene()
  scene.background = new THREE.Color(0xffe8c8)
  scene.fog = new THREE.Fog(0xffe8c8, 11, 26)

  const initW = el.clientWidth || 640
  const initH = el.clientHeight || 480

  camera = new THREE.PerspectiveCamera(48, initW / initH, 0.1, 50)
  camera.position.set(0, 3.5, 5.2)
  camera.lookAt(0, 0.95, 0.6)

  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(initW, initH)
  el.appendChild(renderer.domElement)

  labelRenderer = new CSS2DRenderer()
  labelRenderer.setSize(initW, initH)
  labelRenderer.domElement.style.position = 'absolute'
  labelRenderer.domElement.style.inset = '0'
  labelRenderer.domElement.style.pointerEvents = 'none'
  el.appendChild(labelRenderer.domElement)

  scene.add(new THREE.AmbientLight(0xffffff, 0.72))
  const key = new THREE.DirectionalLight(0xffffff, 0.88)
  key.position.set(3, 8, 5)
  scene.add(key)

  ;[
    [-2.2, 2.8, 0],
    [2.2, 2.8, 0],
    [0, 2.8, -2.5],
  ].forEach(([x, y, z]) => {
    const pl = new THREE.PointLight(0xfff8e1, 0.55, 8)
    pl.position.set(x, y, z)
    scene.add(pl)
    const fixture = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.05, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xfffde7, emissive: 0xfffde7, emissiveIntensity: 0.7 }),
    )
    fixture.position.set(x, y - 0.08, z)
    scene.add(fixture)
  })

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 9),
    new THREE.MeshStandardMaterial({ color: 0xcfc5b8, roughness: 0.85 }),
  )
  floor.rotation.x = -Math.PI / 2
  scene.add(floor)
  const grid = new THREE.GridHelper(10, 10, 0xb8a890, 0xcfc5b8)
  grid.position.y = 0.01
  scene.add(grid)

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(11, 3.6, 0.15),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f5 }),
  )
  backWall.position.set(0, 1.8, -3.2)
  scene.add(backWall)

  ;[-4.2, 4.2].forEach((x) => {
    const winFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 1.4, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xffffff }),
    )
    winFrame.position.set(x, 1.85, -3.05)
    scene.add(winFrame)
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 1.2, 0.95),
      new THREE.MeshStandardMaterial({ color: 0xb3e5fc, transparent: true, opacity: 0.55 }),
    )
    glass.position.set(x + (x < 0 ? 0.06 : -0.06), 1.85, -3.05)
    scene.add(glass)
  })

  const sideWallL = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 3.6, 9),
    new THREE.MeshStandardMaterial({ color: 0xeeeeee }),
  )
  sideWallL.position.set(-5.5, 1.8, 0)
  scene.add(sideWallL)
  const sideWallR = sideWallL.clone()
  sideWallR.position.x = 5.5
  scene.add(sideWallR)

  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 2.2, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x6d4c41 }),
  )
  cabinet.position.set(-4.8, 1.1, 1.8)
  scene.add(cabinet)

  const plantPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.22, 0.28, 10),
    new THREE.MeshStandardMaterial({ color: 0x8d6e63 }),
  )
  plantPot.position.set(4.7, 0.14, 1.9)
  scene.add(plantPot)
  const plant = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x43a047 }),
  )
  plant.position.set(4.7, 0.55, 1.9)
  scene.add(plant)

  const wallClock = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
  )
  wallClock.rotation.x = Math.PI / 2
  wallClock.position.set(3.8, 2.5, -3.05)
  scene.add(wallClock)

  ;[
    [-2.6, -0.4, 0x5588cc, '张老师', 0.15],
    [-0.87, -0.55, 0xcc8855, '李老师', 0.08],
    [0.87, -0.55, 0x66aa66, '王老师', -0.08],
    [2.6, -0.4, 0xaa66aa, '李主任', -0.15],
  ].forEach(([x, z, color, name, faceY]) => {
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.6, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x8d6e63 }),
    )
    desk.position.set(x, 0.3, z)
    scene.add(desk)
    const chair = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.08, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x795548 }),
    )
    chair.position.set(x, 0.42, z + 0.55)
    scene.add(chair)
    scene.add(buildTeacher(x, z + 0.42, color, name, faceY))
  })

  studentGroup = buildTeacher(0, 1.55, 0xff8844, '我（学生）', Math.PI)
  scene.add(studentGroup)

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.9, 0.1),
    new THREE.MeshStandardMaterial({ color: 0xfff8e1 }),
  )
  board.position.set(0, 1.65, -3.05)
  scene.add(board)
  ;[
    [-0.9, 1.9, 0xbbdefb],
    [0, 2.05, 0xffccbc],
    [0.95, 1.85, 0xc8e6c9],
  ].forEach(([x, y, c]) => {
    const note = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.38, 0.02),
      new THREE.MeshStandardMaterial({ color: c }),
    )
    note.position.set(x, y, -2.98)
    scene.add(note)
  })

  const boardLabel = makeLabel('排课公示板', 'cs3d-label cs3d-label--board')
  boardLabel.position.set(0, 2.65, -2.92)
  scene.add(boardLabel)

  const sign = makeLabel('学工办 · 教务排课', 'cs3d-label cs3d-label--sign')
  sign.position.set(0, 3.15, -3)
  scene.add(sign)

  applySpeakerHighlight()

  function animate() {
    animId = requestAnimationFrame(animate)
    const t = clock.getElapsedTime()
    actorMap.forEach(({ group }, name) => {
      if (name === '我（学生）') return
      group.position.y = Math.sin(t * 1.4 + group.position.x) * 0.018
    })
    if (studentGroup) {
      studentGroup.position.y = Math.sin(t * 1.2) * 0.022
    }
    renderer.render(scene, camera)
    labelRenderer.render(scene, camera)
  }
  animate()

  resizeObs = new ResizeObserver((entries) => {
    if (!el || !renderer) return
    const rect = entries[0]?.contentRect
    const w = rect ? rect.width : el.getBoundingClientRect().width
    const h = rect ? rect.height : el.getBoundingClientRect().height
    if (w < 10 || h < 10) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    camera.lookAt(0, 0.95, 0.6)
    renderer.setSize(w, h)
    labelRenderer.setSize(w, h)
  })
  resizeObs.observe(el)
}

function dispose() {
  if (animId) cancelAnimationFrame(animId)
  resizeObs?.disconnect()
  actorMap.clear()
  renderer?.dispose()
  renderer?.domElement?.remove()
  labelRenderer?.domElement?.remove()
}

watch(() => [props.activeSpeaker, props.activeDialogueText], applySpeakerHighlight)

onMounted(initScene)
onBeforeUnmount(dispose)
</script>

<template>
  <div ref="mountRef" class="cs3d-mount" aria-label="学工办三维场景" />
</template>

<style scoped>
.cs3d-mount {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #ffe8c8;
}

:deep(.cs3d-label) {
  padding: 3px 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.92);
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

:deep(.cs3d-label--sign) {
  background: #ff9800;
  color: #fff;
  font-size: 12px;
}

:deep(.cs3d-label--board) {
  background: #fff3e0;
  border: 1px solid #ffb74d;
}

:deep(.cs3d-label--teacher) {
  font-size: 10px;
}

:deep(.cs3d-label--speech) {
  max-width: 140px;
  white-space: normal;
  line-height: 1.45;
  font-size: 10px;
  font-weight: 600;
  background: #fffbf0;
  border: 1px solid #f5a623;
  color: #5d4037;
  text-align: center;
}
</style>

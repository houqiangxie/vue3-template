<template>
  <div ref="rootRef" class="model-3d-viewer">
    <canvas ref="canvasRef" class="model-3d-viewer__canvas" />
    <div v-if="loading" class="model-3d-viewer__mask">
      <n-spin :show="true" :description="progressText" />
    </div>
    <div v-if="errorMsg" class="model-3d-viewer__error">
      {{ errorMsg }}
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 通用 Three.js 模型引擎：
 * - 模型加载 / 卸载
 * - GLTF 动画 + 代码 clips 配置
 * - 粒子（烟 / 火 / 火花）与着色器（热浪）特效
 * - 相机、灯光、点击拾取
 */
import {
  onMounted,
  onBeforeUnmount,
  ref,
  watch,
  computed,
} from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import {
  buildAnimationClip,
  collectNodeNames,
  createEffect,
  type RuntimeEffect,
} from './effects'
import type {
  ClipConfig,
  EffectConfig,
  Model3DLoadedPayload,
  Model3DSceneEvent,
} from './types'

export type {
  ClipConfig,
  ClipTrackConfig,
  EffectConfig,
  EffectKind,
  Model3DLoadedPayload,
  Model3DSceneEvent,
} from './types'

const props = withDefaults(
  defineProps<{
    modelUrl?: string
    animationUrl?: string
    autoPlay?: boolean
    background?: string
    /** 代码关键帧动画（静态模型也能播） */
    clips?: ClipConfig[]
    /** 粒子 / 着色器特效 */
    effects?: EffectConfig[]
  }>(),
  {
    modelUrl: '',
    animationUrl: '',
    autoPlay: false,
    background: '#0b1220',
    clips: () => [],
    effects: () => [],
  },
)

const emit = defineEmits<{
  loaded: [payload: Model3DLoadedPayload]
  progress: [ratio: number]
  event: [payload: Model3DSceneEvent]
}>()

defineOptions({ name: 'Model3DViewer' })

const rootRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
const loading = ref(false)
const progress = ref(0)
const errorMsg = ref('')

const progressText = computed(() =>
  progress.value > 0 ? `加载中 ${Math.round(progress.value * 100)}%` : '加载中…',
)

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let controls: OrbitControls | null = null
let mixer: THREE.AnimationMixer | null = null
let clock: THREE.Clock | null = null
/** 业务模型根（命名 Model，便于 clips 写 Model.xxx） */
let modelRoot: THREE.Object3D | null = null
let contentRoot: THREE.Group | null = null
let rafId = 0
let resizeObserver: ResizeObserver | null = null
let loadToken = 0
let elapsed = 0

const actions = new Map<string, THREE.AnimationAction>()
const runtimeEffects: RuntimeEffect[] = []

const raycaster = new THREE.Raycaster()
const pointer = new THREE.Vector2()
const pickables: THREE.Object3D[] = []

function clearPickables() {
  pickables.length = 0
}

function collectPickables(root: THREE.Object3D) {
  clearPickables()
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh)
      pickables.push(obj)
  })
}

function disposeObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh
    if (!mesh.isMesh)
      return
    mesh.geometry?.dispose()
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const mat of materials) {
      if (!mat)
        continue
      for (const value of Object.values(mat)) {
        if (value instanceof THREE.Texture)
          value.dispose()
      }
      mat.dispose()
    }
  })
}

function fitCameraToObject(object: THREE.Object3D) {
  if (!camera || !controls)
    return
  const box = new THREE.Box3().setFromObject(object)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const maxDim = Math.max(size.x, size.y, size.z) || 1
  const fov = (camera.fov * Math.PI) / 180
  const distance = (maxDim / (2 * Math.tan(fov / 2))) * 1.6
  const direction = new THREE.Vector3(1, 0.6, 1).normalize()
  camera.position.copy(center).add(direction.multiplyScalar(distance))
  camera.near = Math.max(distance / 100, 0.01)
  camera.far = Math.max(distance * 20, 100)
  camera.updateProjectionMatrix()
  controls.target.copy(center)
  controls.update()
}

function clearEffects() {
  while (runtimeEffects.length) {
    const effect = runtimeEffects.pop()!
    effect.dispose()
  }
}

function applyEffects(list: EffectConfig[]) {
  if (!scene)
    return
  clearEffects()
  for (const config of list) {
    try {
      runtimeEffects.push(createEffect(scene, modelRoot, config))
    }
    catch (err) {
      console.warn('[Model3DViewer] effect skipped', config, err)
    }
  }
}

function registerClip(clip: THREE.AnimationClip, loop: boolean | number = true, clamp = false) {
  if (!mixer)
    return
  const name = clip.name || `clip-${actions.size + 1}`
  if (!clip.name)
    clip.name = name
  const action = mixer.clipAction(clip)
  if (loop === false)
    action.setLoop(THREE.LoopOnce, 1)
  else if (typeof loop === 'number')
    action.setLoop(THREE.LoopRepeat, loop)
  else
    action.setLoop(THREE.LoopRepeat, Infinity)
  action.clampWhenFinished = clamp
  actions.set(name, action)
  if (props.autoPlay)
    action.play()
}

function registerConfigClips(configs: ClipConfig[]) {
  for (const config of configs) {
    const clip = buildAnimationClip(config)
    registerClip(clip, config.loop ?? true, config.clampWhenFinished ?? false)
  }
}

function emitLoaded() {
  const animations = [...actions.keys()]
  const nodes = modelRoot ? collectNodeNames(modelRoot) : []
  emit('loaded', {
    animations,
    nodes,
    effects: runtimeEffects.map(e => e.id),
  })
}

function createDemoScene() {
  if (!scene || !contentRoot)
    return

  const group = new THREE.Group()
  group.name = 'Model'

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(4, 64),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.1, roughness: 0.9 }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  floor.name = 'Floor'
  group.add(floor)

  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.7, 0.85, 1.4, 32),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.35 }),
  )
  tank.position.set(-1.2, 0.7, 0)
  tank.castShadow = true
  tank.name = 'StorageTank'
  group.add(tank)

  const pipe = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.18, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.3, roughness: 0.4 }),
  )
  pipe.position.set(0.4, 0.55, 0)
  pipe.castShadow = true
  pipe.name = 'Pipe'
  group.add(pipe)

  const valve = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.06, 16, 32),
    new THREE.MeshStandardMaterial({ color: 0xef4444, metalness: 0.5, roughness: 0.3 }),
  )
  valve.position.set(1.4, 0.55, 0)
  valve.rotation.y = Math.PI / 2
  valve.castShadow = true
  valve.name = 'Valve'
  group.add(valve)

  contentRoot.add(group)
  modelRoot = group
  mixer = new THREE.AnimationMixer(group)
  registerConfigClips(props.clips)
  collectPickables(group)
  fitCameraToObject(group)
  applyEffects(props.effects)
  emit('progress', 1)
  emitLoaded()
}

function unloadModel() {
  mixer?.stopAllAction()
  mixer = null
  actions.clear()
  clearEffects()
  if (contentRoot) {
    while (contentRoot.children.length) {
      const child = contentRoot.children[0]!
      contentRoot.remove(child)
      disposeObject(child)
    }
  }
  modelRoot = null
  clearPickables()
}

async function loadGltf(url: string, onProgress?: (ratio: number) => void): Promise<GLTF> {
  const loader = new GLTFLoader()
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      gltf => resolve(gltf),
      (event) => {
        if (event.total > 0)
          onProgress?.(event.loaded / event.total)
      },
      reject,
    )
  })
}

async function loadModel() {
  if (!scene || !camera || !controls || !contentRoot)
    return

  const token = ++loadToken
  unloadModel()
  errorMsg.value = ''
  loading.value = true
  progress.value = 0
  emit('progress', 0)

  try {
    if (!props.modelUrl) {
      createDemoScene()
      return
    }

    const gltf = await loadGltf(props.modelUrl, (ratio) => {
      if (token !== loadToken)
        return
      progress.value = ratio * (props.animationUrl ? 0.7 : 1)
      emit('progress', progress.value)
    })
    if (token !== loadToken)
      return

    const wrapper = new THREE.Group()
    wrapper.name = 'Model'
    wrapper.add(gltf.scene)
    contentRoot.add(wrapper)
    modelRoot = wrapper
    collectPickables(wrapper)

    mixer = new THREE.AnimationMixer(wrapper)

    for (const clip of gltf.animations)
      registerClip(clip)

    if (props.animationUrl) {
      const animGltf = await loadGltf(props.animationUrl, (ratio) => {
        if (token !== loadToken)
          return
        progress.value = 0.7 + ratio * 0.3
        emit('progress', progress.value)
      })
      if (token !== loadToken)
        return
      for (const clip of animGltf.animations)
        registerClip(clip)
    }

    // 代码 clips 始终可叠加（静态模型靠它播放）
    registerConfigClips(props.clips)

    fitCameraToObject(wrapper)
    applyEffects(props.effects)
    progress.value = 1
    emit('progress', 1)
    emitLoaded()
  }
  catch (err) {
    if (token !== loadToken)
      return
    console.error('[Model3DViewer] load failed', err)
    errorMsg.value = '模型加载失败，已回退到演示场景'
    createDemoScene()
  }
  finally {
    if (token === loadToken)
      loading.value = false
  }
}

function play(name?: string) {
  if (!mixer)
    return
  mixer.timeScale = 1
  if (name) {
    actions.get(name)?.reset().play()
    return
  }
  for (const action of actions.values())
    action.play()
}

function pause() {
  if (mixer)
    mixer.timeScale = 0
}

function stop(name?: string) {
  if (!mixer)
    return
  if (name) {
    actions.get(name)?.stop()
    return
  }
  mixer.stopAllAction()
  mixer.timeScale = 1
}

function setAutoPlay(next: boolean) {
  if (!mixer)
    return
  if (next)
    play()
  else
    pause()
}

function addEffect(config: EffectConfig) {
  if (!scene)
    return null
  const effect = createEffect(scene, modelRoot, config)
  runtimeEffects.push(effect)
  return effect.id
}

function removeEffect(id: string) {
  const index = runtimeEffects.findIndex(e => e.id === id)
  if (index < 0)
    return
  runtimeEffects[index]!.dispose()
  runtimeEffects.splice(index, 1)
}

function listNodeNames() {
  return modelRoot ? collectNodeNames(modelRoot) : []
}

function resize() {
  if (!rootRef.value || !renderer || !camera)
    return
  const { clientWidth: w, clientHeight: h } = rootRef.value
  if (!w || !h)
    return
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
}

function onPointer(type: Model3DSceneEvent['type'], event: PointerEvent) {
  if (!rootRef.value || !camera)
    return
  const rect = rootRef.value.getBoundingClientRect()
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)
  const hits = raycaster.intersectObjects(pickables, true)
  const hit = hits[0]
  emit('event', {
    type,
    objectName: hit?.object?.name || null,
    point: hit
      ? { x: hit.point.x, y: hit.point.y, z: hit.point.z }
      : null,
  })
}

function animate() {
  rafId = requestAnimationFrame(animate)
  const delta = clock?.getDelta() ?? 0
  elapsed += delta
  mixer?.update(delta)
  for (const effect of runtimeEffects)
    effect.update(delta, elapsed)
  if (camera) {
    for (const effect of runtimeEffects) {
      if (effect.kind === 'heat')
        effect.root.quaternion.copy(camera.quaternion)
    }
  }
  controls?.update()
  if (renderer && scene && camera)
    renderer.render(scene, camera)
}

function init() {
  if (!canvasRef.value || !rootRef.value)
    return

  scene = new THREE.Scene()
  scene.background = new THREE.Color(props.background)

  contentRoot = new THREE.Group()
  contentRoot.name = 'ContentRoot'
  scene.add(contentRoot)

  camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000)
  camera.position.set(4, 3, 5)

  renderer = new THREE.WebGLRenderer({
    canvas: canvasRef.value,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.outputColorSpace = THREE.SRGBColorSpace

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08

  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.85)
  scene.add(hemi)
  const dir = new THREE.DirectionalLight(0xffffff, 1.1)
  dir.position.set(5, 8, 4)
  dir.castShadow = true
  dir.shadow.mapSize.set(1024, 1024)
  scene.add(dir)
  scene.add(new THREE.AmbientLight(0xffffff, 0.25))

  clock = new THREE.Clock()
  resize()
  resizeObserver = new ResizeObserver(() => resize())
  resizeObserver.observe(rootRef.value)

  canvasRef.value.addEventListener('pointerdown', onClick)
  animate()
  void loadModel()
}

function onClick(event: PointerEvent) {
  onPointer('click', event)
}

function destroy() {
  cancelAnimationFrame(rafId)
  resizeObserver?.disconnect()
  resizeObserver = null
  canvasRef.value?.removeEventListener('pointerdown', onClick)
  unloadModel()
  controls?.dispose()
  controls = null
  renderer?.dispose()
  renderer = null
  scene = null
  camera = null
  clock = null
  contentRoot = null
  loadToken++
}

watch(
  () => [props.modelUrl, props.animationUrl] as const,
  () => {
    void loadModel()
  },
)

watch(
  () => props.clips,
  () => {
    void loadModel()
  },
  { deep: true },
)

watch(
  () => props.effects,
  (list) => {
    applyEffects(list || [])
  },
  { deep: true },
)

watch(
  () => props.autoPlay,
  (value) => {
    setAutoPlay(value)
  },
)

watch(
  () => props.background,
  (value) => {
    if (scene)
      scene.background = new THREE.Color(value)
  },
)

onMounted(() => init())
onBeforeUnmount(() => destroy())

defineExpose({
  play,
  pause,
  stop,
  reload: loadModel,
  addEffect,
  removeEffect,
  clearEffects,
  listNodeNames,
})
</script>

<style scoped>
.model-3d-viewer {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 360px;
  overflow: hidden;
  background: #0b1220;
}
.model-3d-viewer__canvas {
  display: block;
  width: 100%;
  height: 100%;
}
.model-3d-viewer__mask,
.model-3d-viewer__error {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}
.model-3d-viewer__mask {
  background: rgba(11, 18, 32, 0.45);
}
.model-3d-viewer__error {
  top: auto;
  bottom: 12px;
  inset-inline: 12px;
  height: auto;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(127, 29, 29, 0.85);
  color: #fecaca;
  font-size: 13px;
  justify-content: flex-start;
}
</style>

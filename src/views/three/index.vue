<template>
  <div class="three-home">
    <aside class="three-home__panel">
      <header class="three-home__header">
        <h1>通用 3D 模型引擎</h1>
        <p>模型 + 代码动画 clips + 粒子/着色器特效。事故场景只需换配置。</p>
      </header>

      <n-form label-placement="top" size="small" class="three-home__form">
        <n-form-item label="演示预设">
          <n-select
            v-model:value="preset"
            :options="presetOptions"
            @update:value="onPresetChange"
          />
        </n-form-item>
        <n-form-item label="model-url">
          <n-input
            v-model:value="modelUrl"
            type="textarea"
            :autosize="{ minRows: 2, maxRows: 3 }"
            placeholder="留空 = 内置演示场景"
          />
        </n-form-item>
        <n-form-item label="特效（可多选）">
          <n-checkbox-group v-model:value="effectKinds">
            <n-space>
              <n-checkbox value="smoke" label="烟雾" />
              <n-checkbox value="fire" label="火焰" />
              <n-checkbox value="spark" label="火花" />
              <n-checkbox value="heat" label="热浪着色" />
            </n-space>
          </n-checkbox-group>
        </n-form-item>
        <n-form-item label="自动播放动画">
          <n-switch v-model:value="autoPlay" />
        </n-form-item>
        <n-space>
          <n-button type="primary" @click="applyAll">应用</n-button>
          <n-button @click="viewerRef?.play()">播放</n-button>
          <n-button @click="viewerRef?.pause()">暂停</n-button>
          <n-button @click="viewerRef?.stop()">停止</n-button>
        </n-space>
        <n-space style="margin-top: 8px">
          <n-button size="tiny" @click="burstSpark">触发火花</n-button>
          <n-button size="tiny" @click="viewerRef?.clearEffects()">清除特效</n-button>
        </n-space>
      </n-form>

      <n-divider />

      <div class="three-home__meta">
        <div>加载进度：{{ Math.round(progress * 100) }}%</div>
        <div>动画轨道：{{ animations.length ? animations.join(', ') : '无' }}</div>
        <div>特效实例：{{ effectIds.length ? effectIds.join(', ') : '无' }}</div>
        <div>节点名：{{ nodesPreview }}</div>
        <n-alert
          v-if="loaded && !animations.length"
          type="warning"
          :bordered="false"
          style="margin-top: 8px"
          title="无动画轨道"
        >
          可改用「Helmet + 代码旋转」预设，或自己传 clips。
        </n-alert>
        <n-alert
          type="info"
          :bordered="false"
          style="margin-top: 8px"
          title="怎么写代码动画 / 特效"
        >
          <ul class="three-home__tips">
            <li><code>clips</code>：KeyframeTrack 配置，路径用节点名，如 <code>Valve.rotation[z]</code></li>
            <li><code>effects</code>：<code>smoke / fire / spark / heat</code>，可挂 <code>target</code> 节点</li>
            <li>运行时：<code>addEffect</code> / <code>play('ClipName')</code></li>
          </ul>
        </n-alert>
        <div>最近事件：{{ lastEventText }}</div>
      </div>
    </aside>

    <main class="three-home__stage">
      <Model3DViewer
        ref="viewerRef"
        :model-url="appliedModelUrl"
        :clips="appliedClips"
        :effects="appliedEffects"
        :auto-play="autoPlay"
        @loaded="onLoaded"
        @progress="onProgress"
        @event="onSceneEvent"
      />
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import Model3DViewer from '@/components/three/Model3DViewer.vue'
import type {
  ClipConfig,
  EffectConfig,
  EffectKind,
  Model3DLoadedPayload,
  Model3DSceneEvent,
} from '@/components/three/Model3DViewer.vue'

defineOptions({ name: 'ThreeHome' })

const SAMPLE_BASE
  = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0'
const SAMPLE_HELMET = `${SAMPLE_BASE}/DamagedHelmet/glTF-Binary/DamagedHelmet.glb`
const SAMPLE_FOX = `${SAMPLE_BASE}/Fox/glTF-Binary/Fox.glb`

/** 路径以 mixer 根为基准；`.rotation[y]` 表示根节点自身 */
const helmetSpinClips: ClipConfig[] = [
  {
    name: 'HelmetSpin',
    duration: 4,
    loop: true,
    tracks: [{
      path: '.rotation[y]',
      times: [0, 2, 4],
      values: [0, Math.PI, Math.PI * 2],
      type: 'number',
    }],
  },
]

const demoClips: ClipConfig[] = [
  {
    name: 'ValveSpin',
    duration: 2,
    tracks: [{
      path: 'Valve.rotation[z]',
      times: [0, 1, 2],
      values: [0, Math.PI, Math.PI * 2],
      type: 'number',
    }],
  },
  {
    name: 'TankPulse',
    duration: 1.6,
    tracks: [{
      path: 'StorageTank.scale',
      times: [0, 0.8, 1.6],
      values: [1, 1, 1, 1.08, 1.08, 1.08, 1, 1, 1],
      type: 'vector',
    }],
  },
  {
    name: 'PipeShake',
    duration: 0.8,
    tracks: [{
      path: 'Pipe.position',
      times: [0, 0.2, 0.4, 0.6, 0.8],
      values: [0.4, 0.55, 0, 0.4, 0.58, 0.02, 0.4, 0.55, 0, 0.4, 0.52, -0.02, 0.4, 0.55, 0],
      type: 'vector',
    }],
  },
]

/** 事故复盘：阀门 + 罐体 */
const accidentClips: ClipConfig[] = [
  {
    name: 'ValveOpen',
    duration: 2,
    loop: true,
    tracks: [{
      path: 'Valve.rotation[z]',
      times: [0, 2],
      values: [0, Math.PI * 1.5],
      type: 'number',
    }],
  },
  {
    name: 'TankPulse',
    duration: 1.2,
    loop: true,
    tracks: [{
      path: 'StorageTank.scale',
      times: [0, 0.6, 1.2],
      values: [1, 1, 1, 1.1, 1.1, 1.1, 1, 1, 1],
      type: 'vector',
    }],
  },
]

const presetOptions = [
  { label: '内置场景（代码动画）', value: 'demo' },
  { label: '事故复盘（动画 + 烟火热浪）', value: 'accident' },
  { label: 'Helmet + 代码旋转', value: 'helmet-spin' },
  { label: 'Fox（模型自带动画）', value: 'fox' },
  { label: '仅粒子特效演示', value: 'particles' },
  { label: '自定义', value: 'custom' },
]

const preset = ref('accident')
const modelUrl = ref('')
const autoPlay = ref(true)
const effectKinds = ref<EffectKind[]>(['smoke', 'fire', 'heat'])
const clips = ref<ClipConfig[]>(accidentClips)

const appliedModelUrl = ref('')
const appliedClips = ref<ClipConfig[]>(accidentClips)
const appliedEffects = ref<EffectConfig[]>([])

const progress = ref(0)
const animations = ref<string[]>([])
const nodes = ref<string[]>([])
const effectIds = ref<string[]>([])
const loaded = ref(false)
const lastEvent = ref<Model3DSceneEvent | null>(null)
const viewerRef = ref<InstanceType<typeof Model3DViewer> | null>(null)

const nodesPreview = computed(() =>
  nodes.value.length ? nodes.value.slice(0, 8).join(', ') + (nodes.value.length > 8 ? '…' : '') : '无',
)

const lastEventText = computed(() => {
  const e = lastEvent.value
  if (!e)
    return '点击模型查看设备拾取'
  const point = e.point
    ? `(${e.point.x.toFixed(2)}, ${e.point.y.toFixed(2)}, ${e.point.z.toFixed(2)})`
    : '-'
  return `${e.type} · ${e.objectName || '空白'} · ${point}`
})

function buildEffectsFromKinds(kinds: EffectKind[]): EffectConfig[] {
  const list: EffectConfig[] = []
  if (kinds.includes('smoke')) {
    list.push({
      id: 'smoke-main',
      kind: 'smoke',
      target: 'Valve',
      position: [1.4, 0.6, 0],
      intensity: 1.2,
      color: '#94a3b8',
    })
  }
  if (kinds.includes('fire')) {
    list.push({
      id: 'fire-main',
      kind: 'fire',
      target: 'Pipe',
      position: [0.4, 0.55, 0],
      intensity: 1,
      color: '#fb923c',
    })
  }
  if (kinds.includes('spark')) {
    list.push({
      id: 'spark-main',
      kind: 'spark',
      target: 'Valve',
      position: [1.4, 0.55, 0],
      intensity: 1.4,
      count: 100,
    })
  }
  if (kinds.includes('heat')) {
    list.push({
      id: 'heat-main',
      kind: 'heat',
      target: 'StorageTank',
      position: [-1.2, 0.7, 0],
      intensity: 1.1,
      color: '#f97316',
    })
  }
  return list
}

function onPresetChange(value: string) {
  if (value === 'demo') {
    modelUrl.value = ''
    clips.value = demoClips
    effectKinds.value = []
    autoPlay.value = true
  }
  else if (value === 'accident') {
    modelUrl.value = ''
    clips.value = accidentClips
    effectKinds.value = ['smoke', 'fire', 'heat']
    autoPlay.value = true
  }
  else if (value === 'helmet-spin') {
    modelUrl.value = SAMPLE_HELMET
    clips.value = helmetSpinClips
    effectKinds.value = []
    autoPlay.value = true
  }
  else if (value === 'fox') {
    modelUrl.value = SAMPLE_FOX
    clips.value = []
    effectKinds.value = []
    autoPlay.value = true
  }
  else if (value === 'particles') {
    modelUrl.value = ''
    clips.value = []
    effectKinds.value = ['smoke', 'fire', 'spark', 'heat']
    autoPlay.value = false
  }
  applyAll()
}

function applyAll() {
  loaded.value = false
  animations.value = []
  effectIds.value = []
  appliedModelUrl.value = modelUrl.value.trim()
  appliedClips.value = clips.value
  appliedEffects.value = buildEffectsFromKinds(effectKinds.value)
}

function burstSpark() {
  viewerRef.value?.addEffect({
    id: `spark-${Date.now()}`,
    kind: 'spark',
    target: 'Valve',
    position: [1.4, 0.55, 0],
    intensity: 1.6,
    count: 120,
  })
}

function onLoaded(payload: Model3DLoadedPayload) {
  loaded.value = true
  animations.value = payload.animations
  nodes.value = payload.nodes
  effectIds.value = payload.effects
}

function onProgress(ratio: number) {
  progress.value = ratio
}

function onSceneEvent(payload: Model3DSceneEvent) {
  lastEvent.value = payload
}

// 默认进入事故复盘预设
applyAll()
</script>

<style scoped>
.three-home {
  display: grid;
  grid-template-columns: minmax(300px, 380px) 1fr;
  height: 100vh;
  min-height: 560px;
  background: #0f172a;
  color: #e2e8f0;
}
.three-home__panel {
  padding: 20px 18px;
  border-right: 1px solid rgba(148, 163, 184, 0.18);
  background: linear-gradient(180deg, #111827 0%, #0b1220 100%);
  overflow: auto;
}
.three-home__header h1 {
  margin: 0 0 8px;
  font-size: 20px;
  font-weight: 700;
}
.three-home__header p {
  margin: 0 0 16px;
  color: #94a3b8;
  line-height: 1.6;
  font-size: 13px;
}
.three-home__form :deep(.n-form-item-label) {
  color: #cbd5e1;
}
.three-home__meta {
  display: grid;
  gap: 8px;
  font-size: 13px;
  color: #94a3b8;
  line-height: 1.5;
  word-break: break-all;
}
.three-home__tips {
  margin: 4px 0 0;
  padding-left: 18px;
  line-height: 1.7;
}
.three-home__tips code {
  color: #7dd3fc;
}
.three-home__stage {
  min-width: 0;
  min-height: 0;
}
@media (max-width: 900px) {
  .three-home {
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr;
    height: auto;
  }
  .three-home__stage {
    height: 60vh;
    min-height: 360px;
  }
}
</style>

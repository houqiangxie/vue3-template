import * as THREE from 'three'
import type { EffectConfig, EffectKind } from './types'

export interface RuntimeEffect {
  id: string
  kind: EffectKind
  root: THREE.Object3D
  update: (delta: number, elapsed: number) => void
  dispose: () => void
}

let softTexture: THREE.Texture | null = null

function getSoftTexture() {
  if (softTexture)
    return softTexture
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.4, 'rgba(255,255,255,0.45)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  softTexture = new THREE.CanvasTexture(canvas)
  softTexture.needsUpdate = true
  return softTexture
}

function findTarget(
  scene: THREE.Scene,
  modelRoot: THREE.Object3D | null,
  name?: string,
): THREE.Object3D | null {
  if (!name)
    return null
  const searchRoots = [modelRoot, scene].filter(Boolean) as THREE.Object3D[]
  for (const root of searchRoots) {
    const obj = root.getObjectByName(name)
    if (obj)
      return obj
  }
  return null
}

function resolveAnchor(
  scene: THREE.Scene,
  modelRoot: THREE.Object3D | null,
  config: EffectConfig,
): { parent: THREE.Object3D; local: THREE.Vector3 } {
  const target = findTarget(scene, modelRoot, config.target)
  const [x = 0, y = 0.35, z = 0] = config.position || [0, 0.35, 0]
  if (target) {
    // 有 target 时 position 视为局部偏移
    return {
      parent: target,
      local: new THREE.Vector3(
        config.position ? x : 0,
        config.position ? y : 0.35,
        config.position ? z : 0,
      ),
    }
  }
  return {
    parent: scene,
    local: new THREE.Vector3(x, y, z),
  }
}

function createParticleEffect(
  scene: THREE.Scene,
  modelRoot: THREE.Object3D | null,
  config: EffectConfig,
  kind: 'smoke' | 'fire' | 'spark',
): RuntimeEffect {
  const id = config.id || `${kind}-${Math.random().toString(36).slice(2, 8)}`
  const intensity = config.intensity ?? 1
  const count = config.count ?? (kind === 'spark' ? 80 : kind === 'fire' ? 120 : 100)
  const { parent, local } = resolveAnchor(scene, modelRoot, config)

  const positions = new Float32Array(count * 3)
  const velocities = new Float32Array(count * 3)
  const lifetimes = new Float32Array(count)
  const ages = new Float32Array(count)

  const seedParticle = (i: number, burst = false) => {
    const i3 = i * 3
    // 粒子坐标在 Points 局部空间（Points 已挂到目标节点）
    positions[i3] = (Math.random() - 0.5) * 0.2 * intensity
    positions[i3 + 1] = Math.random() * 0.1
    positions[i3 + 2] = (Math.random() - 0.5) * 0.2 * intensity
    ages[i] = Math.random() * 0.5

    if (kind === 'smoke') {
      velocities[i3] = (Math.random() - 0.5) * 0.15
      velocities[i3 + 1] = 0.25 + Math.random() * 0.35 * intensity
      velocities[i3 + 2] = (Math.random() - 0.5) * 0.15
      lifetimes[i] = 1.8 + Math.random() * 1.4
    }
    else if (kind === 'fire') {
      velocities[i3] = (Math.random() - 0.5) * 0.2
      velocities[i3 + 1] = 0.6 + Math.random() * 0.8 * intensity
      velocities[i3 + 2] = (Math.random() - 0.5) * 0.2
      lifetimes[i] = 0.6 + Math.random() * 0.5
    }
    else {
      const speed = (burst ? 1.8 : 0.6) * intensity
      const theta = Math.random() * Math.PI * 2
      const phi = Math.random() * Math.PI * 0.45
      velocities[i3] = Math.cos(theta) * Math.sin(phi) * speed
      velocities[i3 + 1] = Math.cos(phi) * speed
      velocities[i3 + 2] = Math.sin(theta) * Math.sin(phi) * speed
      lifetimes[i] = 0.4 + Math.random() * 0.5
    }
  }

  for (let i = 0; i < count; i++)
    seedParticle(i, kind === 'spark')

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))

  const color = new THREE.Color(
    config.color
    || (kind === 'smoke' ? '#94a3b8' : kind === 'fire' ? '#fb923c' : '#fde68a'),
  )

  const material = new THREE.PointsMaterial({
    map: getSoftTexture(),
    color,
    size: (kind === 'smoke' ? 0.55 : kind === 'fire' ? 0.35 : 0.18) * intensity,
    transparent: true,
    opacity: kind === 'smoke' ? 0.45 : 0.85,
    depthWrite: false,
    blending: kind === 'smoke' ? THREE.NormalBlending : THREE.AdditiveBlending,
    sizeAttenuation: true,
  })

  const points = new THREE.Points(geometry, material)
  points.name = `Effect:${id}`
  points.frustumCulled = false
  points.position.copy(local)
  parent.add(points)

  return {
    id,
    kind,
    root: points,
    update(delta) {
      const gravity = kind === 'spark' ? -1.8 : kind === 'fire' ? -0.15 : 0.02
      for (let i = 0; i < count; i++) {
        const i3 = i * 3
        ages[i] += delta
        if (ages[i] >= lifetimes[i]) {
          seedParticle(i, false)
          continue
        }
        positions[i3] += velocities[i3] * delta
        positions[i3 + 1] += velocities[i3 + 1] * delta
        positions[i3 + 2] += velocities[i3 + 2] * delta
        velocities[i3 + 1] += gravity * delta
        if (kind === 'smoke') {
          velocities[i3] += (Math.random() - 0.5) * 0.02
          velocities[i3 + 2] += (Math.random() - 0.5) * 0.02
        }
      }
      geometry.attributes.position.needsUpdate = true
      const lifeRatio = kind === 'fire' ? 0.7 + Math.sin(performance.now() * 0.01) * 0.15 : 1
      material.opacity = (kind === 'smoke' ? 0.4 : 0.8) * lifeRatio
    },
    dispose() {
      parent.remove(points)
      geometry.dispose()
      material.dispose()
    },
  }
}

function createHeatEffect(
  scene: THREE.Scene,
  modelRoot: THREE.Object3D | null,
  config: EffectConfig,
): RuntimeEffect {
  const id = config.id || `heat-${Math.random().toString(36).slice(2, 8)}`
  const intensity = config.intensity ?? 1
  const target = findTarget(scene, modelRoot, config.target)
  const [px = 0, py = 0.7, pz = 0] = config.position || [-1.2, 0.7, 0]
  const offset = new THREE.Vector3(
    target ? (config.position ? px : 0) : px,
    (target ? (config.position ? py : 0.9) : py) + 0.2 * intensity,
    target ? (config.position ? pz : 0) : pz,
  )

  const uniforms = {
    uTime: { value: 0 },
    uIntensity: { value: intensity },
    uColor: { value: new THREE.Color(config.color || '#f97316') },
  }

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColor;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
      }

      void main() {
        vec2 uv = vUv;
        float n = noise(uv * 4.0 + vec2(0.0, uTime * 0.8));
        float n2 = noise(uv * 7.0 - vec2(uTime * 0.5, 0.0));
        float wave = smoothstep(0.2, 0.9, n * 0.65 + n2 * 0.35);
        float falloff = smoothstep(0.0, 0.25, uv.y) * (1.0 - smoothstep(0.55, 1.0, uv.y));
        float edge = 1.0 - smoothstep(0.35, 0.5, abs(uv.x - 0.5));
        float alpha = wave * falloff * edge * 0.55 * uIntensity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  })

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2 * intensity, 1.8 * intensity), material)
  mesh.name = `Effect:${id}`
  // 热浪挂在场景根，便于 billboard 朝向相机，并每帧跟随 target
  scene.add(mesh)

  const world = new THREE.Vector3()
  return {
    id,
    kind: 'heat',
    root: mesh,
    update(_delta, elapsed) {
      uniforms.uTime.value = elapsed
      if (target) {
        target.getWorldPosition(world)
        mesh.position.copy(world).add(offset)
      }
      else {
        mesh.position.copy(offset)
      }
    },
    dispose() {
      scene.remove(mesh)
      mesh.geometry.dispose()
      material.dispose()
    },
  }
}

/** 根据配置创建运行时特效 */
export function createEffect(
  scene: THREE.Scene,
  modelRoot: THREE.Object3D | null,
  config: EffectConfig,
): RuntimeEffect {
  switch (config.kind) {
    case 'smoke':
    case 'fire':
    case 'spark':
      return createParticleEffect(scene, modelRoot, config, config.kind)
    case 'heat':
      return createHeatEffect(scene, modelRoot, config)
    default:
      throw new Error(`[effects] unknown kind: ${(config as EffectConfig).kind}`)
  }
}

/** 把 ClipConfig 转成 THREE.AnimationClip */
export function buildAnimationClip(config: import('./types').ClipConfig): THREE.AnimationClip {
  const tracks = config.tracks.map((track) => {
    const inferred
      = track.type
        || (track.path.includes('[') || track.values.length === track.times.length
          ? 'number'
          : track.values.length === track.times.length * 4
            ? 'quaternion'
            : track.values.length === track.times.length * 3
              ? 'vector'
              : 'number')

    if (inferred === 'vector')
      return new THREE.VectorKeyframeTrack(track.path, track.times, track.values)
    if (inferred === 'quaternion')
      return new THREE.QuaternionKeyframeTrack(track.path, track.times, track.values)
    if (inferred === 'color')
      return new THREE.ColorKeyframeTrack(track.path, track.times, track.values)
    return new THREE.NumberKeyframeTrack(track.path, track.times, track.values)
  })
  return new THREE.AnimationClip(config.name, config.duration, tracks)
}

export function collectNodeNames(root: THREE.Object3D): string[] {
  const names: string[] = []
  root.traverse((obj) => {
    if (obj.name)
      names.push(obj.name)
  })
  return names
}

/** 代码关键帧轨道：对应 THREE.KeyframeTrack */
export interface ClipTrackConfig {
  /** 相对 mixer 根节点的路径，如 `Valve.rotation[z]`、`Model.rotation[y]` */
  path: string
  times: number[]
  values: number[]
  /** 不传则按 values 长度与 path 推断 */
  type?: 'number' | 'vector' | 'quaternion' | 'color'
}

/** 代码 AnimationClip 配置 */
export interface ClipConfig {
  name: string
  duration: number
  tracks: ClipTrackConfig[]
  /** true / 省略 = 无限循环；false = 播一次；数字 = 循环次数 */
  loop?: boolean | number
  /** 播完停在最后一帧 */
  clampWhenFinished?: boolean
}

export type EffectKind = 'smoke' | 'fire' | 'spark' | 'heat'

/** 粒子 / 着色器特效配置 */
export interface EffectConfig {
  id?: string
  kind: EffectKind
  /** 挂到场景中的物体名；不传则用 position */
  target?: string
  position?: [number, number, number]
  /** 强度 / 规模，默认 1 */
  intensity?: number
  color?: string
  /** 粒子数量，默认按 kind */
  count?: number
}

export interface Model3DSceneEvent {
  type: 'click' | 'pointermove'
  objectName: string | null
  point: { x: number; y: number; z: number } | null
}

export interface Model3DLoadedPayload {
  animations: string[]
  nodes: string[]
  effects: string[]
}

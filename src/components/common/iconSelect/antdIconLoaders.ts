import type { Component } from 'vue'

/**
 * 打开 IconSelect 时再动态加载 @vicons/antd，避免随公共 chunk 同步打入整包。
 */
let iconMap: Record<string, Component> | null = null
let loading: Promise<Record<string, Component>> | null = null

async function ensureIconMap(): Promise<Record<string, Component>> {
  if (iconMap)
    return iconMap
  if (!loading) {
    loading = import('@vicons/antd').then((mod) => {
      const map: Record<string, Component> = {}
      for (const [name, value] of Object.entries(mod)) {
        if (/^[A-Z]/.test(name) && value && (typeof value === 'object' || typeof value === 'function'))
          map[name] = value as Component
      }
      iconMap = map
      return map
    })
  }
  return loading
}

export async function loadAntdIconNames(): Promise<string[]> {
  const map = await ensureIconMap()
  return Object.keys(map).sort()
}

export async function loadAntdIcon(name: string): Promise<Component | null> {
  if (!name)
    return null
  const map = await ensureIconMap()
  return map[name] ?? null
}

export function getCachedAntdIcon(name: string): Component | null {
  return iconMap?.[name] ?? null
}

import type { Ref } from 'vue'

export interface UseTreeListOptions<T = Record<string, any>> {
  /** 拉取完整树 */
  fetcher: () => Promise<T[]>
  /** 客户端过滤（按 searchModel） */
  filter?: (data: T[], model: Record<string, unknown>) => T[]
  /** 搜索初始值 */
  defaults?: Record<string, unknown>
  /** 挂载后立即请求，默认 true */
  immediate?: boolean
  /** 每次成功拉取后的回调（如清空勾选） */
  onFetched?: () => void
}

/**
 * 树表列表（无分页）：Dept / Menu 等客户端过滤场景
 */
export function useTreeList<T extends Record<string, any> = Record<string, any>>(
  options: UseTreeListOptions<T>,
) {
  const {
    fetcher,
    filter,
    defaults = {},
    immediate = true,
    onFetched,
  } = options

  const searchModel = ref({ ...defaults }) as Ref<Record<string, unknown>>
  const tableData = ref<T[]>([]) as Ref<T[]>
  /** immediate 时初始即为 loading，避免首屏空状态闪烁 */
  const loading = ref(immediate)
  /** 递增序号：只应用最后一次请求结果，避免快搜竞态 */
  let fetchSeq = 0

  async function fetchList() {
    const seq = ++fetchSeq
    loading.value = true
    try {
      const data = await fetcher()
      if (seq !== fetchSeq)
        return
      tableData.value = filter ? filter(data, searchModel.value) : data
      onFetched?.()
    }
    finally {
      if (seq === fetchSeq)
        loading.value = false
    }
  }

  function handleSearch(payload?: Record<string, unknown>) {
    if (payload)
      Object.assign(searchModel.value, payload)
    return fetchList()
  }

  function handleReset(resetDefaults?: Record<string, unknown>) {
    searchModel.value = { ...defaults, ...resetDefaults }
    return fetchList()
  }

  if (immediate) {
    onMounted(() => {
      void fetchList()
    })
  }

  return {
    searchModel,
    tableData,
    loading,
    fetchList,
    handleSearch,
    handleReset,
  }
}

/** 按谓词过滤树（保留命中节点的祖先链） */
export function filterTreeBy<T extends Record<string, any>>(
  nodes: T[],
  match: (node: T) => boolean,
  childrenKey: keyof T & string = 'children' as keyof T & string,
): T[] {
  return nodes.reduce<T[]>((acc, node) => {
    const rawChildren = node[childrenKey]
    const children = Array.isArray(rawChildren)
      ? filterTreeBy(rawChildren as T[], match, childrenKey)
      : []
    if (match(node) || children.length) {
      acc.push({
        ...node,
        [childrenKey]: children.length ? children : undefined,
      })
    }
    return acc
  }, [])
}

/** 按名称字段过滤树（保留命中节点的祖先链） */
export function filterTreeByKeyword<T extends Record<string, any>>(
  nodes: T[],
  keyword: string,
  nameKey: keyof T & string,
  childrenKey: keyof T & string = 'children' as keyof T & string,
): T[] {
  if (!keyword)
    return nodes
  return filterTreeBy(
    nodes,
    node => String(node[nameKey] ?? '').includes(keyword),
    childrenKey,
  )
}

/** 按状态字段过滤树（保留命中节点的祖先链） */
export function filterTreeByStatus<T extends Record<string, any>>(
  nodes: T[],
  status: string,
  statusKey: keyof T & string = 'status' as keyof T & string,
  childrenKey: keyof T & string = 'children' as keyof T & string,
): T[] {
  if (status == null || status === '')
    return nodes
  return filterTreeBy(
    nodes,
    node => String(node[statusKey]) === status,
    childrenKey,
  )
}

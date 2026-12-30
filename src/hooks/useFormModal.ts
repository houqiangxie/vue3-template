export type FormModalMode = 'create' | 'edit' | 'view'

export interface UseFormModalOptions {
  /**
   * 打开编辑/查看时：接口行数据 → 表单模型
   * @example 把 beginTime/endTime 合成 dateRange
   */
  mapToForm?: (row: Record<string, unknown>) => Record<string, unknown>
}

/**
 * 新增/编辑/查看弹窗样板：可见性、默认值、提交态
 * getDefaults 在 openCreate/openEdit/openView 时才调用，便于依赖后方定义的 fields
 */
export function useFormModal(
  getDefaults: () => Record<string, unknown>,
  options?: UseFormModalOptions,
) {
  const mapToForm = options?.mapToForm

  const formVisible = ref(false)
  const formData = ref<Record<string, unknown>>({})
  const formMode = ref<FormModalMode>('create')
  const submitting = ref(false)

  const isEdit = computed(() => formMode.value === 'edit')
  const isView = computed(() => formMode.value === 'view')
  const isCreate = computed(() => formMode.value === 'create')

  function applyRow(row: object, extra?: Record<string, unknown>) {
    const source = row as Record<string, unknown>
    const mapped = mapToForm ? mapToForm(source) : source
    // 先铺默认值，再叠行数据 / mapToForm，避免缺字段时 CommonForm 不再次 init
    formData.value = { ...getDefaults(), ...mapped, ...extra }
  }

  function openCreate(extra?: Record<string, unknown>) {
    formMode.value = 'create'
    formData.value = { ...getDefaults(), ...extra }
    formVisible.value = true
  }

  /** 接受任意行对象，避免业务页反复 `as unknown as Record` */
  function openEdit(row: object, extra?: Record<string, unknown>) {
    formMode.value = 'edit'
    applyRow(row, extra)
    formVisible.value = true
  }

  /** 查看（只读）：同样走 mapToForm */
  function openView(row: object, extra?: Record<string, unknown>) {
    formMode.value = 'view'
    applyRow(row, extra)
    formVisible.value = true
  }

  function close() {
    formVisible.value = false
  }

  /**
   * 按模式拼标题：formTitle('岗位') → 新增岗位 / 修改岗位 / 查看岗位
   */
  function formTitle(
    entity: string,
    labels?: Partial<Record<FormModalMode, string>>,
  ) {
    const map: Record<FormModalMode, string> = {
      create: '新增',
      edit: '修改',
      view: '查看',
      ...labels,
    }
    return `${map[formMode.value]}${entity}`
  }

  async function withSubmit(fn: () => Promise<void>) {
    if (formMode.value === 'view')
      return
    submitting.value = true
    try {
      await fn()
      formVisible.value = false
    }
    finally {
      submitting.value = false
    }
  }

  return {
    formVisible,
    formData,
    formMode,
    isEdit,
    isView,
    isCreate,
    submitting,
    openCreate,
    openEdit,
    openView,
    close,
    formTitle,
    withSubmit,
  }
}

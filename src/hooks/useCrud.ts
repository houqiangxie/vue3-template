import type { Ref } from 'vue'
import type { UsePageListOptions } from './usePageList'
import type { UseTreeListOptions } from './useTreeList'
import { useMessage } from 'naive-ui'
import { useConfirm } from './useConfirm'
import { usePageList } from './usePageList'
import { useTreeList } from './useTreeList'
import { useFormModal } from './useFormModal'

export interface BuildPayloadContext {
  isEdit: boolean
}

interface UseCrudFormOptions {
  /** 表单默认值工厂 */
  formDefaults: () => Record<string, unknown>
  /**
   * 提交前转换表单数据（create / update 共用）
   * @example 拆分数组、去掉 UI-only 字段、合并 menuIds
   */
  buildPayload?: (
    formData: Record<string, unknown>,
    ctx: BuildPayloadContext,
  ) => Record<string, unknown>
  /**
   * 打开编辑时：接口行数据 → 表单模型
   * @example beginTime/endTime → dateRange
   */
  mapToForm?: (row: Record<string, unknown>) => Record<string, unknown>
}

/** 分页列表 CRUD（默认） */
export type UseCrudPageOptions<T extends Record<string, any> = Record<string, any>> =
  UsePageListOptions<T> & UseCrudFormOptions & {
    mode?: 'page'
  }

/** 树表 CRUD（Dept / Menu 等） */
export type UseCrudTreeOptions<T extends Record<string, any> = Record<string, any>> =
  UseTreeListOptions<T> & UseCrudFormOptions & {
    mode: 'tree'
  }

export type UseCrudOptions<T extends Record<string, any> = Record<string, any>> =
  | UseCrudPageOptions<T>
  | UseCrudTreeOptions<T>

export interface SubmitCreateOrUpdateOptions {
  /**
   * 覆盖本次提交的原始数据（仍会走 buildPayload）
   * 不传则取 formData
   */
  payload?: Record<string, unknown>
  /** 在 fetchList 之前执行（如刷新树选项） */
  beforeFetch?: () => void | Promise<void>
}

export interface RemoveBatchAndRefreshOptions {
  /** 实体名，如「岗位」 */
  label: string
  /** 覆盖选中 ids；默认用内部 checkedIds */
  ids?: Array<string | number>
}

// 业务 API 多为 Partial<SysXxx>，用宽松签名避免每页包装
type CrudApiFn = (payload: any) => Promise<unknown>

type SubmitCreateOrUpdate = (
  createApi: CrudApiFn,
  updateApi: CrudApiFn,
  options?: SubmitCreateOrUpdateOptions,
) => Promise<void>

type RemoveAndRefresh = (
  action: () => Promise<unknown>,
  successMessage?: string,
) => Promise<void>

type RemoveBatchAndRefresh = (
  action: (ids: Array<string | number>) => Promise<unknown>,
  options: RemoveBatchAndRefreshOptions,
) => void

type CrudExtras = {
  checkedIds: Ref<Array<string | number>>
  clearChecked: () => void
  submitCreateOrUpdate: SubmitCreateOrUpdate
  removeAndRefresh: RemoveAndRefresh
  removeBatchAndRefresh: RemoveBatchAndRefresh
}

/**
 * 标准 CRUD：列表（usePageList / useTreeList）+ useFormModal + 勾选
 * - mode 省略或 'page' → 分页列表
 * - mode: 'tree' → 树表（无分页，客户端过滤）
 * - 搜索转换：传 buildQuery（来自 usePageList，如 splitDateRange）
 * - 提交转换：传 buildPayload
 * - 编辑/查看回填：传 mapToForm；查看用 openView + CommonModal :readonly="isView"
 * - 勾选：checkedIds；批量删：removeBatchAndRefresh；拉取后自动清空勾选
 * 复杂页（左树 / 权限树 / 二次弹窗）可只用其中一半
 */
export function useCrud<T extends Record<string, any> = Record<string, any>>(
  options: UseCrudPageOptions<T>,
): ReturnType<typeof usePageList<T>> & ReturnType<typeof useFormModal> & CrudExtras
export function useCrud<T extends Record<string, any> = Record<string, any>>(
  options: UseCrudTreeOptions<T>,
): ReturnType<typeof useTreeList<T>> & ReturnType<typeof useFormModal> & CrudExtras
export function useCrud<T extends Record<string, any> = Record<string, any>>(
  options: UseCrudOptions<T>,
) {
  const {
    formDefaults,
    buildPayload,
    mapToForm,
    mode = 'page',
    ...listOptions
  } = options
  const message = useMessage()
  const { confirmBatchDelete } = useConfirm()
  const checkedIds = ref<Array<string | number>>([])
  function clearChecked() {
    checkedIds.value = []
  }

  const list = mode === 'tree'
    ? useTreeList<T>({
        ...(listOptions as UseTreeListOptions<T>),
        onFetched: () => {
          clearChecked()
          ;(listOptions as UseTreeListOptions<T>).onFetched?.()
        },
      })
    : usePageList<T>({
        ...(listOptions as UsePageListOptions<T>),
        onFetched: () => {
          clearChecked()
          ;(listOptions as UsePageListOptions<T>).onFetched?.()
        },
      })
  const form = useFormModal(formDefaults, { mapToForm })

  async function submitCreateOrUpdate(
    createApi: CrudApiFn,
    updateApi: CrudApiFn,
    submitOptions?: SubmitCreateOrUpdateOptions,
  ) {
    if (form.isView.value)
      return
    await form.withSubmit(async () => {
      const source = submitOptions?.payload ?? form.formData.value
      const body = buildPayload
        ? buildPayload({ ...source }, { isEdit: form.isEdit.value })
        : source
      if (form.isEdit.value)
        await updateApi(body)
      else
        await createApi(body)
      message.success(form.isEdit.value ? '修改成功' : '新增成功')
    })
    await submitOptions?.beforeFetch?.()
    await list.fetchList()
  }

  async function removeAndRefresh(
    action: () => Promise<unknown>,
    successMessage = '删除成功',
  ) {
    await action()
    message.success(successMessage)
    clearChecked()
    await list.fetchList()
  }

  function removeBatchAndRefresh(
    action: (ids: Array<string | number>) => Promise<unknown>,
    batchOptions: RemoveBatchAndRefreshOptions,
  ) {
    const ids = batchOptions.ids ?? checkedIds.value
    confirmBatchDelete({
      count: ids.length,
      label: batchOptions.label,
      action: () => action(ids),
      onDone: async () => {
        clearChecked()
        await list.fetchList()
      },
    })
  }

  return {
    ...list,
    ...form,
    checkedIds,
    clearChecked,
    submitCreateOrUpdate,
    removeAndRefresh,
    removeBatchAndRefresh,
  }
}

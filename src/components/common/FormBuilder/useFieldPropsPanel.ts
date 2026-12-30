/**
 * FieldPropsPanel 逻辑层：绑定/场景开关/联动/字典/表格列等全部写回 BuilderField。
 * 面板 UI 在 FieldPropsPanel.vue；组件专属 bind 表单项在 ComponentBindExtras。
 */
import type { FieldBind, FieldOption, FormFieldConfig, SearchFieldConfig, TableFieldConfig } from '@/components/common/table/fieldSchema'
import type { NaiveComponentName } from '@/components/common/table/fieldSchema'
import { fetchDictOptions } from '@/hooks/useDict'
import { useConfirm } from '@/hooks/useConfirm'
import type { BuilderField } from './types'
import type { TreeOptionNode } from './TreeOptionsEditor.vue'
import {
  componentOptions,
  DEFAULT_OPTIONS,
  DEFAULT_TREE_OPTIONS,
  inputModeOptions,
  patternTypeOptions,
  tableAlignOptions,
  tableFixedOptions,
  tableFormatOptions,
  tableFilterOptions,
  tableSortableOptions,
  tableTagTypeOptions,
  fileTypeOptions,
  visibilityModeOptions,
} from './constants'
import { validateVisibilityExpr } from './compile'
import {
  formatLooseValue,
  needsOptions,
  needsTreeOptions,
  parseLooseValue,
  resolveFieldKey,
  supportsCommonMultiple,
  supportsMultiple,
  validateFieldKey,
} from './utils'
import { COMPONENT_MANAGED_BIND_KEYS } from './bindManagedKeys'
import { createEmptyRule, serializeCompareLiteral, syncVisibilityRuleFromExpr } from './visibilityBuilder'
import { computed, ref, watch } from 'vue'

export interface UseFieldPropsPanelProps {
  field: BuilderField
  formCols: number
  fields: BuilderField[]
  selectedUid: string
}

export type FieldPropsPanelEmit = {
  (e: 'keyChange', oldKey: string, newKey: string): void
}

export function useFieldPropsPanel(
  rawProps: UseFieldPropsPanelProps,
  rawEmit: FieldPropsPanelEmit,
) {
  const props = rawProps
  const emit = rawEmit

const { message } = useConfirm()

const visibilityRefField = ref<string | null>(null)
const visibilityBuilderMode = ref(true)
const disabledBuilderMode = ref(true)
const requiredBuilderMode = ref(true)
const disabledLinkageEnabled = computed({
  get: () => props.field._disabledExpr != null,
  set: (enabled: boolean) => {
    if (enabled) {
      props.field._disabledExpr = props.field._disabledExpr || ''
      if (!props.field._disabledRule)
        props.field._disabledRule = createEmptyRule()
      return
    }
    props.field._disabledExpr = undefined
    delete props.field._disabledRule
  },
})
const requiredLinkageEnabled = computed({
  get: () => props.field._requiredExpr != null,
  set: (enabled: boolean) => {
    if (enabled) {
      props.field._requiredExpr = props.field._requiredExpr || ''
      if (!props.field._requiredRule)
        props.field._requiredRule = createEmptyRule()
      return
    }
    props.field._requiredExpr = undefined
    delete props.field._requiredRule
  },
})
const treeEditorMode = ref(true)
const dictLoading = ref(false)
const activeTab = ref('field')
const activeScene = ref<'form' | 'search' | 'table'>('form')

const componentLabel = computed(() =>
  componentOptions.find(o => o.value === props.field.component)?.label
  ?? String(props.field.component || 'NInput'),
)

const bind = computed((): FieldBind | undefined => {
  const value = props.field.bind
  return Array.isArray(value) ? value[0] : value
})

const formConfig = computed((): FormFieldConfig | undefined => {
  const form = props.field.form
  if (form === false || form == null || form === true)
    return form === true ? {} : undefined
  return form
})

const searchConfig = computed((): SearchFieldConfig | undefined => {
  const search = props.field.search
  if (search === false || search == null || search === true)
    return search === true ? {} : undefined
  return search
})

const tableConfig = computed((): (TableFieldConfig & { tagTypeValue?: string, exportTextValue?: string }) | undefined =>
  props.field.table !== false ? props.field.table as TableFieldConfig & { tagTypeValue?: string, exportTextValue?: string } : undefined,
)

const formEnabled = computed(() => props.field.form !== false)
const searchEnabled = computed(() => props.field.search !== false)
const tableEnabled = computed(() => props.field.table !== false)

const visibilityMode = computed(() => {
  if (props.field._visibleExpr !== undefined)
    return 'visible'
  if (props.field._hiddenExpr !== undefined)
    return 'hidden'
  return 'none'
})

const visibilityExpr = computed(() =>
  props.field._visibleExpr ?? props.field._hiddenExpr ?? '',
)

const visibilityExprError = computed(() => {
  if (visibilityMode.value === 'none')
    return ''
  return validateVisibilityExpr(visibilityExpr.value)
})

const tableTagTypeValue = computed(() => tableConfig.value?.tagTypeValue || '')

const refFieldOptions = computed(() =>
  props.fields
    .filter(f => f.uid !== props.selectedUid)
    .map(f => ({
      label: `${f.label || resolveFieldKey(f)} (${resolveFieldKey(f)})`,
      value: resolveFieldKey(f),
    })),
)

const defaultValueText = computed(() => {
  const dv = formConfig.value?.defaultValue ?? bind.value?.defaultValue
  return formatLooseValue(dv)
})

const searchDefaultValueText = computed(() => formatLooseValue(searchConfig.value?.defaultValue))

const fieldKeyError = computed(() =>
  validateFieldKey(props.fields, resolveFieldKey(props.field), props.field.uid),
)

const optionRows = computed({
  get: () => (props.field.options || []) as FieldOption[],
  set: (rows: Array<{ label: string, value: unknown, disabled?: boolean }>) => {
    props.field.options = rows.map(r => ({
      label: r.label,
      value: (r.value === undefined ? '' : r.value) as FieldOption['value'],
      ...(r.disabled ? { disabled: true } : {}),
    })) as FieldOption[]
  },
})

const treeOptions = computed({
  get: () => (props.field.options || []) as TreeOptionNode[],
  set: (nodes: TreeOptionNode[]) => {
    props.field.options = nodes
  },
})

watch(
  () => [props.field.uid, String(props.field.component)] as const,
  () => {
    const component = String(props.field.component || '')
    if (
      (needsOptions(component) || needsTreeOptions(component))
      && !props.field.options
    ) {
      props.field.options = []
    }
  },
  { immediate: true },
)

const treeOptionsJson = computed(() => {
  if (!props.field.options)
    return ''
  try {
    return JSON.stringify(props.field.options, null, 2)
  }
  catch {
    return ''
  }
})

function ensureFormConfig(field: BuilderField): FormFieldConfig {
  if (field.form === false || field.form == null || field.form === true)
    field.form = { required: false, span: 1 }
  return field.form as FormFieldConfig
}

function setFormProp(
  key: 'required' | 'span' | 'colStart' | 'defaultValue' | 'notValidate' | 'showFeedback' | 'hiddenClear' | 'info' | 'class' | 'style',
  value: unknown,
) {
  const form = ensureFormConfig(props.field)
  if (value == null || value === '')
    delete (form as Record<string, unknown>)[key]
  else
    (form as Record<string, unknown>)[key] = value
}

function setFormBindItem(key: string, value: unknown) {
  const form = ensureFormConfig(props.field)
  const current = (Array.isArray(form.bindItem) ? form.bindItem[0] : form.bindItem) || {}
  const next = { ...current } as Record<string, unknown>
  if (value == null || value === '')
    delete next[key]
  else
    next[key] = value
  if (Object.keys(next).length)
    form.bindItem = next
  else
    delete form.bindItem
}

const fieldLabelWidth = computed(() => {
  const bindItem = formConfig.value?.bindItem
  const item = Array.isArray(bindItem) ? bindItem[0] : bindItem
  const w = item?.labelWidth
  return typeof w === 'number' ? w : undefined
})

function ensureSearchConfig(field: BuilderField): SearchFieldConfig {
  if (field.search === false || field.search == null || field.search === true)
    field.search = {}
  return field.search as SearchFieldConfig
}

function ensureTableConfig(field: BuilderField): TableFieldConfig {
  if (field.table === false || field.table == null || field.table === true)
    field.table = {}
  return field.table as TableFieldConfig
}

function setSearchEnabled(enabled: boolean) {
  if (enabled) {
    props.field.search = props.field._searchBackup ?? { span: 8 }
    delete props.field._searchBackup
    return
  }
  if (props.field.search !== false && props.field.search != null && props.field.search !== true)
    props.field._searchBackup = props.field.search
  props.field.search = false
}

function setFormEnabled(enabled: boolean) {
  if (enabled) {
    props.field.form = props.field._formBackup ?? { span: 1 }
    delete props.field._formBackup
    return
  }
  if (props.field.form !== false && props.field.form != null && props.field.form !== true)
    props.field._formBackup = props.field.form
  props.field.form = false
}

function setTableEnabled(enabled: boolean) {
  if (enabled) {
    props.field.table = props.field._tableBackup ?? { width: 120 }
    delete props.field._tableBackup
    return
  }
  if (props.field.table !== false && props.field.table != null && props.field.table !== true)
    props.field._tableBackup = props.field.table
  props.field.table = false
}

function setSearchProp(key: 'span' | 'defaultValue' | 'enabled', value: unknown) {
  const search = ensureSearchConfig(props.field)
  if (key === 'enabled') {
    if (value === false)
      search.enabled = false
    else
      delete search.enabled
    return
  }
  if (key === 'span')
    delete (search as Record<string, unknown>).col
  if (value == null || value === '')
    delete (search as Record<string, unknown>)[key]
  else
    (search as Record<string, unknown>)[key] = value
}

function setTableProp(
  key: 'width' | 'minWidth' | 'maxWidth' | 'fixed' | 'sortable' | 'filter' | 'filterMultiple' | 'ellipsis' | 'format' | 'align' | 'allowExport' | 'exportTextValue',
  value: unknown,
) {
  const table = ensureTableConfig(props.field)
  if (value == null || value === '' || value === false)
    delete (table as Record<string, unknown>)[key]
  else
    (table as Record<string, unknown>)[key] = value
}

function sortableSelectValue() {
  const v = tableConfig.value?.sortable
  if (v === true)
    return 'true'
  if (v === 'local' || v === 'remote')
    return v
  return null
}

function setTableSortable(value: string | null) {
  if (!value)
    setTableProp('sortable', undefined)
  else if (value === 'true')
    setTableProp('sortable', true)
  else
    setTableProp('sortable', value)
}

function filterSelectValue() {
  const v = tableConfig.value?.filter
  if (v === true)
    return 'true'
  if (v === 'local' || v === 'remote')
    return v
  return null
}

function setTableFilter(value: string | null) {
  if (!value)
    setTableProp('filter', undefined)
  else if (value === 'true')
    setTableProp('filter', true)
  else
    setTableProp('filter', value)
}

function updateSearchDefaultValue(text: string) {
  const search = ensureSearchConfig(props.field)
  const parsed = parseLooseValue(text)
  if (parsed === undefined)
    delete search.defaultValue
  else
    search.defaultValue = parsed
}

function setVisibilityMode(mode: 'none' | 'visible' | 'hidden') {
  if (mode === 'none') {
    props.field._visibleExpr = undefined
    props.field._hiddenExpr = undefined
    delete props.field._visibilityRule
    return
  }
  const current = props.field._visibleExpr ?? props.field._hiddenExpr ?? ''
  props.field._visibleExpr = mode === 'visible' ? current : undefined
  props.field._hiddenExpr = mode === 'hidden' ? current : undefined
}

function updateVisibilityExpr(expr: string) {
  if (visibilityMode.value === 'visible')
    props.field._visibleExpr = expr
  else if (visibilityMode.value === 'hidden')
    props.field._hiddenExpr = expr
  syncVisibilityRuleFromExpr(props.field, expr)
}

function setVisibilityRefField(fieldKey: string | null) {
  visibilityRefField.value = fieldKey
}

function applyVisibilityTemplate(
  template: 'eq' | 'neq' | 'truthy' | 'empty' | 'gt' | 'lt' | 'includes',
  compareValue?: string,
) {
  const fieldKey = visibilityRefField.value
  if (!fieldKey)
    return
  let expr = ''
  if (template === 'eq')
    expr = `model.${fieldKey} === ${serializeCompareLiteral(compareValue ?? '1')}`
  else if (template === 'neq')
    expr = `model.${fieldKey} !== ${serializeCompareLiteral(compareValue ?? '1')}`
  else if (template === 'truthy')
    expr = `!!model.${fieldKey}`
  else if (template === 'empty')
    expr = `(model.${fieldKey} ?? '') === ''`
  else if (template === 'gt')
    expr = `Number(model.${fieldKey}) > ${compareValue ?? '0'}`
  else if (template === 'lt')
    expr = `Number(model.${fieldKey}) < ${compareValue ?? '0'}`
  else if (template === 'includes')
    expr = `String(model.${fieldKey} ?? '').includes(${serializeCompareLiteral(compareValue ?? '')})`
  updateVisibilityExpr(expr)
}

function onVisibilityBuilderExpr(expr: string) {
  // 可视化规则已是权威数据；勿再从表达式回写，否则单条件时 AND/OR 无法编码会被重置为 and
  if (visibilityMode.value === 'visible')
    props.field._visibleExpr = expr
  else if (visibilityMode.value === 'hidden')
    props.field._hiddenExpr = expr
}

function ensureVisibilityRule() {
  if (visibilityMode.value === 'none')
    return
  syncVisibilityRuleFromExpr(props.field, visibilityExpr.value)
  if (!props.field._visibilityRule)
    props.field._visibilityRule = createEmptyRule()
}

function updateDisabledExpr(expr: string) {
  props.field._disabledExpr = expr
  syncVisibilityRuleFromExpr(props.field, expr, '_disabledRule')
}

function onDisabledBuilderExpr(expr: string) {
  props.field._disabledExpr = expr
}

function updateRequiredExpr(expr: string) {
  props.field._requiredExpr = expr
  syncVisibilityRuleFromExpr(props.field, expr, '_requiredRule')
}

function onRequiredBuilderExpr(expr: string) {
  props.field._requiredExpr = expr
}

function setTableTagType(value: string | null) {
  const table = ensureTableConfig(props.field)
  const tagTypes = ['default', 'error', 'primary', 'info', 'success', 'warning'] as const
  type TagType = typeof tagTypes[number]
  if (!value) {
    delete table.tagType
    delete (table as TableFieldConfig & { tagTypeValue?: string }).tagTypeValue
    return
  }
  const tagType = value as TagType
  ;(table as TableFieldConfig & { tagTypeValue?: string }).tagTypeValue = tagType
  table.tagType = () => tagType
}

function updateDefaultValue(text: string) {
  const form = ensureFormConfig(props.field)
  const parsed = parseLooseValue(text)
  if (parsed === undefined) {
    delete form.defaultValue
    return
  }
  form.defaultValue = parsed
  const raw = props.field.bind
  if (Array.isArray(raw)) {
    for (const item of raw)
      delete item.defaultValue
  }
  else if (raw) {
    delete raw.defaultValue
  }
}

function updateBind(key: string, value: unknown) {
  const next: FieldBind = { ...(bind.value || {}) }
  if (value == null || value === '')
    delete next[key]
  else
    next[key] = value
  if (key === 'patternType' && value !== 'custom')
    delete next.pattern
  if (key === 'type') {
    if (value === 'password') {
      delete next.rows
      delete next.showCount
    }
    else if (value === 'textarea') {
      if (next.rows == null)
        next.rows = 3
    }
    else if (value == null || value === '') {
      delete next.rows
    }
  }
  props.field.bind = next
}

function updatePatternType(value: string | null) {
  const next: FieldBind = { ...(bind.value || {}) }
  if (!value) {
    delete next.patternType
    delete next.pattern
  }
  else if (value === 'custom') {
    delete next.patternType
    if (next.pattern == null)
      next.pattern = ''
  }
  else {
    next.patternType = value
    delete next.pattern
  }
  props.field.bind = next
}

function updateCustomPattern(value: string) {
  const next: FieldBind = { ...(bind.value || {}) }
  delete next.patternType
  ;(next as Record<string, unknown>).pattern = value
  props.field.bind = next
}

const patternTypeValue = computed(() => {
  const current = bind.value
  if (!current)
    return ''
  if (current.patternType)
    return String(current.patternType)
  if (current.pattern != null)
    return 'custom'
  return ''
})

const customPatternText = computed(() => {
  const pattern = bind.value?.pattern
  if (pattern instanceof RegExp)
    return pattern.source
  return pattern == null ? '' : String(pattern)
})

async function loadDictOptions() {
  const dictType = props.field._dictType?.trim()
  if (!dictType) {
    message.warning('请先填写字典类型')
    return
  }
  dictLoading.value = true
  try {
    const options = await fetchDictOptions(dictType)
    props.field.options = options
    message.success(`已从字典「${dictType}」加载 ${options.length} 个选项`)
  }
  catch {
    message.error('字典加载失败')
  }
  finally {
    dictLoading.value = false
  }
}

function setDictType(value: string) {
  const trimmed = value.trim()
  if (trimmed)
    props.field._dictType = trimmed
  else
    delete props.field._dictType
}

/** FormTable 行字段（不含 uid，导出为 children） */
type FormTableChild = {
  key: string
  label: string
  component: string
  form?: { required?: boolean }
  search?: false
  table?: false
}

const formTableChildren = computed({
  get: () => (Array.isArray(props.field.children) ? props.field.children : []) as FormTableChild[],
  set: (next) => {
    props.field.children = next.length
      ? next.map(child => ({
          key: child.key,
          label: child.label,
          component: child.component || 'NInput',
          form: { required: Boolean(child.form?.required) },
          search: false,
          table: false,
        }))
      : undefined
  },
})

function createFormTableChild(): FormTableChild {
  const idx = (formTableChildren.value?.length || 0) + 1
  return {
    key: `col${idx}`,
    label: `列${idx}`,
    component: 'NInput',
    form: { required: false },
    search: false,
    table: false,
  }
}

const formTableChildComponentOptions = computed(() =>
  componentOptions.filter(o => !['FormTable', 'FormDivider', 'FormAlert', 'FormHtml', 'SqlSearch'].includes(o.value)),
)

const committedFieldKey = ref(resolveFieldKey(props.field))

watch(() => props.field.uid, () => {
  committedFieldKey.value = resolveFieldKey(props.field)
})

function updateFieldKey(key: string) {
  props.field.key = key
}

function commitFieldKey() {
  const newKey = resolveFieldKey(props.field).trim()
  const err = validateFieldKey(props.fields, newKey, props.field.uid)
  if (err || !newKey)
    return
  if (committedFieldKey.value !== newKey) {
    emit('keyChange', committedFieldKey.value, newKey)
    committedFieldKey.value = newKey
  }
}

function updateTreeOptions(json: string) {
  if (!json.trim()) {
    props.field.options = []
    return
  }
  try {
    props.field.options = JSON.parse(json)
  }
  catch {
    message.warning('树形选项 JSON 格式不正确')
  }
}

function changeComponent(component: NaiveComponentName) {
  const prevComponent = String(props.field.component)
  const prevNeedsOptions = needsOptions(prevComponent)
  const prevNeedsTree = needsTreeOptions(prevComponent)
  const nextNeedsOptions = needsOptions(component)
  const nextNeedsTree = needsTreeOptions(component)

  props.field.component = component

  // 保留 placeholder/disabled 等公共项；去掉旧组件专属键，以及跨组件语义不同的 type/button/rows
  const prevSpecific = new Set(COMPONENT_MANAGED_BIND_KEYS[prevComponent] || [])
  const nextSpecific = new Set(COMPONENT_MANAGED_BIND_KEYS[component] || [])
  const alwaysReset = new Set(['type', 'button', 'rows'])
  const currentBind = { ...(bind.value || {}) } as Record<string, unknown>
  const kept: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(currentBind)) {
    if (alwaysReset.has(key))
      continue
    if (prevSpecific.has(key) && !nextSpecific.has(key))
      continue
    if (key === 'multiple' && !supportsMultiple(component))
      continue
    kept[key] = value
  }
  props.field.bind = kept as FieldBind

  if (nextNeedsTree) {
    if (prevNeedsOptions || !props.field.options?.length)
      props.field.options = structuredClone(DEFAULT_TREE_OPTIONS)
    return
  }
  if (nextNeedsOptions) {
    if (prevNeedsTree || !props.field.options?.length)
      props.field.options = [...DEFAULT_OPTIONS]
    return
  }
  delete props.field.options
}

watch([() => props.field.uid, visibilityBuilderMode, visibilityMode], () => {
  if (visibilityBuilderMode.value && visibilityMode.value !== 'none')
    ensureVisibilityRule()
}, { immediate: true })

watch(visibilityBuilderMode, (builderMode) => {
  if (builderMode && visibilityMode.value !== 'none')
    syncVisibilityRuleFromExpr(props.field, visibilityExpr.value)
})

watch(() => props.field.uid, () => {
  activeTab.value = 'field'
  visibilityRefField.value = null
  if (formEnabled.value)
    activeScene.value = 'form'
  else if (searchEnabled.value)
    activeScene.value = 'search'
  else if (tableEnabled.value)
    activeScene.value = 'table'
  else
    activeScene.value = 'form'
})


  return {
    componentOptions,
    inputModeOptions,
    patternTypeOptions,
    tableAlignOptions,
    tableFixedOptions,
    tableFormatOptions,
    tableFilterOptions,
    tableSortableOptions,
    tableTagTypeOptions,
    fileTypeOptions,
    visibilityModeOptions,
    visibilityRefField,
    visibilityBuilderMode,
    disabledBuilderMode,
    requiredBuilderMode,
    disabledLinkageEnabled,
    requiredLinkageEnabled,
    treeEditorMode,
    dictLoading,
    activeTab,
    activeScene,
    componentLabel,
    bind,
    formConfig,
    searchConfig,
    tableConfig,
    formEnabled,
    searchEnabled,
    tableEnabled,
    visibilityMode,
    visibilityExpr,
    visibilityExprError,
    tableTagTypeValue,
    refFieldOptions,
    defaultValueText,
    searchDefaultValueText,
    fieldKeyError,
    optionRows,
    treeOptions,
    treeOptionsJson,
    fieldLabelWidth,
    formTableChildren,
    formTableChildComponentOptions,
    patternTypeValue,
    customPatternText,
    setFormProp,
    setFormBindItem,
    setSearchEnabled,
    setFormEnabled,
    setTableEnabled,
    setSearchProp,
    setTableProp,
    sortableSelectValue,
    setTableSortable,
    filterSelectValue,
    setTableFilter,
    updateSearchDefaultValue,
    setVisibilityMode,
    updateVisibilityExpr,
    setVisibilityRefField,
    applyVisibilityTemplate,
    onVisibilityBuilderExpr,
    ensureVisibilityRule,
    updateDisabledExpr,
    onDisabledBuilderExpr,
    updateRequiredExpr,
    onRequiredBuilderExpr,
    setTableTagType,
    updateDefaultValue,
    updateBind,
    updatePatternType,
    updateCustomPattern,
    loadDictOptions,
    setDictType,
    updateFieldKey,
    commitFieldKey,
    updateTreeOptions,
    changeComponent,
    createFormTableChild,
    resolveFieldKey,
    needsOptions,
    needsTreeOptions,
    supportsCommonMultiple,
    supportsMultiple,
    formatLooseValue,
    parseLooseValue,
  }
}

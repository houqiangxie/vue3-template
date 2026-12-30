<!--
 * CommonForm — 配置驱动的表单项渲染器（需放在外层 NForm 内）
 *
 * ┌─ 数据流 ─────────────────────────────────────────────────────────────┐
 * │  fields(UnifiedFieldConfig) ─toFormConfig→ FormConfigItem[]          │
 * │  或直接传 config（兼容旧用法，fields 优先）                           │
 * │  → 按项 resolve* → FormItem + 控件，双向绑定 formModel                │
 * └──────────────────────────────────────────────────────────────────────┘
 *
 * 能力概览（业务页一般只需传 fields / formModel，不必改本文件）：
 * - 栅格布局：cols / span / colStart / columnGap
 * - 显隐联动：hidden / visible（支持函数），可选 hiddenClear
 * - 校验：required / pattern / patternType / minLength / maxLength / rules
 * - 多 key 组合字段、自定义 render / slotName、控件具名 slot
 * - 特殊控件：日期双字段、Checkbox/Radio 组、FormTable 明细表
 * - 纯展示：FormDivider / FormAlert / FormHtml（不参与校验）
 *
 * 扩展点：props.components 注入业务组件；validators / messages 覆盖校验文案。
 * 相关：table/fieldSchema.ts（统一字段模型）、SearchPanel、CommonTable。
 -->
<script setup lang="tsx">
import type { Component, VNode } from 'vue'
import type { FormItemRule } from 'naive-ui'
import { formFieldComponents } from '@/components/common/formFieldComponents'
import { resolveFieldComponentName } from '@/components/common/table/fieldAliases'
import {
  ARRAY_VALUE_COMPONENTS,
  DISPLAY_ONLY_COMPONENTS,
  resolveComponentDefaultValue,
  toFormConfig,
  type FieldBind,
  type FieldComponentName,
  type FormConfigItem,
  type HiddenValue,
  type UnifiedFieldConfig,
  type VisibleValue,
} from './table/fieldSchema'
import {
  NCheckbox,
  NCheckboxGroup,
  NConfigProvider,
  NEllipsis,
  NFormItem,
  NGrid,
  NGridItem,
  NRadio,
  NRadioButton,
  NRadioGroup,
  NTooltip,
  useThemeVars,
} from 'naive-ui'

export type {
  FieldBind,
  FormConfigItem,
  HiddenValue,
  FieldComponentName as NaiveComponentName,
  VisibleValue,
}
/** @deprecated 请使用 FormConfigItem */
export type ConfigItem = FormConfigItem

/** ---------- 内置校验正则（可用 props.validators 覆盖/扩展） ---------- */
const VALIDATE_REG = {
  default: /^.+$/,
  phone: /^[1][3,4,5,6,7,8,9][0-9]{9}$/,
  phone_prefix: /\d{3,4}/,
  phone_suffix: /\d{7,8}/,
  phone_number: /^((0\d{2,3}-\d{7,8})|(1[3456789]\d{9}))$/,
} as const

export type ValidatePatternType = keyof typeof VALIDATE_REG

export interface FormMessages {
  required?: (label: string) => string
  pattern?: (label: string) => string
}

const props = withDefaults(defineProps<{
  /**
   * @deprecated 请改用 fields（统一字段模型）
   * 直接传表单 config（与 fields 二选一，fields 优先）
   */
  config?: FormConfigItem[]
  /** 统一字段配置，自动转换为表单 config */
  fields?: UnifiedFieldConfig[]
  /** 栅格总列数（CSS grid），默认 2 */
  cols?: number
  /** 字段 path 前缀；嵌套/明细表场景用于拼完整校验 path */
  basePath?: string
  /** disabled 时隐藏输入框边框（只读展示风） */
  disabledHideBorder?: boolean
  /** 业务侧注入/覆盖组件映射，key 与 component 名一致 */
  components?: Record<string, Component>
  /** 扩展 patternType → RegExp */
  validators?: Record<string, RegExp>
  messages?: FormMessages
  disabled?: boolean
  readonly?: boolean
  labelWidth?: number | string | 'auto'
  /** 标签后缀，如 「：」；拼到展示标签后 */
  labelSuffix?: string
  columnGap?: string
  rowGap?: string
  /** 弹窗等紧凑场景：透底、缩小内边距 */
  compact?: boolean
  /** 区块标题（纯展示，不影响校验） */
  title?: string
  description?: string
  size?: 'small' | 'medium' | 'large'
  /** 字段隐藏时是否清空值（字段级 hiddenClear 优先） */
  hiddenClear?: boolean
  showRequireMark?: boolean
  /** 字段未单独设置 showFeedback 时的默认值（对齐 form-create showMessage） */
  showFeedback?: boolean
}>(), {
  config: () => [],
  cols: 2,
  basePath: '',
  disabledHideBorder: false,
  components: () => ({}),
  validators: () => ({}),
  messages: () => ({}),
  disabled: false,
  readonly: false,
  labelSuffix: '',
  columnGap: '1.25rem',
  rowGap: '0',
  compact: false,
  hiddenClear: false,
  showFeedback: true,
})
/**
 * 表单数据模型（v-model:formModel）
 * 本组件只渲染 FormItem，不包外层 Form；多个 CommonForm 可共享同一 model，由外层一次 validate。
 */
const formModel = defineModel<Record<string, unknown>>('formModel', { required: true })

/** fields 优先，否则走旧 config */
const resolvedConfig = computed(() => {
  if (props.fields?.length)
    return toFormConfig(props.fields) as FormConfigItem[]
  return props.config
})

const slots = useSlots()

/** ---------- 组件注册与控件分类 ---------- */
const THEME_OVERRIDES = {
  common: { iconColorDisabled: 'rgba(209, 209, 209, 0)' },
  Input: { borderDisabled: 'none' },
}

/** 异步业务/设计器组件；基础表单项见 formFieldComponents */
const CUSTOM_COMPONENTS: Record<string, Component> = {
  file: defineAsyncComponent(() => import('@/components/common/UploadFile.vue')),
  UploadFile: defineAsyncComponent(() => import('@/components/common/UploadFile.vue')),
  ImageCropper: defineAsyncComponent(() => import('@/components/common/ImageCropper.vue')),
  Editor: defineAsyncComponent(() => import('@/components/common/Editor.vue')),
  IconSelect: defineAsyncComponent(() => import('@/components/common/IconSelect.vue')),
  UserSelect: defineAsyncComponent(() => import('@/components/common/UserSelect.vue')),
  DeptSelect: defineAsyncComponent(() => import('@/components/common/DeptSelect.vue')),
  CronInput: defineAsyncComponent(() => import('@/components/Crontab/CronInput.vue')),
  SqlSearch: defineAsyncComponent(() => import('@/components/common/SqlSearch/index.vue')),
  FormDivider: defineAsyncComponent(() => import('@/components/common/FormBuilder/FormDivider.vue')),
  FormAlert: defineAsyncComponent(() => import('@/components/common/FormBuilder/FormAlert.vue')),
  FormHtml: defineAsyncComponent(() => import('@/components/common/FormBuilder/FormHtml.vue')),
  FormTable: defineAsyncComponent(() => import('@/components/common/FormBuilder/FormTable.vue')),
}

/** 默认开启 clearable 的控件（中性名；含历史重复项兼容） */
const COMPONENTS_WITH_CLEARABLE = new Set([
  'Input', 'Select', 'DatePicker', 'TimePicker', 'InputNumber', 'Cascader', 'TreeSelect',
  'AutoComplete', 'Mention', 'ColorPicker',
  'NInput', 'NSelect', 'NDatePicker', 'NTimePicker', 'NInputNumber', 'NCascader', 'NTreeSelect',
  'NAutoComplete', 'NMention', 'NColorPicker', 'DeptSelect', 'IconSelect',
])

/** 需要把 item.type 透传为控件 type 的组件 */
const COMPONENTS_WITH_TYPE = new Set(['Input', 'NInput'])

/** 日期/时间：走 bindDateModel（额外写入 key+suffix 时间戳字段） */
const DATE_COMPONENTS = new Set(['DatePicker', 'TimePicker', 'NDatePicker', 'NTimePicker'])

const fallbackInput = () => formFieldComponents.NInput ?? formFieldComponents.Input

/**
 * bind 中的「元数据」键：只参与表单逻辑，不透传到控件 props。
 * 其余 bind 字段原样落到控件上（placeholder、clearable 覆盖等）。
 */
const BIND_META_KEYS = new Set([
  'required', 'hidden', 'visible', 'hiddenClear', 'notValidate', 'defaultValue', 'message', 'label', 'title',
  'pattern', 'patternType', 'fileType', 'extendRule', 'extendRules', 'rules',
  'slotName', 'render', 'col', 'button', 'dateValueSuffix',
])

const warnedComponents = new Set<string>()
const warnedPaths = new Set<string>()
/** 记录各 path 上一轮是否隐藏，用于检测「刚变为隐藏」时触发 hiddenClear */
const hiddenStateMap = new Map<string, boolean>()

/** 合并顺序：基础表单项 → 自定义异步组件 → 业务 props.components（后者覆盖） */
const componentMap = computed(() => ({
  ...formFieldComponents,
  ...CUSTOM_COMPONENTS,
  ...props.components,
}))

const validateRegMap = computed(() => ({
  ...VALIDATE_REG,
  ...props.validators,
}))

const themeOverrides = computed(() => (props.disabledHideBorder ? THEME_OVERRIDES : {}))
const themeVars = useThemeVars()

const formShellStyle = computed(() => ({
  // compact（弹窗内）透底，避免叠一层卡片色；独立表单用 cardColor
  backgroundColor: props.compact ? 'transparent' : themeVars.value.cardColor,
  color: themeVars.value.textColor1,
}))

const gridStyle = computed(() => ({
  display: 'grid',
  gridTemplateColumns: `repeat(${props.cols}, minmax(0, 1fr))`,
  columnGap: props.columnGap,
  rowGap: props.rowGap,
}))

/** 透传给每个 FormItem 的默认 bindItem（labelWidth / 必填星号等） */
const defaultBindItem = computed(() => ({
  ...(props.labelWidth !== undefined ? { labelWidth: props.labelWidth } : {}),
  ...(props.showRequireMark !== undefined ? { showRequireMark: props.showRequireMark } : {}),
}))

/**
 * 多 key 字段时，component / bind / options 等可为数组，按 index 取对应项。
 * 普通字段传标量即可。
 */
function resolveArrayValue<T>(value: T | T[] | undefined, index?: number, fallback?: T): T | undefined {
  if (index !== undefined && Array.isArray(value))
    return value[index] ?? fallback
  if (!Array.isArray(value))
    return value ?? fallback
  return value[0] ?? fallback
}

function requiredMessage(label: string) {
  return props.messages.required?.(label) ?? `${label}不能为空`
}

function patternMessage(label: string) {
  return props.messages.pattern?.(label) ?? `${label}格式不正确`
}

/** ---------- 字段配置解析（支持多 key 数组字段） ---------- */
function resolveBind(item: FormConfigItem, index?: number): FieldBind {
  return resolveArrayValue(item.bind, index, {})!
}

function resolveBindItem(item: FormConfigItem, index?: number): Record<string, unknown> {
  return { ...defaultBindItem.value, ...resolveArrayValue(item.bindItem, index, {})! }
}

function resolveSlot(item: FormConfigItem, index?: number) {
  return resolveArrayValue(item.slot, index)
}

function resolveComponentName(item: FormConfigItem, index?: number): string {
  const raw = resolveArrayValue(item.component, index, 'NInput')!
  return resolveFieldComponentName(raw) || raw
}

function resolveFieldKey(item: FormConfigItem, index?: number): string {
  if (typeof item.key === 'string')
    return item.key
  return resolveArrayValue(item.key, index, item.key[0])!
}

function resolveOptions(item: FormConfigItem, index?: number) {
  const options = item.options
  // 多字段场景才是「选项数组的数组」；普通字段的 options 本身就是选项列表，不能取 [0]
  if (
    index !== undefined
    && Array.isArray(options)
    && options.length > 0
    && Array.isArray(options[0])
  ) {
    return options[index]
  }
  return options
}

function resolveType(item: FormConfigItem, index?: number): string {
  return resolveArrayValue(item.type, index, 'input')!
}

function resolveEvents(item: FormConfigItem, index?: number): Record<string, (...args: unknown[]) => void> {
  return resolveArrayValue(item.on, index, {})!
}

/** Form 校验 path = basePath + key */
function resolveFieldPath(item: FormConfigItem, index?: number): string {
  return props.basePath + resolveFieldKey(item, index)
}

/** Vue 列表 key：优先 id，多 key 组用 __group__ 前缀 */
function resolveItemKey(item: FormConfigItem, index?: number): string {
  if (item.id)
    return item.id
  if (Array.isArray(item.key) && item.key.length > 1)
    return `${props.basePath}__group__${item.key.join('_')}`
  return resolveFieldPath(item, index)
}

function isEmptyValue(val: unknown): boolean {
  if (val === null || val === undefined || val === '')
    return true
  if (Array.isArray(val) && val.length === 0)
    return true
  return false
}

/** ---------- 显隐联动 + hiddenClear ---------- */
/** 优先级：visible 有值则以其为准（false=隐藏）；否则看 hidden */
function resolveHidden(hidden: HiddenValue | undefined): boolean {
  if (hidden === undefined)
    return false
  if (typeof hidden === 'function')
    return hidden(formModel.value)
  return hidden
}

function resolveVisible(visible: VisibleValue | undefined): boolean | undefined {
  if (visible === undefined)
    return undefined
  if (typeof visible === 'function')
    return visible(formModel.value)
  return visible
}

function isHidden(item: FormConfigItem, bind: FieldBind, index?: number): boolean {
  const currentBind = index !== undefined && Array.isArray(item.bind) ? resolveBind(item, index) : bind
  const visible = resolveVisible(currentBind.visible ?? item.visible)
  if (visible !== undefined)
    return !visible
  return resolveHidden(currentBind.hidden ?? item.hidden)
}

function shouldClearOnHidden(item: FormConfigItem, index?: number): boolean {
  const bind = resolveBind(item, index)
  return !!(bind.hiddenClear ?? item.hiddenClear ?? props.hiddenClear)
}

function clearFieldValue(fieldKey: string, item: FormConfigItem, index?: number) {
  const model = formModel.value
  const componentName = resolveComponentName(item, index)
  const bind = resolveBind(item, index)
  const dateSuffix = bind.dateValueSuffix ?? 'value'

  const name = resolveFieldComponentName(componentName) || componentName
  if (name === 'DatePicker' || componentName === 'NDatePicker') {
    delete model[fieldKey]
    delete model[`${fieldKey}${dateSuffix}`]
    return
  }
  if (ARRAY_VALUE_COMPONENTS.has(name) || ARRAY_VALUE_COMPONENTS.has(componentName)) {
    model[fieldKey] = []
    return
  }
  model[fieldKey] = undefined
}

function trackHiddenClear(items: FormConfigItem[]) {
  for (const item of items) {
    if (Array.isArray(item.key)) {
      item.key.forEach((subKey, subIndex) => {
        trackFieldHiddenClear(item, subKey, subIndex)
      })
    }
    else {
      trackFieldHiddenClear(item, item.key)
    }
  }
}

function trackFieldHiddenClear(item: FormConfigItem, fieldKey: string, index?: number) {
  const bind = resolveBind(item, index)
  const path = props.basePath + fieldKey
  const hidden = isHidden(item, bind, index)
  const wasHidden = hiddenStateMap.get(path) ?? false
  hiddenStateMap.set(path, hidden)
  // 仅在「显示 → 隐藏」边沿清空，避免重复赋值
  if (hidden && !wasHidden && shouldClearOnHidden(item, index))
    clearFieldValue(fieldKey, item, index)
}

watch(
  () => ({ model: formModel.value, config: resolvedConfig.value, basePath: props.basePath }),
  ({ config }) => trackHiddenClear(config),
  { deep: true, immediate: true },
)

/** ---------- 组件解析 / 控件 props / 校验规则 ---------- */
function resolveComponent(componentName: string): Component {
  const map = componentMap.value
  const component = map[componentName]
    ?? map[resolveFieldComponentName(componentName)]
  if (component)
    return component

  if (import.meta.env.DEV && !warnedComponents.has(componentName)) {
    warnedComponents.add(componentName)
    console.warn(`[CommonForm] 未知组件 "${componentName}"，已回退为 NInput`)
  }
  return fallbackInput()
}

function warnDuplicatePath(path: string) {
  if (!import.meta.env.DEV || !path)
    return
  if (warnedPaths.has(path)) {
    console.warn(`[CommonForm] 重复的校验 path "${path}"，可能导致校验冲突`)
    return
  }
  warnedPaths.add(path)
}

/** 剥离元数据后，剩余键作为控件 props */
function pickControlBind(bind: FieldBind): Record<string, unknown> {
  const controlBind: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(bind)) {
    if (!BIND_META_KEYS.has(key))
      controlBind[key] = value
  }
  return controlBind
}

/** required / disabled 等支持布尔或依赖 model 的函数 */
function resolveDynamicFlag(
  value: boolean | ((model: Record<string, unknown>) => boolean) | undefined,
  fallback = false,
): boolean {
  if (typeof value === 'function') {
    try {
      return !!value(formModel.value)
    }
    catch {
      return fallback
    }
  }
  if (typeof value === 'boolean')
    return value
  return fallback
}

function resolveControlState(bind: FieldBind) {
  const disabled = resolveDynamicFlag(
    bind.disabled as boolean | ((model: Record<string, unknown>) => boolean) | undefined,
    false,
  ) || props.disabled
  return {
    disabled,
    readonly: bind.readonly ?? props.readonly,
  }
}

/** 推断 Element Plus / Naive rule.type，避免数组字段按 string 校验失败 */
function inferFieldType(item: FormConfigItem, value: unknown, componentName: string): FormItemRule['type'] {
  const bind = resolveBind(item)
  const name = resolveFieldComponentName(componentName) || componentName
  if (bind.multiple)
    return 'array'
  switch (name) {
    case 'DynamicInput':
    case 'DynamicTags':
    case 'CheckboxGroup':
    case 'Transfer':
    case 'UploadFile':
    case 'file':
    case 'FormTable':
      return 'array'
    case 'UserSelect':
      return bind.multiple === false ? 'string' : 'array'
    case 'DeptSelect':
      return bind.multiple ? 'array' : 'number'
    case 'Rate':
    case 'InputNumber':
    case 'Slider':
      return 'number'
    default:
      return typeof value === 'number' ? 'number' : 'string'
  }
}

/**
 * 生成 FormItem.rule：
 * 隐藏 / notValidate → 恒 true；否则 required + 可选 pattern / 长度 / extendRules。
 * bind.rules 存在时完全自定义，跳过内置拼装。
 */
function setRule(item: FormConfigItem, index?: number): FormItemRule | FormItemRule[] {
  const bind = resolveBind(item, index)

  if (isHidden(item, bind, index))
    return [{ validator: () => true }]
  if (bind.rules)
    return bind.rules
  if (bind.notValidate || item.notValidate)
    return [{ validator: () => true }]

  const label = bind.label ?? bind.title ?? item.label ?? item.title ?? '字段'
  const fieldKey = resolveFieldKey(item, index)
  const componentName = resolveComponentName(item, index)
  const value = formModel.value[fieldKey]

  const requiredRaw = bind.required ?? (
    Array.isArray(item.required) && index !== undefined
      ? item.required[index]
      : item.required
  )
  const required = resolveDynamicFlag(
    requiredRaw as boolean | ((model: Record<string, unknown>) => boolean) | undefined,
    false,
  )

  const rule: FormItemRule = {
    required,
    trigger: required ? ['input', 'blur'] : [],
    type: bind.fileType ?? inferFieldType(item, value, componentName),
    message: bind.message ?? requiredMessage(label),
  }

  const rules: FormItemRule[] = [rule]

  if (bind.patternType || bind.pattern) {
    const patternKey = bind.patternType ?? 'default'
    const pattern = bind.pattern ?? validateRegMap.value[patternKey as keyof typeof validateRegMap.value]
    if (!pattern && import.meta.env.DEV)
      console.warn(`[CommonForm] 未找到校验规则 "${patternKey}"`)
    const isDefaultPattern = !bind.pattern && patternKey === 'default'
    rule.message = bind.message ?? (isDefaultPattern ? requiredMessage(label) : patternMessage(label))
    rule.validator = (_rule, val) => {
      if (isHidden(item, bind, index))
        return true
      if (!required && isEmptyValue(val))
        return true
      const text = val != null ? String(val) : ''
      if (!pattern?.test(text))
        return new Error(rule.message as string)
      return true
    }
  }

  const minLength = typeof bind.minLength === 'number' ? bind.minLength : undefined
  const maxLength = typeof bind.maxLength === 'number' ? bind.maxLength : undefined
  if (minLength != null || maxLength != null) {
    rules.push({
      trigger: ['input', 'blur', 'change'],
      validator: (_rule, val) => {
        if (isHidden(item, bind, index))
          return true
        if (!required && isEmptyValue(val))
          return true
        // 多选（NCheckboxGroup / NSelect multiple 等）按数组长度，其余按字符串长度
        const isArr = Array.isArray(val)
        const len = isArr ? val.length : (val != null ? String(val).length : 0)
        const unit = isArr ? '项' : '个字符'
        if (minLength != null && len < minLength)
          return new Error(bind.message ?? `${label}至少 ${minLength} ${unit}`)
        if (maxLength != null && len > maxLength)
          return new Error(bind.message ?? `${label}最多 ${maxLength} ${unit}`)
        return true
      },
    })
  }

  if (bind.extendRule)
    return [{ ...rule, ...bind.extendRule }, ...rules.slice(1)]
  if (bind.extendRules)
    return [...rules, ...bind.extendRules]
  return rules
}

/** 仅在 model[key] === undefined 时写入默认值，不覆盖已有数据 */
function initDefaultValues(items: FormConfigItem[]) {
  const model = formModel.value
  for (const item of items) {
    if (Array.isArray(item.key)) {
      item.key.forEach((key, index) => {
        const bind = resolveBind(item, index)
        const componentName = resolveComponentName(item, index)
        const defaultValue = bind.defaultValue ?? item.defaultValue ?? resolveComponentDefaultValue(componentName)
        if (defaultValue !== undefined && model[key] === undefined)
          model[key] = defaultValue
      })
    }
    else {
      const bind = resolveBind(item)
      const componentName = resolveComponentName(item)
      const defaultValue = bind.defaultValue ?? item.defaultValue ?? resolveComponentDefaultValue(componentName)
      if (defaultValue !== undefined && model[item.key] === undefined)
        model[item.key] = defaultValue
    }
  }
}

watch(() => resolvedConfig.value, config => initDefaultValues(config), { immediate: true, deep: true })

function hasCustomRender(item: FormConfigItem, bind: FieldBind) {
  return !!(bind.render ?? item.render ?? bind.slotName)
}

/** CSS grid：span 跨列；colStart 指定起始列（1-based） */
function fieldGridStyle(item: FormConfigItem) {
  const span = item.span ? Math.min(item.span, props.cols) : 1
  const colStart = item.colStart
  if (colStart != null && colStart >= 1) {
    const start = Math.min(colStart, props.cols)
    const effectiveSpan = Math.min(span, props.cols - start + 1)
    return { gridColumn: `${start} / span ${effectiveSpan}` }
  }
  if (!item.span || item.span <= 1)
    return undefined
  return { gridColumn: `span ${span}` }
}

function resolveDisplayLabel(item: FormConfigItem, bind: FieldBind) {
  const text = item.label ?? item.title ?? bind.label ?? bind.title
  if (!text)
    return undefined
  const suffix = props.labelSuffix || ''
  return suffix ? `${text}${suffix}` : text
}

function renderLabel(item: FormConfigItem, bind: FieldBind) {
  const text = resolveDisplayLabel(item, bind)
  if (!text)
    return undefined
  const { disabled } = resolveControlState(bind)
  const info = item.info
  return () => (
    <span class={['common-form-label', props.disabledHideBorder && disabled ? 'text-[#757575]' : '']}>
      <NEllipsis class="common-form-label__text pr-1">
        {text}
      </NEllipsis>
      {info
        ? (
            <NTooltip>
              {{
                trigger: () => (
                  <span class="common-form-label__info" title={info}>?</span>
                ),
                default: () => info,
              }}
            </NTooltip>
          )
        : null}
    </span>
  )
}

/** ---------- 控件渲染 ---------- */

/** 控件具名插槽（如 Select 的 option 插槽），fn(item, model, curValue) */
function renderControlSlots(
  slotDef: FormConfigItem['slot'],
  item: FormConfigItem,
  fieldKey: string,
) {
  if (!slotDef || typeof slotDef !== 'object' || Array.isArray(slotDef))
    return undefined

  const curData = formModel.value[fieldKey]
  const slotRenderers: Record<string, () => VNode | string> = {}
  for (const [name, fn] of Object.entries(slotDef)) {
    if (typeof fn === 'function')
      slotRenderers[name] = () => fn(item, formModel.value, curData)
  }
  return Object.keys(slotRenderers).length ? slotRenderers : undefined
}

/** Checkbox / Radio / RadioButton：选项栅格排布在 Group 内 */
function renderGroupControl(
  item: FormConfigItem,
  bind: FieldBind,
  groupType: 'Checkbox' | 'Radio' | 'RadioButton',
  fieldKey: string,
  index?: number,
) {
  const GroupComponent = groupType === 'Checkbox' ? NCheckboxGroup : NRadioGroup
  const ItemComponent = groupType === 'RadioButton' ? NRadioButton : groupType === 'Checkbox' ? NCheckbox : NRadio
  const options = (resolveOptions(item, index) as Array<{ label: string; value: string | number | boolean; disabled?: boolean }> | undefined)
    ?? bind.options
    ?? []
  const controlBind = pickControlBind(bind)
  const model = formModel.value

  return (
    <GroupComponent
      class="w-full"
      {...controlBind}
      {...resolveControlState(bind)}
      v-model:value={model[fieldKey]}
    >
      <NGrid cols={item.cols ?? 2} xGap={1}>
        {options.map(option => (
          <NGridItem key={String(option.value)} span={bind.col ?? 1}>
            <ItemComponent value={option.value} disabled={option.disabled}>
              {option.label}
            </ItemComponent>
          </NGridItem>
        ))}
      </NGrid>
    </GroupComponent>
  )
}

function resolveGroupType(componentName: string, bind: FieldBind): 'Checkbox' | 'Radio' | 'RadioButton' | null {
  const name = resolveFieldComponentName(componentName) || componentName
  if (name === 'Checkbox' || name === 'CheckboxGroup')
    return 'Checkbox'
  if (name === 'RadioButton' || bind.button)
    return 'RadioButton'
  if (name === 'Radio' || name === 'RadioGroup')
    return 'Radio'
  return null
}

/**
 * 渲染单个控件（不含 FormItem 外壳）
 * 分支：组控件 → 日期双绑定 → FormTable 明细 → 普通 bindModel
 */
function renderFieldControl(item: FormConfigItem, index?: number) {
  const bind = resolveBind(item, index)
  const fieldKey = resolveFieldKey(item, index)
  const componentName = resolveComponentName(item, index)
  const slotDef = resolveSlot(item, index)
  const events = resolveEvents(item, index)
  const options = resolveOptions(item, index)
  const type = resolveType(item, index)
  const model = formModel.value
  const controlState = resolveControlState(bind)

  const groupType = resolveGroupType(componentName, bind)
  if (groupType)
    return renderGroupControl(item, bind, groupType, fieldKey, index)

  const Component = resolveComponent(componentName)
  const controlSlots = renderControlSlots(slotDef, item, fieldKey)
  const dateSuffix = bind.dateValueSuffix ?? 'value'

  const commonProps = {
    class: 'w-full',
    ...(COMPONENTS_WITH_TYPE.has(componentName) ? { type } : {}),
    options,
    ...(props.size ? { size: props.size } : {}),
    ...(COMPONENTS_WITH_CLEARABLE.has(componentName) ? { clearable: true } : {}),
    ...pickControlBind(bind),
    ...controlState,
    ...events,
    // 表单内强制下拉模式，避免误用左侧 panel
    ...(componentName === 'DeptSelect' ? { mode: 'select' } : {}),
  }

  if (DATE_COMPONENTS.has(componentName)) {
    return (
      <Component
        {...commonProps}
        v-model:value={model[`${fieldKey}${dateSuffix}`]}
        v-model:formatted-value={model[fieldKey]}
      >
        {controlSlots}
      </Component>
    )
  }
  // 明细表：值为对象数组，行内再套 CommonForm（pathKey 继承 basePath）
  if (componentName === 'FormTable') {
    if (!Array.isArray(model[fieldKey]))
      model[fieldKey] = []
    const rowFields = (item.children?.length
      ? item.children
      : (bind.fields as UnifiedFieldConfig[] | undefined)) || []
    return (
      <Component
        {...commonProps}
        pathKey={props.basePath + fieldKey}
        fields={rowFields}
        cols={Number(bind.cols ?? item.cols ?? props.cols) || 2}
        labelWidth={props.labelWidth}
        v-model:value={model[fieldKey]}
      />
    )
  }

  return (
    <Component {...commonProps} v-model:value={model[fieldKey]}>
      {controlSlots}
    </Component>
  )
}

/** bind.render 或父级具名插槽 slotName；异常时开发态打日志并显示占位 */
function safeRenderCustomContent(item: FormConfigItem, bind: FieldBind) {
  const fieldKey = resolveFieldKey(item)
  const renderFn = bind.render ?? item.render
  try {
    if (renderFn)
      return renderFn(item, formModel.value, formModel.value[fieldKey])

    const slotName = bind.slotName
    if (slotName && slots[slotName])
      return slots[slotName]({ row: item })
  }
  catch (error) {
    if (import.meta.env.DEV)
      console.error('[CommonForm] render 渲染失败:', error)
    return <span class="text-red-500">渲染失败</span>
  }
  return null
}

/** 统一组装 FormItem（path / rule / 栅格 / feedback） */
function renderStandardFormItem(
  item: FormConfigItem,
  options: {
    itemKey: string
    fieldPath?: string
    nested?: boolean
    label?: string
    showFeedback?: boolean
    bindItem?: Record<string, unknown>
    labelSlot?: ReturnType<typeof renderLabel>
    children: VNode | string | null
  },
) {
  const labelSlotProp = options.labelSlot ? { label: options.labelSlot } : undefined
  const showFeedback = options.showFeedback ?? item.showFeedback ?? props.showFeedback ?? true
  const gridStyle = fieldGridStyle(item)
  const mergedStyle = item.style
    ? (typeof item.style === 'string' ? [gridStyle, item.style] : { ...gridStyle, ...item.style })
    : gridStyle
  // 关闭 feedback 时无底部占位，展示组件（Alert/Html/分割线等）会与下一项贴死
  return (
    <NFormItem
      key={options.itemKey}
      class={['col-span-1', item.class, !showFeedback ? 'common-form-item--no-feedback' : '']}
      style={mergedStyle}
      label={options.label}
      path={options.fieldPath}
      rule={options.fieldPath ? setRule(item) : undefined}
      showFeedback={showFeedback}
      v-slots={labelSlotProp}
      {...options.bindItem}
    >
      {options.children}
    </NFormItem>
  )
}

function isDisplayOnlyField(item: FormConfigItem, index?: number) {
  return DISPLAY_ONLY_COMPONENTS.has(resolveComponentName(item, index))
}

/**
 * 渲染完整表单项。分支顺序：
 * 1. hidden → null
 * 2. 多 key 组合（非 nested）→ 外层一组 label，内层拆成子 FormItem
 * 3. 自定义 render/slot → 自定义内容
 * 4. 标准控件
 */
function renderFormField(item: FormConfigItem, nested = false) {
  const bind = resolveBind(item)
  const bindItem = resolveBindItem(item)
  const displayOnly = isDisplayOnlyField(item)

  if (isHidden(item, bind))
    return null

  const isMultiKey = Array.isArray(item.key) && item.key.length > 1
  const customRender = hasCustomRender(item, bind)
  const fieldPath = displayOnly ? undefined : resolveFieldPath(item)
  const itemKey = resolveItemKey(item)
  const labelSlot = displayOnly ? undefined : renderLabel(item, bind)
  const mergedBindItem = displayOnly
    ? { showLabel: false, showFeedback: false, ...bindItem }
    : bindItem

  if (isMultiKey && !nested && !customRender) {
    return renderStandardFormItem(item, {
      itemKey,
      label: resolveDisplayLabel(item, bind),
      showFeedback: false,
      bindItem: mergedBindItem,
      labelSlot,
      children: (
        <NGrid cols={item.cols ?? props.cols} xGap={12}>
          {item.key.map((subKey, subIndex) => {
            if (isHidden(item, bind, subIndex))
              return null
            return (
              <NGridItem key={subKey} span={resolveBind(item, subIndex).col ?? 1}>
                {renderFormField(
                  {
                    ...item,
                    required: undefined,
                    id: item.id ? `${item.id}_${subKey}` : undefined,
                    key: subKey,
                    label: resolveBindItem(item, subIndex).label as string | undefined ?? item.label,
                    component: resolveComponentName(item, subIndex),
                    bind: resolveBind(item, subIndex),
                    bindItem: resolveBindItem(item, subIndex),
                    slot: resolveSlot(item, subIndex),
                  },
                  true,
                )}
              </NGridItem>
            )
          })}
        </NGrid>
      ),
    })
  }

  if (customRender && !nested) {
    return renderStandardFormItem(item, {
      itemKey,
      fieldPath,
      label: displayOnly ? undefined : resolveDisplayLabel(item, bind),
      showFeedback: displayOnly ? false : undefined,
      bindItem: mergedBindItem,
      labelSlot,
      children: safeRenderCustomContent(item, bind),
    })
  }

  if (fieldPath)
    warnDuplicatePath(fieldPath)

  return renderStandardFormItem(item, {
    itemKey: nested ? resolveItemKey(item, 0) : itemKey,
    fieldPath,
    label: nested || displayOnly ? undefined : resolveDisplayLabel(item, bind),
    showFeedback: displayOnly ? false : undefined,
    bindItem: mergedBindItem,
    labelSlot,
    children: renderFieldControl(item),
  })
}

/** ---------- 根渲染 & 对外 API ---------- */
function RenderRoot() {
  // 每次渲染清空重复 path 检测集合，避免热更新后误报
  if (import.meta.env.DEV)
    warnedPaths.clear()

  return (
    <div
      class={[
        'w-full common-form',
        props.compact ? 'p-2' : 'p-5',
        props.disabledHideBorder ? 'hide-border' : '',
      ]}
      style={formShellStyle.value}
    >
      <NConfigProvider theme-overrides={themeOverrides.value}>
        {(props.title || props.description) && (
          <div class="mb-4">
            {props.title && (
              <div class="text-base font-medium" style={{ color: themeVars.value.textColor1 }}>
                {props.title}
              </div>
            )}
            {props.description && (
              <div class="mt-1 text-sm" style={{ color: themeVars.value.textColor3 }}>
                {props.description}
              </div>
            )}
          </div>
        )}
        <div class="form_box w-full" style={gridStyle.value}>
          {resolvedConfig.value.map(item => renderFormField(item))}
          {slots.default?.()}
        </div>
      </NConfigProvider>
    </div>
  )
}

/** 收集当前可见、可校验字段的 path（供外层 Form 或调试用） */
function collectFieldPaths(items: FormConfigItem[] = resolvedConfig.value, prefix = props.basePath): string[] {
  const paths: string[] = []
  for (const item of items) {
    const bind = resolveBind(item)
    if (isHidden(item, bind) || isDisplayOnlyField(item))
      continue

    if (Array.isArray(item.key) && item.key.length > 1 && !hasCustomRender(item, bind)) {
      item.key.forEach((subKey, subIndex) => {
        if (!isHidden(item, bind, subIndex) && !isDisplayOnlyField(item, subIndex))
          paths.push(`${prefix}${subKey}`)
      })
      continue
    }

    paths.push(`${prefix}${resolveFieldKey(item)}`)
  }
  return paths
}

defineExpose({
  collectFieldPaths,
  initDefaultValues: () => initDefaultValues(resolvedConfig.value),
  syncHiddenClear: () => trackHiddenClear(resolvedConfig.value),
})
</script>

<template>
  <RenderRoot />
</template>

<style lang="scss" scoped>
.common-form.hide-border {
  :deep(.n-form-item-blank) {
    .n-base-selection--disabled {
      .n-base-selection__border {
        border: none;
      }

      .n-base-loading.n-base-suffix {
        display: none !important;
      }
    }

    .n-date-picker--disabled {
      .n-base-selection__border {
        border: none;
      }

      .n-input__suffix {
        display: none !important;
      }
    }

    .n-tag--disabled {
      border: none;

      .n-base-selection__border {
        border: none;
      }

      button {
        display: none !important;
      }
    }

    .n-input--disabled {
      .n-input-word-count {
        display: none;
      }
    }
  }

  :deep(.user-select .label) {
    border: none !important;
  }
}

.common-form-label {
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  min-width: 0;
}

.common-form-label__text {
  min-width: 0;
}

.common-form-label__info {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  margin-left: 2px;
  font-size: 11px;
  line-height: 1;
  color: var(--n-text-color-3);
  cursor: help;
  border: 1px solid var(--n-border-color);
  border-radius: 50%;
}

/* 关闭 feedback 时补齐与普通表单项相近的行间距（Alert / Html / 分割线等） */
:deep(.n-form-item.common-form-item--no-feedback) {
  margin-bottom: var(--n-feedback-height, 22px);
}

:deep(.n-input.n-input--disabled .n-input__input-el, .n-input.n-input--disabled .n-input__textarea-el) {
  cursor: default !important;
}

:deep(.n-input.n-input--disabled) {
  cursor: default !important;
}

:deep(.n-base-selection.n-base-selection--disabled) {
  cursor: default !important;
}

:deep(.n-base-selection.n-base-selection--disabled .n-base-selection-label) {
  cursor: default !important;
}

:deep(.n-input-number) {
  .n-input__suffix {
    display: none;
  }
}
</style>

<!--
 * CommonModal — 配置驱动弹窗（编辑/详情/确认）
 *
 * ┌─ 用法 ───────────────────────────────────────────────────────────────┐
 * │  defineModal({ title, sections }) → :config                          │
 * │  或直接传 title / sections / #default                                │
 * │  v-model 控制显隐；v-model:formModel 与表单区块共享数据               │
 * └──────────────────────────────────────────────────────────────────────┘
 *
 * sections 类型：
 * - form：包一层 NForm + CommonForm（可多段，共用 formModel / 一次 validate）
 * - table：CommonTable；动态数据用 tableData[section.key]
 * - render / slot：自定义内容
 *
 * 确定流程：表单校验 → beforeConfirm → emit('confirm', { formModel })
 * 无 sections 时走默认插槽，可完全自定义 body。
 * 相关：modalSchema.ts、CommonForm、CommonTable。
 -->
<script setup lang="ts">
import type { FormInst } from 'naive-ui'
import { NButton, NForm, NModal, NSpace } from 'naive-ui'
import CommonForm from '../CommonForm.vue'
import CommonTable from '../table/CommonTable.vue'
import type { ModalConfig, ModalSection } from './modalSchema'
import { hexLuminance, resolveCustomBg } from '@/utils/layout'
import { compensateViewportCssSize } from '@/utils/bodyZoom'

/** ---------- 主题头部背景（跟随项目设置） ---------- */
const settingStore = useProjectSettingStore()

const modalHeaderBg = computed(() =>
  resolveCustomBg(
    settingStore.modalSetting.bgFollowTheme,
    settingStore.modalSetting.headerBgColor,
  ),
)

const modalHeaderOnDark = computed(() => {
  const bg = modalHeaderBg.value
  return !!bg && hexLuminance(bg) < 0.45
})
/** type:'render' 用：把函数渲染结果挂成子组件 */

const modalHeaderStyle = computed(() => {
  const bg = modalHeaderBg.value
  if (!bg)
    return undefined
  return {
    backgroundColor: bg,
    color: modalHeaderOnDark.value ? '#fff' : undefined,
  }
})

const modalHeaderClass = computed(() => {
  if (!modalHeaderBg.value)
    return undefined
  const classes = ['common-modal-header--custom']
  if (modalHeaderOnDark.value)
    classes.push('common-modal-header--dark')
  return classes.join(' ')
})

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  /** defineModal 产出；与散装 props 合并，散装优先 */
  config?: ModalConfig
  title?: string
  description?: string
  width?: number | string
  maxHeight?: number | string
  /** 未传时为 null（避免 boolean 未传被收成 false） */
  showFooter?: boolean | null
  confirmText?: string
  cancelText?: string
  loading?: boolean
  /** 优先于 config.sections；空数组则回退 config */
  sections?: ModalSection[]
  /** 表格区块动态数据：key → 行数组 */
  tableData?: Record<string, Record<string, unknown>[]>
  /** 校验通过后、emit confirm 前的钩子；返回 false 中止 */
  beforeConfirm?: () => boolean | Promise<boolean>
  /** 查看模式：表单只读，并隐藏确定按钮 */
  readonly?: boolean
}>(), {
  confirmText: '确定',
  cancelText: '取消',
  loading: false,
  showFooter: null,
  sections: () => [],
  tableData: () => ({}),
  readonly: false,
})

/** 与业务页 v-model:show / NModal 对齐 */
const show = defineModel<boolean>('show', { default: false })
/** 所有 form 区块共享；确定时随 confirm 一并抛出 */
const formModel = defineModel<Record<string, unknown>>('formModel', { default: () => ({}) })

const emit = defineEmits<{
  confirm: [payload: { formModel: Record<string, unknown> }]
  cancel: []
  open: []
  close: []
}>()

const attrs = useAttrs()
const slots = useSlots()
const formRef = ref<FormInst | null>(null)

/** ---------- 配置归一（props 覆盖 config） ---------- */

const title = computed(() => props.title ?? props.config?.title)
const description = computed(() => props.description ?? props.config?.description)
const showFooter = computed(() => {
  if (props.showFooter !== null && props.showFooter !== undefined)
    return props.showFooter
  return props.config?.showFooter ?? true
})
const confirmText = computed(() => props.confirmText ?? props.config?.confirmText ?? '确定')
const cancelText = computed(() => {
  if (props.cancelText)
    return props.cancelText
  if (props.readonly)
    return props.config?.cancelText ?? '关闭'
  return props.config?.cancelText ?? '取消'
})
const showConfirm = computed(() => !props.readonly)
const sections = computed(() => (props.sections.length ? props.sections : (props.config?.sections ?? [])))
/** form 段单独包进一个 Form，便于统一 validate */
const formSections = computed(() => sections.value.filter(s => s.type === 'form'))
const bodySections = computed(() => sections.value.filter(s => s.type !== 'form'))
const hasConfiguredSections = computed(() => sections.value.length > 0)
const hasForm = computed(() => formSections.value.length > 0)

function toCssSize(value: number | string) {
  if (typeof value === 'number')
    return `${value}px`
  // body.zoom 下 vh/vw 需除以 --app-body-zoom，否则弹窗可视高度偏小
  return compensateViewportCssSize(String(value))
}
/** ---------- 确认 / 取消 / 对外 API ---------- */

/** tableData[key] 优先，否则用 section 内静态 data */

const modalStyle = computed(() => ({
  width: toCssSize(props.width ?? props.config?.width ?? 640),
}))
/** Dialog 透传；class/style 在模板单独合并，避免被 rest 冲掉头部主题色 */

const bodyStyle = computed(() => ({
  maxHeight: toCssSize(props.maxHeight ?? props.config?.maxHeight ?? '70vh'),
}))

const modalBind = computed(() => {
  const config = props.config ?? {}
  const { class: _class, style: _style, ...restAttrs } = attrs as Record<string, unknown>
  return {
    preset: 'card' as const,
    autoFocus: false,
    draggable: true,
    maskClosable: true,
    closable: true,
    ...(config.preset !== undefined ? { preset: config.preset } : {}),
    ...(config.draggable !== undefined ? { draggable: config.draggable } : {}),
    ...(config.maskClosable !== undefined ? { maskClosable: config.maskClosable } : {}),
    ...(config.closable !== undefined ? { closable: config.closable } : {}),
    ...restAttrs,
  }
})

const RenderFn = defineComponent({
  props: {
    render: {
      type: Function as PropType<() => unknown>,
      required: true,
    },
  },
  setup(p) {
    return () => p.render()
  },
})

function resolveSectionKey(section: ModalSection, index: number) {
  return section.key ?? `${section.type}-${index}`
}

function resolveTableData(section: Extract<ModalSection, { type: 'table' }>) {
  const key = section.key
  if (key && props.tableData[key])
    return props.tableData[key]
  return section.data ?? []
}

async function validate() {
  if (!hasForm.value)
    return true
  try {
    await formRef.value?.validate()
    return true
  }
  catch {
    return false
  }
}

async function handleConfirm() {
  if (props.readonly)
    return
  if (hasForm.value) {
    const valid = await validate()
    if (!valid)
      return
  }
  if (props.beforeConfirm) {
    const pass = await props.beforeConfirm()
    if (!pass)
      return
  }
  emit('confirm', { formModel: formModel.value })
}

function handleCancel() {
  emit('cancel')
  show.value = false
}

watch(show, (value) => {
  if (value)
    emit('open')
  else
    emit('close')
})

defineExpose({
  validate,
  formRef,
  open: () => { show.value = true },
  close: () => { show.value = false },
})
</script>

<template>
  <NModal
    v-bind="modalBind"
    v-model:show="show"
    class="common-modal"
    :class="attrs.class"
    :title="title"
    :style="[attrs.style, modalStyle]"
    :header-style="modalHeaderStyle"
    :header-class="modalHeaderClass"
  >
    <template v-if="slots.header" #header>
      <slot name="header" />
    </template>

    <div v-if="description" class="common-modal__desc">
      {{ description }}
    </div>

    <div class="common-modal__body" :style="bodyStyle">
      <template v-if="hasConfiguredSections">
        <NForm
          v-if="formSections.length"
          ref="formRef"
          :model="formModel"
          label-placement="left"
        >
          <div
            v-for="(section, index) in formSections"
            :key="resolveSectionKey(section, index)"
            :class="index > 0 ? 'mt-4' : ''"
          >
            <div v-if="section.title || section.description" class="mb-3">
              <div v-if="section.title" class="text-sm font-medium text-[#333]">
                {{ section.title }}
              </div>
              <div v-if="section.description" class="mt-1 text-xs text-[#999]">
                {{ section.description }}
              </div>
            </div>
            <CommonForm
              v-model:form-model="formModel"
              :fields="section.fields"
              :config="section.config"
              compact
              v-bind="{
                ...(section.formProps ?? {}),
                // Select/Switch/TreeSelect 等只认 disabled；配 disabledHideBorder 走只读展示风
                ...(readonly
                  ? { readonly: true, disabled: true, disabledHideBorder: true }
                  : {}),
              }"
            />
          </div>
        </NForm>

        <template v-for="(section, index) in bodySections" :key="resolveSectionKey(section, index)">
          <div v-if="section.type === 'table'" class="mt-4">
            <div v-if="section.title || section.description" class="mb-3">
              <div v-if="section.title" class="text-sm font-medium text-[#333]">
                {{ section.title }}
              </div>
              <div v-if="section.description" class="mt-1 text-xs text-[#999]">
                {{ section.description }}
              </div>
            </div>
            <CommonTable
              :fields="section.fields"
              :columns="section.columns"
              :data="resolveTableData(section)"
              :show-pagination="section.showPagination ?? false"
              v-bind="section.tableProps ?? {}"
            />
          </div>

          <div v-else-if="section.type === 'render'" class="mt-4">
            <div v-if="section.title" class="mb-3 text-sm font-medium text-[#333]">
              {{ section.title }}
            </div>
            <RenderFn :render="section.render" />
          </div>

          <div v-else-if="section.type === 'slot' && slots[section.slotName]" class="mt-4">
            <div v-if="section.title" class="mb-3 text-sm font-medium text-[#333]">
              {{ section.title }}
            </div>
            <slot :name="section.slotName" />
          </div>
        </template>
      </template>

      <slot v-else />
    </div>

    <div v-if="showFooter" class="common-modal__actions">
      <NSpace justify="end">
        <slot name="footer" />
        <NButton @click="handleCancel">
          {{ cancelText }}
        </NButton>
        <NButton
          v-if="showConfirm"
          type="primary"
          :loading="loading"
          @click="handleConfirm"
        >
          {{ confirmText }}
        </NButton>
      </NSpace>
    </div>
  </NModal>
</template>

<style scoped>
.common-modal__desc {
  margin-bottom: 12px;
  font-size: 13px;
  color: #999;
  overflow:hidden;
}

.common-modal__body {
  overflow-x: hidden;
  overflow-y: auto;
}

.common-modal__body :deep(.common-form) {
  padding: 0;
  background: transparent;
}

.common-modal__actions {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #efeff5;
}
</style>

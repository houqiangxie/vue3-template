/**
 * FormBuilder 设计器类型
 *
 * 数据流（views/web/Tool/Build.vue）：
 *   组件面板 PaletteItem → BuilderField（带 uid / _* 设计器态）
 *   → 画布预览 compileFieldForRuntime → UnifiedFieldConfig（运行时）
 *   → 导出 toExportFields / serializeDefineFields → 业务页 defineFields
 *
 * _* 前缀字段仅设计器内存使用；导出时落到 form.visibleExpr 等或顶层。
 * 相关：serialize.ts / compile.ts / bpmForm.ts / exportCrud.ts
 */
import type { FormFieldConfig, NaiveComponentName, SearchFieldConfig, TableFieldConfig, UnifiedFieldConfig } from '@/components/common/table/fieldSchema'
import type { BpmFormSettings } from './bpmForm'

/** ---------- 可视化联动规则（VisibilityBuilder） ---------- */

export type VisibilityOperator = 'eq' | 'neq' | 'truthy' | 'empty' | 'gt' | 'lt' | 'includes'

export interface VisibilityCondition {
  fieldKey: string
  operator: VisibilityOperator
  value?: string
}

export interface VisibilityRule {
  logic: 'and' | 'or'
  conditions: VisibilityCondition[]
}

/**
 * 设计器内字段 = UnifiedFieldConfig + uid + 设计器私有态（_*）
 * 预览走 compile；导出走 toExportFields（剥 uid / _*，写回 Expr）
 */
export interface BuilderField extends UnifiedFieldConfig {
  uid: string
  /** 设计器内存储的 visible 表达式，导出为 visibleExpr */
  _visibleExpr?: string
  /** 设计器内存储的 hidden 表达式，导出为 hiddenExpr */
  _hiddenExpr?: string
  /** 可视化联动条件，同步到 _visibleExpr / _hiddenExpr */
  _visibilityRule?: VisibilityRule
  /** 禁用联动表达式，导出为 disabledExpr */
  _disabledExpr?: string
  _disabledRule?: VisibilityRule
  /** 必填联动表达式，导出为 requiredExpr */
  _requiredExpr?: string
  _requiredRule?: VisibilityRule
  /** 字典类型，导出为 dictType */
  _dictType?: string
  /** 自定义 render 函数体，导出为 renderExpr */
  _renderExpr?: string
  /** onChange 函数体，导出为 onChangeExpr */
  _onChangeExpr?: string
  /** 关闭场景开关时暂存配置，仅设计器内使用（再打开可恢复） */
  _formBackup?: FormFieldConfig
  _searchBackup?: SearchFieldConfig
  _tableBackup?: TableFieldConfig
}

/** 左侧组件面板单项 */
export interface PaletteItem {
  label: string
  component: NaiveComponentName
  defaults?: Partial<BuilderField>
}

export interface PaletteGroup {
  name: string
  items: PaletteItem[]
}

/** 本地草稿结构；v1：fields 为 BuilderField；无 version 为旧版 */
export interface FormBuilderDraft {
  version?: number
  fields: BuilderField[] | UnifiedFieldConfig[]
  formCols: number
  selectedUid: string
  /** 表单级设置；旧草稿可能仅有 formCols */
  formSettings?: Partial<BpmFormSettings>
}

export type FormBuilderSaveStatus = 'idle' | 'pending' | 'saved' | 'error'

/**
 * 设计器 → 运行时编译
 *
 * - compileExpr：字符串表达式 → (model) => boolean（visible/hidden/disabled/required）
 * - compileFieldForRuntime：BuilderField → UnifiedFieldConfig（剥 uid/_*，编译 Expr/render/onChange）
 * - getRuntimeField：按字段签名缓存，画布频繁重渲染时避免重复 new Function
 *
 * 导出给业务页时用 serialize.toExportFields（保留 Expr 字符串），
 * defineFields 再在业务侧 hydrate；本文件服务设计器实时预览。
 */
import type { FormFieldConfig, TableFieldConfig, UnifiedFieldConfig } from '@/components/common/table/fieldSchema'
import type { BuilderField } from './types'
import { fieldRuntimeSignature } from './utils'

/** uid → { 签名, 已编译配置 }；字段属性变更后签名变，自动重编译 */
const runtimeCache = new Map<string, { sig: string, config: UnifiedFieldConfig }>()

/** 将 `model.xxx === 1` 一类表达式编译为函数；语法错误时返回恒 fallback */
export function compileExpr(
  expr: string,
  fallback = false,
): (model: Record<string, unknown>) => boolean {
  const trimmed = expr.trim()
  if (!trimmed)
    return () => true
  try {
    // eslint-disable-next-line no-new-func
    return new Function('model', `return (${trimmed})`) as (model: Record<string, unknown>) => boolean
  }
  catch {
    // 无效表达式默认隐藏（visible）/ 不隐藏（hidden），避免误展示
    return () => fallback
  }
}

/** 单字段编译：_* Expr → form.visible 等函数；FormTable children 递归 */
export function compileFieldForRuntime(field: BuilderField): UnifiedFieldConfig {
  const {
    uid: _uid,
    _visibleExpr,
    _hiddenExpr,
    _visibilityRule: _vr,
    _disabledExpr,
    _disabledRule: _dr,
    _requiredExpr,
    _requiredRule: _rr,
    _dictType: _dt,
    _renderExpr,
    _onChangeExpr,
    _formBackup: _fb,
    _searchBackup: _sb,
    _tableBackup: _tb,
    ...rest
  } = field
  const compiled = JSON.parse(JSON.stringify(rest)) as UnifiedFieldConfig

  if (compiled.bind && typeof compiled.bind === 'object' && !Array.isArray(compiled.bind)) {
    const bind = { ...compiled.bind } as Record<string, unknown>
    if (typeof bind.pattern === 'string' && bind.pattern) {
      try {
        bind.pattern = new RegExp(String(bind.pattern))
      }
      catch {
        delete bind.pattern
      }
    }
    if (_disabledExpr?.trim())
      bind.disabled = compileExpr(_disabledExpr, false)
    compiled.bind = bind
  }
  else if (_disabledExpr?.trim()) {
    compiled.bind = { disabled: compileExpr(_disabledExpr, false) }
  }

  if (compiled.form !== false) {
    const form: FormFieldConfig = { ...(compiled.form || {}) }
    if (_visibleExpr)
      form.visible = compileExpr(_visibleExpr, false)
    if (_hiddenExpr)
      form.hidden = compileExpr(_hiddenExpr, false)
    if (_requiredExpr?.trim())
      form.required = compileExpr(_requiredExpr, false)
    if (_renderExpr?.trim()) {
      try {
        // eslint-disable-next-line no-new-func
        form.render = new Function('item', 'model', 'curData', `return (${_renderExpr})`) as FormFieldConfig['render']
      }
      catch {
        // ignore invalid render
      }
    }
    if (_onChangeExpr?.trim()) {
      try {
        // eslint-disable-next-line no-new-func
        const handler = new Function('value', 'model', 'item', _onChangeExpr) as (...args: unknown[]) => void
        form.on = { ...(form.on || {}), change: handler }
      }
      catch {
        // ignore invalid handler
      }
    }
    compiled.form = form
  }
  if (compiled.table != null && compiled.table !== false) {
    const table = { ...compiled.table } as TableFieldConfig & { tagTypeValue?: string, exportTextValue?: string }
    const tagTypeValue = table.tagTypeValue
    if (tagTypeValue) {
      const type = tagTypeValue as 'default' | 'error' | 'primary' | 'info' | 'success' | 'warning'
      table.tagType = () => type
    }
    if (table.exportTextValue) {
      const template = table.exportTextValue
      table.exportText = (value: unknown) => template.replace(/\{value\}/g, String(value ?? ''))
      delete table.exportTextValue
    }
    delete table.tagTypeValue
    compiled.table = table
  }
  if (_dt)
    compiled.dictType = _dt

  // FormTable 行字段也走编译（可见性 / onChange 等）
  if (Array.isArray(field.children) && field.children.length) {
    compiled.children = field.children.map((child) => {
      const row = child as BuilderField
      return compileFieldForRuntime({
        uid: row.uid || 'row',
        key: row.key,
        label: row.label,
        title: row.title,
        component: row.component,
        options: row.options,
        type: row.type,
        bind: row.bind,
        form: row.form,
        search: false,
        table: false,
        dictType: (row as UnifiedFieldConfig).dictType,
        _dictType: row._dictType,
        _visibleExpr: row._visibleExpr,
        _hiddenExpr: row._hiddenExpr,
        _disabledExpr: row._disabledExpr,
        _requiredExpr: row._requiredExpr,
        _renderExpr: row._renderExpr,
        _onChangeExpr: row._onChangeExpr,
      } as BuilderField)
    })
  }

  return compiled
}

/** 画布预览入口：命中缓存则直接返回 */
export function getRuntimeField(field: BuilderField): UnifiedFieldConfig {
  const sig = fieldRuntimeSignature(field)
  const hit = runtimeCache.get(field.uid)
  if (hit?.sig === sig)
    return hit.config
  const config = compileFieldForRuntime(field)
  runtimeCache.set(field.uid, { sig, config })
  return config
}

/** 删除/重置字段时清理；不传 uid 则清空全部 */
export function invalidateRuntimeCache(uid?: string) {
  if (uid)
    runtimeCache.delete(uid)
  else
    runtimeCache.clear()
}

/** 属性面板校验表达式语法；空串合法，返回错误文案或 '' */
export function validateVisibilityExpr(expr: string): string {
  const trimmed = expr.trim()
  if (!trimmed)
    return ''
  try {
    // eslint-disable-next-line no-new-func
    new Function('model', `return (${trimmed})`)
    return ''
  }
  catch (error) {
    return error instanceof Error ? error.message : '表达式无效'
  }
}

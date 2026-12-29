/**
 * 字段控件中性名 ↔ 遗留 Naive 名（NInput 等）
 * 业务 fields / FormBuilder 旧 JSON 仍可用 N*，运行时统一解析为中性名。
 */

/** 推荐的中性控件名（schema / FormBuilder 新配置） */
export type NeutralFieldComponentName =
  | 'Input' | 'Select' | 'DatePicker' | 'TimePicker' | 'Upload' | 'InputNumber'
  | 'DynamicInput' | 'DynamicTags' | 'Switch' | 'CheckboxGroup' | 'RadioGroup'
  | 'Radio' | 'RadioButton' | 'Checkbox' | 'Transfer' | 'Cascader'
  | 'TreeSelect' | 'Slider' | 'ColorPicker' | 'Rate'
  | 'AutoComplete' | 'Mention' | 'InputOtp'
  | 'Editor' | 'IconSelect' | 'UserSelect' | 'DeptSelect'
  | 'CronInput' | 'SqlSearch' | 'UploadFile' | 'ImageCropper' | 'file'
  | 'FormDivider' | 'FormAlert' | 'FormHtml' | 'FormTable'

/** @deprecated 使用 NeutralFieldComponentName；保留兼容旧类型名 */
export type FieldComponentName = NeutralFieldComponentName | LegacyNaiveComponentName

export type LegacyNaiveComponentName =
  | 'NInput' | 'NSelect' | 'NDatePicker' | 'NTimePicker' | 'NUpload' | 'NInputNumber'
  | 'NDynamicInput' | 'NDynamicTags' | 'NSwitch' | 'NCheckboxGroup' | 'NRadioGroup'
  | 'NRadio' | 'NRadioButton' | 'NCheckbox' | 'NTransfer' | 'NCascader'
  | 'NTreeSelect' | 'NSlider' | 'NColorPicker' | 'NRate'
  | 'NAutoComplete' | 'NMention' | 'NInputOtp'

/** 遗留 N* → 中性名 */
export const LEGACY_COMPONENT_ALIASES: Record<string, string> = {
  NInput: 'Input',
  NSelect: 'Select',
  NDatePicker: 'DatePicker',
  NTimePicker: 'TimePicker',
  NUpload: 'Upload',
  NInputNumber: 'InputNumber',
  NDynamicInput: 'DynamicInput',
  NDynamicTags: 'DynamicTags',
  NSwitch: 'Switch',
  NCheckboxGroup: 'CheckboxGroup',
  NRadioGroup: 'RadioGroup',
  NRadio: 'Radio',
  NRadioButton: 'RadioButton',
  NCheckbox: 'Checkbox',
  NTransfer: 'Transfer',
  NCascader: 'Cascader',
  NTreeSelect: 'TreeSelect',
  NSlider: 'Slider',
  NColorPicker: 'ColorPicker',
  NRate: 'Rate',
  NAutoComplete: 'AutoComplete',
  NMention: 'Mention',
  NInputOtp: 'InputOtp',
}

/** 中性名 → 遗留 N*（导出/展示兼容） */
export const NEUTRAL_TO_LEGACY: Record<string, string> = Object.fromEntries(
  Object.entries(LEGACY_COMPONENT_ALIASES).map(([legacy, neutral]) => [neutral, legacy]),
)

/** 解析为中性控件名（已是中性名则原样返回） */
export function resolveFieldComponentName(
  name?: string | string[] | null,
): string {
  const raw = Array.isArray(name) ? String(name[0] ?? '') : String(name ?? '')
  if (!raw)
    return ''
  return LEGACY_COMPONENT_ALIASES[raw] ?? raw
}

export function isLegacyComponentName(name: string): boolean {
  return name in LEGACY_COMPONENT_ALIASES
}

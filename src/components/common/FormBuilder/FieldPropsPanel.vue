<!--
 * 设计器右侧「字段属性」面板
 * Tab：基础 / 控件 / 校验 / 联动 / 场景(form|search|table) / 高级 JSON
 * 逻辑在 useFieldPropsPanel；写回 props.field（BuilderField 引用）。
 -->
<script setup lang="ts">
import type { FieldOption } from '@/components/common/table/fieldSchema'
import type { BuilderField } from './types'
import ComponentBindExtras from './ComponentBindExtras.vue'
import SceneExtraJsonEditor from './SceneExtraJsonEditor.vue'
import SceneBindEditor from './SceneBindEditor.vue'
import TreeOptionsEditor from './TreeOptionsEditor.vue'
import VisibilityBuilder from './VisibilityBuilder.vue'
import { useFieldPropsPanel } from './useFieldPropsPanel'

const props = defineProps<{
  field: BuilderField
  formCols: number
  fields: BuilderField[]
  selectedUid: string
}>()

const emit = defineEmits<{
  keyChange: [oldKey: string, newKey: string]
}>()

const {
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
  formatLooseValue,
  parseLooseValue,
} = useFieldPropsPanel(props, (e, a, b) => emit(e, a, b))
</script>

<template>
  <div class="field-props-panel">
    <div class="field-props-panel__header">
      <div class="field-props-panel__header-title">
        {{ field.label || resolveFieldKey(field) }}
      </div>
      <div class="field-props-panel__header-meta">
        <code class="field-props-panel__key">{{ resolveFieldKey(field) }}</code>
        <n-tag size="small" :bordered="false" type="primary">
          {{ componentLabel }}
        </n-tag>
      </div>
      <div class="field-props-panel__scene-tags">
        <n-tag v-if="formEnabled" size="tiny" type="info" :bordered="false">表单</n-tag>
        <n-tag v-if="searchEnabled" size="tiny" type="success" :bordered="false">搜索</n-tag>
        <n-tag v-if="tableEnabled" size="tiny" type="warning" :bordered="false">表格</n-tag>
        <n-tag v-if="!formEnabled && !searchEnabled && !tableEnabled" size="tiny" :bordered="false">
          未启用场景
        </n-tag>
      </div>
    </div>

    <n-tabs
      v-model:value="activeTab"
      type="segment"
      size="small"
      animated
      class="field-props-panel__tabs"
    >
      <!-- 字段 -->
      <n-tab-pane name="field" tab="字段">
        <div class="field-props-panel__sections">
          <section class="field-props-section">
            <div class="field-props-section__title">标识</div>
            <n-form label-placement="top" size="small" :show-feedback="false">
              <n-form-item
                label="字段名"
                :feedback="fieldKeyError"
                :validation-status="fieldKeyError ? 'error' : undefined"
                :show-feedback="!!fieldKeyError"
              >
                <n-input
                  :value="resolveFieldKey(field)"
                  placeholder="如 userName"
                  @update:value="updateFieldKey"
                  @blur="commitFieldKey"
                />
              </n-form-item>
              <n-grid :cols="2" :x-gap="8">
                <n-gi>
                  <n-form-item label="标签">
                    <n-input v-model:value="field.label" />
                  </n-form-item>
                </n-gi>
                <n-gi>
                  <n-form-item label="组件">
                    <n-select
                      :value="field.component"
                      :options="componentOptions"
                      @update:value="changeComponent"
                    />
                  </n-form-item>
                </n-gi>
              </n-grid>
              <n-form-item label="提示信息">
                <n-input
                  :value="formConfig?.info || ''"
                  placeholder="标签旁问号提示"
                  clearable
                  @update:value="v => setFormProp('info', v || undefined)"
                />
              </n-form-item>
            </n-form>
          </section>

          <section class="field-props-section">
            <div class="field-props-section__title">控件</div>
            <n-form label-placement="top" size="small" :show-feedback="false">
              <n-form-item label="占位符">
                <n-input
                  :value="String(bind?.placeholder || '')"
                  @update:value="updateBind('placeholder', $event)"
                />
              </n-form-item>
              <n-grid :cols="2" :x-gap="8">
                <n-gi>
                  <n-form-item label="禁用">
                    <n-switch
                      :value="!!bind?.disabled"
                      @update:value="v => updateBind('disabled', v || undefined)"
                    />
                  </n-form-item>
                </n-gi>
                <n-gi>
                  <n-form-item label="只读">
                    <n-switch
                      :value="!!bind?.readonly"
                      @update:value="v => updateBind('readonly', v || undefined)"
                    />
                  </n-form-item>
                </n-gi>
              </n-grid>
              <n-grid v-if="field.component === 'NInput' && bind?.type !== 'password'" :cols="2" :x-gap="8">
                <n-gi>
                  <n-form-item label="输入模式">
                    <n-select
                      :value="bind?.type === 'textarea' ? 'textarea' : 'text'"
                      :options="inputModeOptions"
                      @update:value="v => updateBind('type', v === 'textarea' ? 'textarea' : undefined)"
                    />
                  </n-form-item>
                </n-gi>
                <n-gi v-if="bind?.type === 'textarea'">
                  <n-form-item label="行数">
                    <n-input-number
                      :value="Number(bind?.rows ?? 3)"
                      :min="2"
                      :max="20"
                      style="width: 100%"
                      @update:value="v => updateBind('rows', v || 3)"
                    />
                  </n-form-item>
                </n-gi>
              </n-grid>
              <n-grid :cols="2" :x-gap="8">
                <n-gi v-if="supportsCommonMultiple(String(field.component))">
                  <n-form-item label="多选">
                    <n-switch
                      :value="!!bind?.multiple"
                      @update:value="v => updateBind('multiple', v || undefined)"
                    />
                  </n-form-item>
                </n-gi>
                <n-gi v-if="field.component === 'NRadioGroup'">
                  <n-form-item label="按钮样式">
                    <n-switch
                      :value="!!bind?.button"
                      @update:value="v => updateBind('button', v || undefined)"
                    />
                  </n-form-item>
                </n-gi>
              </n-grid>
            </n-form>
          </section>

          <section class="field-props-section">
            <div class="field-props-section__title">校验</div>
            <n-form label-placement="top" size="small" :show-feedback="false">
              <n-form-item label="校验规则">
                <n-select
                  :value="patternTypeValue"
                  :options="patternTypeOptions"
                  clearable
                  placeholder="无"
                  @update:value="v => updatePatternType(v)"
                />
              </n-form-item>
              <n-form-item
                v-if="patternTypeValue === 'custom'"
                label="正则表达式"
              >
                <n-input
                  :value="customPatternText"
                  placeholder="如 ^[A-Za-z0-9]+$"
                  @update:value="updateCustomPattern"
                />
              </n-form-item>
              <n-grid :cols="2" :x-gap="8">
                <n-gi>
                  <n-form-item label="最小长度">
                    <n-input-number
                      :value="bind?.minLength as number | undefined"
                      :min="0"
                      clearable
                      style="width: 100%"
                      @update:value="v => updateBind('minLength', v ?? undefined)"
                    />
                  </n-form-item>
                </n-gi>
                <n-gi>
                  <n-form-item label="最大长度">
                    <n-input-number
                      :value="bind?.maxLength as number | undefined"
                      :min="1"
                      clearable
                      style="width: 100%"
                      @update:value="v => updateBind('maxLength', v ?? undefined)"
                    />
                  </n-form-item>
                </n-gi>
              </n-grid>
              <n-grid :cols="2" :x-gap="8">
                <n-gi>
                  <n-form-item label="值类型">
                    <n-select
                      :value="String(bind?.fileType || '')"
                      :options="fileTypeOptions"
                      clearable
                      placeholder="自动推断"
                      @update:value="v => updateBind('fileType', v || undefined)"
                    />
                  </n-form-item>
                </n-gi>
                <n-gi>
                  <n-form-item label="错误提示">
                    <n-input
                      :value="String(bind?.message || '')"
                      placeholder="自定义校验提示"
                      @update:value="updateBind('message', $event || undefined)"
                    />
                  </n-form-item>
                </n-gi>
              </n-grid>
            </n-form>
          </section>
        </div>
      </n-tab-pane>

      <!-- 场景 -->
      <n-tab-pane name="scene" tab="场景">
        <div class="field-props-panel__sections">
          <n-radio-group
            v-model:value="activeScene"
            size="small"
            class="field-props-panel__scene-switch"
          >
            <n-radio-button value="form">表单</n-radio-button>
            <n-radio-button value="search">搜索</n-radio-button>
            <n-radio-button value="table">表格</n-radio-button>
          </n-radio-group>

          <section v-show="activeScene === 'form'" class="field-props-section">
            <n-form label-placement="top" size="small" :show-feedback="false">
              <n-form-item label="参与表单">
                <n-switch :value="formEnabled" @update:value="setFormEnabled" />
              </n-form-item>
              <template v-if="formEnabled">
                <n-grid :cols="2" :x-gap="8">
                  <n-gi>
                    <n-form-item label="必填">
                      <n-switch
                        :value="!!formConfig?.required"
                        @update:value="v => setFormProp('required', v)"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi>
                    <n-form-item label="跳过校验">
                      <n-switch
                        :value="!!formConfig?.notValidate"
                        @update:value="v => setFormProp('notValidate', v)"
                      />
                    </n-form-item>
                  </n-gi>
                </n-grid>
                <n-grid :cols="2" :x-gap="8">
                  <n-gi>
                    <n-form-item label="栅格">
                      <n-input-number
                        :value="formConfig?.span ?? 1"
                        :min="1"
                        :max="formCols"
                        style="width: 100%"
                        @update:value="v => setFormProp('span', v || 1)"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi v-if="formCols > 1">
                    <n-form-item label="起始列">
                      <n-input-number
                        :value="formConfig?.colStart ?? 1"
                        :min="1"
                        :max="formCols"
                        style="width: 100%"
                        @update:value="v => setFormProp('colStart', v || 1)"
                      />
                    </n-form-item>
                  </n-gi>
                </n-grid>
                <div v-if="formCols > 1" class="field-props-panel__hint">
                  当前 {{ formConfig?.span ?? 1 }} / {{ formCols }} 列
                </div>
                <n-form-item label="标签宽度">
                  <n-input-number
                    :value="fieldLabelWidth"
                    :min="60"
                    :max="240"
                    :step="10"
                    clearable
                    placeholder="跟随表单"
                    style="width: 100%"
                    @update:value="v => setFormBindItem('labelWidth', v ?? undefined)"
                  />
                </n-form-item>
                <n-form-item label="样式类名">
                  <n-input
                    :value="formConfig?.class || ''"
                    placeholder="如 field-wide"
                    clearable
                    @update:value="v => setFormProp('class', v || undefined)"
                  />
                </n-form-item>
                <n-form-item label="内联样式">
                  <n-input
                    :value="typeof formConfig?.style === 'string' ? formConfig.style : ''"
                    placeholder="如 margin-bottom: 8px"
                    clearable
                    @update:value="v => setFormProp('style', v || undefined)"
                  />
                </n-form-item>
                <n-form-item label="默认值">
                  <n-input
                    :value="defaultValueText"
                    placeholder="字符串或 JSON"
                    @update:value="updateDefaultValue"
                  />
                </n-form-item>
                <n-grid :cols="2" :x-gap="8">
                  <n-gi>
                    <n-form-item label="显示反馈">
                      <n-switch
                        :value="formConfig?.showFeedback !== false"
                        @update:value="v => setFormProp('showFeedback', v)"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi>
                    <n-form-item label="隐藏清空">
                      <n-switch
                        :value="!!formConfig?.hiddenClear"
                        @update:value="v => setFormProp('hiddenClear', v || undefined)"
                      />
                    </n-form-item>
                  </n-gi>
                </n-grid>
              </template>
            </n-form>
          </section>

          <section v-show="activeScene === 'search'" class="field-props-section">
            <n-form label-placement="top" size="small" :show-feedback="false">
              <n-form-item label="参与搜索">
                <n-switch :value="searchEnabled" @update:value="setSearchEnabled" />
              </n-form-item>
              <template v-if="searchEnabled">
                <n-grid :cols="2" :x-gap="8">
                  <n-gi>
                    <n-form-item label="启用">
                      <n-switch
                        :value="searchConfig?.enabled !== false"
                        @update:value="v => setSearchProp('enabled', v)"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi>
                    <n-form-item label="栅格">
                      <n-input-number
                        :value="searchConfig?.span ?? searchConfig?.col ?? 8"
                        :min="1"
                        :max="24"
                        style="width: 100%"
                        @update:value="v => setSearchProp('span', v || 8)"
                      />
                    </n-form-item>
                  </n-gi>
                </n-grid>
                <n-form-item label="默认值">
                  <n-input
                    :value="searchDefaultValueText"
                    placeholder="字符串或 JSON"
                    @update:value="updateSearchDefaultValue"
                  />
                </n-form-item>
              </template>
            </n-form>
          </section>

          <section v-show="activeScene === 'table'" class="field-props-section">
            <n-form label-placement="top" size="small" :show-feedback="false">
              <n-form-item label="参与表格">
                <n-switch :value="tableEnabled" @update:value="setTableEnabled" />
              </n-form-item>
              <template v-if="tableEnabled">
                <n-grid :cols="2" :x-gap="8">
                  <n-gi>
                    <n-form-item label="列宽">
                      <n-input-number
                        :value="tableConfig?.width"
                        :min="40"
                        clearable
                        placeholder="自动"
                        style="width: 100%"
                        @update:value="v => setTableProp('width', v)"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi>
                    <n-form-item label="对齐">
                      <n-select
                        :value="tableConfig?.align || ''"
                        :options="tableAlignOptions"
                        clearable
                        @update:value="v => setTableProp('align', v || undefined)"
                      />
                    </n-form-item>
                  </n-gi>
                </n-grid>
                <n-grid :cols="2" :x-gap="8">
                  <n-gi>
                    <n-form-item label="格式化">
                      <n-select
                        :value="String(tableConfig?.format || '')"
                        :options="tableFormatOptions"
                        clearable
                        @update:value="v => setTableProp('format', v || undefined)"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi v-if="tableConfig?.format === 'option'">
                    <n-form-item label="标签颜色">
                      <n-select
                        :value="tableTagTypeValue"
                        :options="tableTagTypeOptions"
                        clearable
                        placeholder="默认"
                        @update:value="setTableTagType"
                      />
                    </n-form-item>
                  </n-gi>
                </n-grid>
                <n-grid :cols="2" :x-gap="8">
                  <n-gi>
                    <n-form-item label="可排序">
                      <n-select
                        :value="sortableSelectValue()"
                        :options="tableSortableOptions"
                        clearable
                        placeholder="关闭"
                        @update:value="setTableSortable"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi>
                    <n-form-item label="可筛选">
                      <n-select
                        :value="filterSelectValue()"
                        :options="tableFilterOptions"
                        clearable
                        placeholder="关闭"
                        @update:value="setTableFilter"
                      />
                    </n-form-item>
                  </n-gi>
                </n-grid>
                <n-grid :cols="2" :x-gap="8">
                  <n-gi>
                    <n-form-item label="省略显示">
                      <n-switch
                        :value="!!tableConfig?.ellipsis"
                        @update:value="v => setTableProp('ellipsis', v || undefined)"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi v-if="!!tableConfig?.filter">
                    <n-form-item label="多选筛选">
                      <n-switch
                        :value="tableConfig?.filterMultiple !== false"
                        @update:value="v => setTableProp('filterMultiple', v ? undefined : false)"
                      />
                    </n-form-item>
                  </n-gi>
                </n-grid>
                <n-grid :cols="2" :x-gap="8">
                  <n-gi>
                    <n-form-item label="最小列宽">
                      <n-input-number
                        :value="tableConfig?.minWidth"
                        :min="40"
                        clearable
                        style="width: 100%"
                        @update:value="v => setTableProp('minWidth', v)"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi>
                    <n-form-item label="最大列宽">
                      <n-input-number
                        :value="tableConfig?.maxWidth"
                        :min="40"
                        clearable
                        style="width: 100%"
                        @update:value="v => setTableProp('maxWidth', v)"
                      />
                    </n-form-item>
                  </n-gi>
                </n-grid>
                <n-grid :cols="2" :x-gap="8">
                  <n-gi>
                    <n-form-item label="固定列">
                      <n-select
                        :value="tableConfig?.fixed || ''"
                        :options="tableFixedOptions"
                        clearable
                        @update:value="v => setTableProp('fixed', v || undefined)"
                      />
                    </n-form-item>
                  </n-gi>
                  <n-gi>
                    <n-form-item label="参与导出">
                      <n-switch
                        :value="tableConfig?.allowExport !== false"
                        @update:value="v => setTableProp('allowExport', v ? undefined : false)"
                      />
                    </n-form-item>
                  </n-gi>
                </n-grid>
                <n-form-item label="导出模板">
                  <n-input
                    :value="tableConfig?.exportTextValue || ''"
                    placeholder="如 {value}元"
                    @update:value="v => setTableProp('exportTextValue', v || undefined)"
                  />
                </n-form-item>
              </template>
            </n-form>
          </section>
        </div>
      </n-tab-pane>

      <!-- 数据 -->
      <n-tab-pane name="data" tab="数据">
        <div class="field-props-panel__sections">
          <section class="field-props-section">
            <div class="field-props-section__title">组件参数</div>
            <n-form label-placement="top" size="small" :show-feedback="false">
              <ComponentBindExtras
                :component="String(field.component || 'NInput')"
                :bind="bind"
                @update="updateBind"
              />
            </n-form>
          </section>

          <section v-if="field.component === 'FormTable'" class="field-props-section">
            <div class="field-props-section__title">行字段</div>
            <n-form label-placement="top" size="small" :show-feedback="false">
              <n-dynamic-input
                v-model:value="formTableChildren"
                :on-create="createFormTableChild"
              >
                <template #default="{ value }">
                  <div class="form-builder__option-row form-builder__option-row--stack">
                    <n-input v-model:value="value.key" placeholder="字段名" />
                    <n-input v-model:value="value.label" placeholder="标签" />
                    <n-select
                      v-model:value="value.component"
                      :options="formTableChildComponentOptions"
                      filterable
                    />
                    <n-switch
                      :value="!!value.form?.required"
                      size="small"
                      @update:value="(v) => { value.form = { ...(value.form || {}), required: v || undefined } }"
                    >
                      <template #checked>必填</template>
                      <template #unchecked>选填</template>
                    </n-switch>
                  </div>
                </template>
              </n-dynamic-input>
            </n-form>
          </section>

          <SceneExtraJsonEditor
            :field="field"
            :form-enabled="formEnabled"
            :search-enabled="searchEnabled"
            :table-enabled="tableEnabled"
          />

          <template v-if="needsOptions(String(field.component)) || needsTreeOptions(String(field.component))">
            <section class="field-props-section">
              <div class="field-props-section__title">字典绑定</div>
              <n-form label-placement="top" size="small" :show-feedback="false">
                <n-form-item label="字典类型">
                  <n-input-group>
                    <n-input
                      :value="field._dictType || ''"
                      placeholder="如 sys_user_sex"
                      @update:value="setDictType"
                    />
                    <n-button :loading="dictLoading" @click="loadDictOptions">
                      加载
                    </n-button>
                  </n-input-group>
                </n-form-item>
              </n-form>
            </section>
          </template>

          <template v-if="needsOptions(String(field.component))">
            <section class="field-props-section">
              <div class="field-props-section__title">选项列表</div>
              <n-form label-placement="top" size="small" :show-feedback="false">
                <n-dynamic-input
                  v-model:value="optionRows"
                  :on-create="() => ({ label: '选项', value: '' })"
                  #="{ value }"
                >
                  <div class="form-builder__option-row">
                    <n-input v-model:value="value.label" placeholder="标签" />
                    <n-input
                      :value="formatLooseValue(value.value)"
                      placeholder="值"
                      @update:value="v => { const parsed = parseLooseValue(v); value.value = (parsed === undefined ? '' : parsed) as FieldOption['value'] }"
                    />
                    <n-switch
                      :value="!!value.disabled"
                      size="small"
                      @update:value="(v) => { value.disabled = v ? true : undefined }"
                    >
                      <template #checked>禁</template>
                      <template #unchecked>启</template>
                    </n-switch>
                  </div>
                </n-dynamic-input>
              </n-form>
            </section>
          </template>

          <template v-if="needsTreeOptions(String(field.component))">
            <section class="field-props-section">
              <div class="field-props-section__title">树形选项</div>
              <n-form label-placement="top" size="small" :show-feedback="false">
                <n-form-item label="编辑方式">
                  <n-radio-group v-model:value="treeEditorMode" size="small">
                    <n-radio-button :value="true">可视化</n-radio-button>
                    <n-radio-button :value="false">JSON</n-radio-button>
                  </n-radio-group>
                </n-form-item>
                <n-form-item v-if="treeEditorMode" label="节点">
                  <TreeOptionsEditor v-model="treeOptions" />
                </n-form-item>
                <n-form-item v-else label="JSON">
                  <n-input
                    type="textarea"
                    :rows="6"
                    :value="treeOptionsJson"
                    placeholder='[{"label":"父","value":"1","children":[{"label":"子","value":"1-1"}]}]'
                    @update:value="updateTreeOptions"
                  />
                </n-form-item>
              </n-form>
            </section>
          </template>
        </div>
      </n-tab-pane>

      <!-- 高级 -->
      <n-tab-pane name="advanced" tab="高级">
        <div class="field-props-panel__sections">
          <template v-if="formEnabled">
            <section class="field-props-section">
              <div class="field-props-section__title">联动显隐</div>
              <n-form label-placement="top" size="small" :show-feedback="false">
                <n-form-item label="模式">
                  <n-select
                    :value="visibilityMode"
                    :options="visibilityModeOptions"
                    @update:value="setVisibilityMode"
                  />
                </n-form-item>
                <template v-if="visibilityMode !== 'none'">
                  <n-form-item label="编辑方式">
                    <n-radio-group v-model:value="visibilityBuilderMode" size="small">
                      <n-radio-button :value="true">可视化</n-radio-button>
                      <n-radio-button :value="false">表达式</n-radio-button>
                    </n-radio-group>
                  </n-form-item>
                  <VisibilityBuilder
                    v-if="visibilityBuilderMode"
                    :field="field"
                    :ref-field-options="refFieldOptions"
                    @update-expr="onVisibilityBuilderExpr"
                  />
                  <template v-else>
                    <n-form-item label="快捷模板">
                      <n-space vertical style="width: 100%">
                        <n-select
                          :options="refFieldOptions"
                          placeholder="选择引用字段"
                          clearable
                          @update:value="setVisibilityRefField"
                        />
                        <n-space v-if="visibilityRefField" wrap>
                          <n-button size="tiny" @click="applyVisibilityTemplate('eq', '1')">等于 '1'</n-button>
                          <n-button size="tiny" @click="applyVisibilityTemplate('eq', '0')">等于 '0'</n-button>
                          <n-button size="tiny" @click="applyVisibilityTemplate('neq', '0')">不等于 '0'</n-button>
                          <n-button size="tiny" @click="applyVisibilityTemplate('truthy')">为真值</n-button>
                          <n-button size="tiny" @click="applyVisibilityTemplate('empty')">为空</n-button>
                          <n-button size="tiny" @click="applyVisibilityTemplate('gt', '0')">大于 0</n-button>
                          <n-button size="tiny" @click="applyVisibilityTemplate('includes', 'test')">包含</n-button>
                        </n-space>
                      </n-space>
                    </n-form-item>
                  </template>
                  <n-form-item label="表达式">
                    <n-input
                      type="textarea"
                      :rows="3"
                      :value="visibilityExpr"
                      placeholder="如 model.status === '1'"
                      @update:value="updateVisibilityExpr"
                    />
                  </n-form-item>
                  <n-alert
                    v-if="visibilityExprError"
                    type="error"
                    :bordered="false"
                    class="field-props-panel__alert"
                  >
                    {{ visibilityExprError }}
                  </n-alert>
                  <n-alert v-else type="info" :bordered="false" class="field-props-panel__alert">
                    使用 model.字段名 访问表单值；JSON 导出为 visibleExpr / hiddenExpr
                  </n-alert>
                </template>
              </n-form>
            </section>

            <section class="field-props-section">
              <div class="field-props-section__title">联动禁用</div>
              <n-form label-placement="top" size="small" :show-feedback="false">
                <n-form-item label="启用">
                  <n-switch v-model:value="disabledLinkageEnabled" />
                </n-form-item>
                <template v-if="disabledLinkageEnabled">
                  <n-form-item label="编辑方式">
                    <n-radio-group v-model:value="disabledBuilderMode" size="small">
                      <n-radio-button :value="true">可视化</n-radio-button>
                      <n-radio-button :value="false">表达式</n-radio-button>
                    </n-radio-group>
                  </n-form-item>
                  <VisibilityBuilder
                    v-if="disabledBuilderMode"
                    target="disabled"
                    :field="field"
                    :ref-field-options="refFieldOptions"
                    @update-expr="onDisabledBuilderExpr"
                  />
                  <n-form-item label="表达式">
                    <n-input
                      type="textarea"
                      :rows="2"
                      :value="field._disabledExpr || ''"
                      placeholder="如 model.status === '0'"
                      @update:value="updateDisabledExpr"
                    />
                  </n-form-item>
                  <n-alert type="info" :bordered="false" class="field-props-panel__alert">
                    条件为真时禁用；导出为 disabledExpr
                  </n-alert>
                </template>
              </n-form>
            </section>

            <section class="field-props-section">
              <div class="field-props-section__title">联动必填</div>
              <n-form label-placement="top" size="small" :show-feedback="false">
                <n-form-item label="启用">
                  <n-switch v-model:value="requiredLinkageEnabled" />
                </n-form-item>
                <template v-if="requiredLinkageEnabled">
                  <n-form-item label="编辑方式">
                    <n-radio-group v-model:value="requiredBuilderMode" size="small">
                      <n-radio-button :value="true">可视化</n-radio-button>
                      <n-radio-button :value="false">表达式</n-radio-button>
                    </n-radio-group>
                  </n-form-item>
                  <VisibilityBuilder
                    v-if="requiredBuilderMode"
                    target="required"
                    :field="field"
                    :ref-field-options="refFieldOptions"
                    @update-expr="onRequiredBuilderExpr"
                  />
                  <n-form-item label="表达式">
                    <n-input
                      type="textarea"
                      :rows="2"
                      :value="field._requiredExpr || ''"
                      placeholder="如 model.type === 'other'"
                      @update:value="updateRequiredExpr"
                    />
                  </n-form-item>
                  <n-alert type="info" :bordered="false" class="field-props-panel__alert">
                    条件为真时必填；导出为 requiredExpr（优先于静态必填开关）
                  </n-alert>
                </template>
              </n-form>
            </section>

            <section class="field-props-section">
              <div class="field-props-section__title">场景控件覆盖</div>
              <n-collapse class="field-props-panel__collapse">
                <n-collapse-item title="表单控件覆盖" name="form-bind">
                  <SceneBindEditor :field="field" scene="form" />
                </n-collapse-item>
                <n-collapse-item v-if="searchEnabled" title="搜索控件覆盖" name="search-bind">
                  <SceneBindEditor :field="field" scene="search" />
                </n-collapse-item>
              </n-collapse>
            </section>

            <section class="field-props-section">
              <div class="field-props-section__title">自定义逻辑</div>
              <n-form label-placement="top" size="small" :show-feedback="false">
                <n-form-item label="自定义 render">
                  <n-input
                    type="textarea"
                    :rows="3"
                    :value="field._renderExpr || ''"
                    placeholder="如 '预览: ' + curData"
                    @update:value="(v) => { if (v) field._renderExpr = v; else delete field._renderExpr }"
                  />
                </n-form-item>
                <n-form-item label="onChange">
                  <n-input
                    type="textarea"
                    :rows="3"
                    :value="field._onChangeExpr || ''"
                    placeholder="如 model.remark = value"
                    @update:value="(v) => { if (v) field._onChangeExpr = v; else delete field._onChangeExpr }"
                  />
                </n-form-item>
                <n-alert type="info" :bordered="false" class="field-props-panel__alert">
                  render 需返回字符串或 VNode；onChange 可使用 value、model、item
                </n-alert>
              </n-form>
            </section>
          </template>
          <n-empty v-else description="需启用表单场景后才可使用高级配置" size="small" />
        </div>
      </n-tab-pane>
    </n-tabs>
  </div>
</template>

<style scoped>
.field-props-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field-props-panel__header {
  padding: 10px 12px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--n-primary-color) 6%, var(--n-color));
  border: 1px solid color-mix(in srgb, var(--n-primary-color) 12%, var(--n-border-color));
}

.field-props-panel__header-title {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--n-text-color-1);
  word-break: break-all;
}

.field-props-panel__header-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.field-props-panel__key {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--n-border-color) 30%, transparent);
  color: var(--n-text-color-2);
  font-family: ui-monospace, 'Cascadia Code', 'Source Code Pro', Menlo, monospace;
}

.field-props-panel__scene-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 8px;
}

.field-props-panel__tabs :deep(.n-tabs-rail) {
  width: 100%;
}

.field-props-panel__tabs :deep(.n-tab-pane) {
  padding-top: 0;
}

.field-props-panel__sections {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 10px;
}

.field-props-section {
  padding: 10px 12px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--n-border-color) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--n-border-color) 50%, transparent);
}

.field-props-section__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--n-text-color-2);
  margin-bottom: 10px;
  padding-bottom: 6px;
  border-bottom: 1px solid color-mix(in srgb, var(--n-border-color) 60%, transparent);
}

.field-props-panel__scene-switch {
  display: flex;
  width: 100%;
  margin-bottom: 2px;
}

.field-props-panel__scene-switch :deep(.n-radio-button) {
  flex: 1;
  text-align: center;
}

.field-props-panel__hint {
  font-size: 11px;
  color: var(--n-text-color-3);
  margin: -4px 0 8px;
}

.field-props-panel__alert {
  margin-top: 4px;
}

.field-props-panel__collapse :deep(.n-collapse-item) {
  border-radius: 6px;
  overflow: hidden;
  margin-bottom: 6px;
  border: 1px solid color-mix(in srgb, var(--n-border-color) 50%, transparent);
}

.field-props-panel__collapse :deep(.n-collapse-item__header) {
  padding: 8px 10px;
  font-size: 12px;
}

.field-props-panel :deep(.n-form-item) {
  margin-bottom: 10px;
}

.field-props-panel :deep(.n-form-item:last-child) {
  margin-bottom: 0;
}

.field-props-panel :deep(.n-form-item-label) {
  font-size: 12px;
  padding-bottom: 4px;
}

.form-builder__option-row {
  display: grid;
  grid-template-columns: 1fr 1fr auto;
  gap: 8px;
  width: 100%;
  align-items: center;
}

.form-builder__option-row--stack {
  grid-template-columns: 1fr 1fr;
}

.form-builder__option-row--stack > :nth-child(3),
.form-builder__option-row--stack > :nth-child(4) {
  grid-column: 1 / -1;
}
</style>

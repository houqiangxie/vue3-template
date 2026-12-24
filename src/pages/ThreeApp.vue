<template>
  <n-config-provider
    :locale="naiveLocale"
    :date-locale="naiveDateLocale"
    :theme="getDarkTheme ? darkTheme : lightTheme"
    :theme-overrides="themeOverrides"
    :hljs="hljs"
  >
    <n-dialog-provider>
      <n-message-provider>
        <n-notification-provider>
          <RegisterMessage />
          <div class="three-shell app-shell">
            <router-view />
          </div>
        </n-notification-provider>
      </n-message-provider>
    </n-dialog-provider>
  </n-config-provider>
</template>

<script setup lang="ts">
/**
 * Three.js 模型预览独立入口：与 WebApp 共用 designSetting。
 */
import { computed } from 'vue'
import {
  lightTheme,
  darkTheme,
  zhCN,
  dateZhCN,
  enUS,
  dateEnUS,
} from 'naive-ui'
import RegisterMessage from '@/components/common/RegisterMessage.vue'
import { hljs } from '@/utils/hljs'
import { I18N_ENABLED } from '@/i18n/config'
import { useAppThemeOverrides } from '@/hooks/setting/useAppThemeOverrides'
import { useAppThemeEffects } from '@/hooks/setting/useAppThemeEffects'

defineOptions({ name: 'ThreeApp' })

const designStore = useDesignSettingStore()
const projectStore = useProjectSettingStore()
const { themeOverrides } = useAppThemeOverrides()
useAppThemeEffects({ persistProjectSetting: false })

const getDarkTheme = computed(() => designStore.darkTheme)

const naiveLocale = computed(() =>
  I18N_ENABLED && projectStore.locale === 'en-US' ? enUS : zhCN,
)
const naiveDateLocale = computed(() =>
  I18N_ENABLED && projectStore.locale === 'en-US' ? dateEnUS : dateZhCN,
)
</script>

<style scoped>
.three-shell {
  min-height: 100vh;
  background: var(--n-color, transparent);
}
</style>

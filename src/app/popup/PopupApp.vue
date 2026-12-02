<!--
 @file src/app/popup/PopupApp.vue
 文件职责：实现精简版设置页，提供目标语言、翻译服务、显示模式和专有名词配置。
 主要内容：配置水合后通过 requestConfigPatch 持久化用户选择；专有名词面板复用既有术语库配置。翻译由工具栏图标左键切换，本页不发起页面翻译。
 模块边界：组件编排设置 UI；不实现翻译 provider、content 挂载或工具栏点击。
-->
<template>
  <main class="popup-shell" :aria-busy="!hydrated" :inert="!hydrated">
    <header class="popup-header">
      <img src="/icon/128.png" alt="" width="28" height="28" />
      <div>
        <strong>{{ t('common.brand') }}</strong>
        <small>{{ version }}</small>
      </div>
    </header>

    <PopupGlossaryPanel v-if="panel === 'glossary'" @close="closeGlossary" />

    <template v-else>
      <p class="popup-hint">{{ t('popup.settings.hint') }}</p>

      <label class="popup-row">
        <span>{{ t('popup.targetLanguage') }}</span>
        <select :value="config.to" :disabled="busy" @change="persist({to: ($event.target as HTMLSelectElement).value})">
          <option v-for="item in languages" :key="item.value" :value="item.value">{{ item.label }}</option>
        </select>
      </label>

      <label class="popup-row">
        <span>{{ t('popup.translationService') }}</span>
        <select :value="config.service" :disabled="busy" @change="persist({service: ($event.target as HTMLSelectElement).value})">
          <option value="google">Google</option>
          <option value="microsoft">Microsoft</option>
        </select>
      </label>

      <label class="popup-row">
        <span>{{ t('popup.displayMode') }}</span>
        <select :value="String(config.display)" :disabled="busy" @change="persist({display: Number(($event.target as HTMLSelectElement).value)})">
          <option value="1">{{ t('popup.displayMode.translationOnly') }}</option>
          <option value="0">{{ t('popup.displayMode.bilingual') }}</option>
        </select>
      </label>

      <button
        ref="glossaryOpenButton"
        class="popup-glossary-open"
        type="button"
        :aria-label="t('popup.glossary.open')"
        :aria-expanded="false"
        :disabled="busy || !hydrated"
        @click="openGlossary"
      >
        <span>{{ t('popup.glossary.title') }}</span>
        <small>{{ glossarySummary }}</small>
      </button>

      <p v-if="notice" class="popup-notice" role="status">{{ notice }}</p>
    </template>
  </main>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref} from 'vue';
import {config, requestConfigPatch, subscribeConfig} from '@/src/services/config/store';
import {countSimpleGlossaryEntries} from '@/src/core/glossary/personal';
import {translationLanguageOptions} from '@/src/core/language/catalog';
import {useUiI18n} from '@/src/ui/i18n';
import PopupGlossaryPanel from './PopupGlossaryPanel.vue';

const {t} = useUiI18n();
const version = process.env.VUE_APP_VERSION || '';
const languages = translationLanguageOptions;
const hydrated = ref(true);
const busy = ref(false);
const notice = ref('');
const panel = ref<'main' | 'glossary'>('main');
const glossaryOpenButton = ref<HTMLButtonElement | null>(null);
const configVersion = ref(0);
const glossarySummary = computed(() => {
  void configVersion.value;
  if (!config.glossaryEnabled) return t('glossary.off');
  const count = countSimpleGlossaryEntries(config.glossaryLibraries);
  return count > 0 ? t('glossary.entryCount', {count}) : t('glossary.on');
});

function openGlossary(): void {
  panel.value = 'glossary';
}

function closeGlossary(): void {
  panel.value = 'main';
  window.requestAnimationFrame(() => glossaryOpenButton.value?.focus());
}

async function persist(patch: Record<string, unknown>): Promise<void> {
  busy.value = true;
  notice.value = '';
  try {
    await requestConfigPatch(patch, (message) => browser.runtime.sendMessage(message));
  } catch {
    notice.value = t('document.config.loadFailed');
  } finally {
    busy.value = false;
  }
}

let unsubscribe: (() => void) | undefined;
onMounted(() => {
  unsubscribe = subscribeConfig(() => { configVersion.value += 1; });
});
onUnmounted(() => { unsubscribe?.(); });
</script>

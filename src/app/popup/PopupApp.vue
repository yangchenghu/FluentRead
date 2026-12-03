<!--
 @file src/app/popup/PopupApp.vue
 文件职责：实现精简版设置页，提供源语言、目标语言、翻译服务、显示模式和专有名词配置。
 主要内容：以品牌头部、提示条和设置卡片组织配置；源语言（含自动检测，指定后只翻译被可信识别为该语言的文本）与目标语言用原生下拉，服务与显示方式用分段选择；配置变更通过 requestConfigPatch 立即持久化并显示保存状态。专有名词面板复用既有术语库配置。翻译由工具栏图标左键切换，本页不发起页面翻译。
 模块边界：组件编排设置 UI；不实现翻译 provider、content 挂载或工具栏点击。
-->
<template>
  <main class="popup-shell" :aria-busy="!hydrated" :inert="!hydrated">
    <header v-if="panel === 'main'" class="popup-header">
      <img class="popup-logo" src="/icon/128.png" alt="" width="30" height="30" />
      <div class="popup-brand">
        <strong>{{ t('common.brand') }}</strong>
        <small v-if="version">v{{ version }}</small>
      </div>
    </header>

    <PopupGlossaryPanel v-if="panel === 'glossary'" @close="closeGlossary" />

    <template v-else>
      <p class="popup-hint">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <circle cx="8" cy="8" r="6" />
          <path d="M8 7.3v3.2M8 5.4h.01" stroke-linecap="round" />
        </svg>
        <span>{{ t('popup.settings.hint') }}</span>
      </p>

      <section class="popup-card" aria-labelledby="popup-settings-title">
        <header class="popup-card-heading">
          <h2 id="popup-settings-title">{{ t('popup.settings.title') }}</h2>
          <span class="popup-save-state" role="status" aria-live="polite">{{ saveLabel }}</span>
        </header>

        <div class="popup-card-body">
          <label class="popup-row">
            <span>{{ t('popup.sourceLanguage') }}</span>
            <div class="popup-select">
              <select :value="config.from" :disabled="busy" @change="persist({from: ($event.target as HTMLSelectElement).value})">
                <option value="auto">{{ t('glossary.autoLanguage') }}</option>
                <option v-for="item in languages" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </div>
          </label>

          <label class="popup-row">
            <span>{{ t('popup.targetLanguage') }}</span>
            <div class="popup-select">
              <select :value="config.to" :disabled="busy" @change="persist({to: ($event.target as HTMLSelectElement).value})">
                <option v-for="item in languages" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </div>
          </label>

          <div class="popup-row">
            <span>{{ t('popup.translationService') }}</span>
            <div class="popup-segmented" role="radiogroup" :aria-label="t('popup.translationService')">
              <label v-for="option in serviceOptions" :key="option.value" :class="{active: config.service === option.value, disabled: busy}">
                <input
                  type="radio"
                  name="popup-service"
                  :value="option.value"
                  :checked="config.service === option.value"
                  :disabled="busy"
                  @change="persist({service: option.value})"
                />
                {{ option.label }}
              </label>
            </div>
          </div>

          <div class="popup-row">
            <span>{{ t('popup.displayMode') }}</span>
            <div class="popup-segmented" role="radiogroup" :aria-label="t('popup.displayMode')">
              <label v-for="option in displayOptions" :key="option.value" :class="{active: config.display === option.value, disabled: busy}">
                <input
                  type="radio"
                  name="popup-display"
                  :value="option.value"
                  :checked="config.display === option.value"
                  :disabled="busy"
                  @change="persist({display: option.value})"
                />
                {{ option.label }}
              </label>
            </div>
          </div>
        </div>
      </section>

      <button
        ref="glossaryOpenButton"
        class="popup-glossary-open"
        type="button"
        :aria-label="t('popup.glossary.open')"
        :disabled="busy || !hydrated"
        @click="openGlossary"
      >
        <span class="popup-glossary-icon" aria-hidden="true">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H16v14.5H6.5A2.5 2.5 0 0 0 4 19V4.5Z" />
            <path d="M4 16.5A2.5 2.5 0 0 1 6.5 14H16" />
          </svg>
        </span>
        <span class="popup-glossary-copy">
          <strong>{{ t('popup.glossary.title') }}</strong>
          <small>{{ glossarySummary }}</small>
        </span>
        <span class="popup-glossary-chevron" aria-hidden="true">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="m6 3.5 4.5 4.5L6 12.5" />
          </svg>
        </span>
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
const serviceOptions = [
  {value: 'google', label: 'Google'},
  {value: 'microsoft', label: 'Microsoft'},
] as const;
const displayOptions = computed(() => [
  {value: 1, label: t('popup.displayMode.translationOnly')},
  {value: 0, label: t('popup.displayMode.bilingual')},
]);
const hydrated = ref(true);
const busy = ref(false);
const saved = ref(false);
const notice = ref('');
const panel = ref<'main' | 'glossary'>('main');
const glossaryOpenButton = ref<HTMLButtonElement | null>(null);
const configVersion = ref(0);
const saveLabel = computed(() => (busy.value ? t('glossary.saving') : saved.value ? t('glossary.saved') : ''));
const glossarySummary = computed(() => {
  void configVersion.value;
  if (!config.glossaryEnabled) return t('glossary.off');
  const count = countSimpleGlossaryEntries(config.glossaryLibraries);
  return count > 0 ? `${t('glossary.on')} · ${t('glossary.entryCount', {count})}` : t('glossary.on');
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
  saved.value = false;
  notice.value = '';
  try {
    await requestConfigPatch(patch, (message) => browser.runtime.sendMessage(message));
    saved.value = true;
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

<!--
 @file src/app/popup/PopupApp.vue
 文件职责：实现精简版浏览器 Popup，提供总开关、目标语言、翻译服务、显示模式和翻译/恢复按钮。
 主要内容：配置水合后通过 requestConfigPatch 持久化用户选择，页面翻译复用现有 contextMenuTranslate 消息。
 模块边界：组件编排 UI 与标签页消息；不实现翻译 provider 或 content 挂载。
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

    <label class="popup-row">
      <span>{{ t('popup.enable') }}</span>
      <input type="checkbox" :checked="config.on" :disabled="busy" @change="persistOn(($event.target as HTMLInputElement).checked)" />
    </label>

    <label class="popup-row">
      <span>{{ t('popup.targetLanguage') }}</span>
      <select :value="config.to" :disabled="busy || !config.on" @change="persist({to: ($event.target as HTMLSelectElement).value})">
        <option v-for="item in languages" :key="item.value" :value="item.value">{{ item.label }}</option>
      </select>
    </label>

    <label class="popup-row">
      <span>{{ t('popup.translationService') }}</span>
      <select :value="config.service" :disabled="busy || !config.on" @change="persist({service: ($event.target as HTMLSelectElement).value})">
        <option value="google">Google</option>
        <option value="microsoft">Microsoft</option>
      </select>
    </label>

    <label class="popup-row">
      <span>{{ t('popup.displayMode') }}</span>
      <select :value="String(config.display)" :disabled="busy || !config.on" @change="persist({display: Number(($event.target as HTMLSelectElement).value)})">
        <option value="1">{{ t('popup.displayMode.translationOnly') }}</option>
        <option value="0">{{ t('popup.displayMode.bilingual') }}</option>
      </select>
    </label>

    <p v-if="notice" class="popup-notice" role="status">{{ notice }}</p>

    <button
      class="popup-action"
      type="button"
      :disabled="busy || !config.on || !hydrated"
      @click="pageActions.toggle()"
    >
      {{ pageState.translated ? t('popup.restoreCurrentPage') : t('popup.translateCurrentPage') }}
    </button>
  </main>
</template>

<script setup lang="ts">
import {onMounted, onUnmounted, reactive, ref} from 'vue';
import {config, requestConfigPatch, subscribeConfig} from '@/src/services/config/store';
import {translationLanguageOptions} from '@/src/core/language/catalog';
import {useUiI18n} from '@/src/ui/i18n';
import {createPopupPageActions} from './pageActions';
import {createPopupTabSource} from './sourceTab';

const {t} = useUiI18n();
const version = process.env.VUE_APP_VERSION || '';
const languages = translationLanguageOptions;
const hydrated = ref(true);
const busy = ref(false);
const notice = ref('');
const pageState = reactive({tabId: null as number | null, windowId: undefined as number | undefined, url: '', domain: '', translated: false, busy: false});
const tabSource = createPopupTabSource(typeof location === 'undefined' ? '' : location.search, {
  get: (tabId) => browser.tabs.get(tabId),
  query: () => browser.tabs.query({active: true, currentWindow: true}),
});
const pageActions = createPopupPageActions({
  state: pageState,
  config: () => config,
  active: () => true,
  warning: () => '',
  getTab: () => tabSource.getTab(),
  send: (tabId, message) => browser.tabs.sendMessage(tabId, message),
  notice: (message) => { notice.value = message; },
  close: () => window.close(),
  translate: t,
});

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

function persistOn(enabled: boolean): void {
  void persist({on: enabled});
}

let unsubscribe: (() => void) | undefined;
onMounted(() => {
  unsubscribe = subscribeConfig(() => undefined);
  void pageActions.hydrate();
});
onUnmounted(() => { unsubscribe?.(); });
</script>

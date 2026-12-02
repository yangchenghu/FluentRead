<!--
 @file src/app/popup/PopupGlossaryPanel.vue
 文件职责：在精简 Popup 中提供专有名词设置面板，编辑不翻译或固定译法的词条。
 主要内容：总开关、原文/译文列表、添加与删除；空译文表示保留原文，保存时写入单一本地术语库。
 模块边界：只通过 requestConfigPatch 持久化 glossaryEnabled 与 glossaryLibraries；不发起翻译请求。
-->
<template>
  <section class="popup-glossary" aria-labelledby="popup-glossary-title">
    <div class="popup-glossary-toolbar">
      <button type="button" class="popup-glossary-back" @click="closePanel">
        {{ t('popup.glossary.back') }}
      </button>
      <h2 id="popup-glossary-title">{{ t('popup.glossary.title') }}</h2>
    </div>

    <div class="popup-glossary-enable">
      <span id="popup-glossary-enable-label">{{ t('popup.glossary.enable') }}</span>
      <button
        type="button"
        class="popup-switch"
        role="switch"
        :aria-checked="enabled"
        aria-labelledby="popup-glossary-enable-label"
        @click="toggleEnabled(!enabled)"
      >
        <i aria-hidden="true" />
      </button>
    </div>

    <p class="popup-glossary-intro">{{ t('popup.glossary.intro') }}</p>
    <p class="popup-glossary-hint">{{ t('popup.glossary.hint') }}</p>

    <ul class="popup-glossary-list">
      <li v-for="row in drafts" :key="row.key" class="popup-glossary-entry">
        <div class="popup-glossary-fields">
          <label>
            <span>{{ t('glossary.source') }}</span>
            <input
              v-model="row.source"
              type="text"
              :placeholder="t('popup.glossary.sourcePlaceholder')"
              :maxlength="termLength"
              data-i18n-ignore
              @input="schedulePersist"
            />
          </label>
          <label>
            <span>{{ t('glossary.target') }}</span>
            <input
              v-model="row.target"
              type="text"
              :placeholder="t('popup.glossary.targetPlaceholder')"
              :maxlength="termLength"
              data-i18n-ignore
              @input="schedulePersist"
            />
          </label>
        </div>
        <button
          type="button"
          class="popup-glossary-delete"
          :aria-label="t('glossary.deleteNamed', {name: row.source || t('glossary.source')})"
          :disabled="!row.source && drafts.length === 1"
          @click="removeRow(row.key)"
        >
          {{ t('glossary.delete') }}
        </button>
      </li>
    </ul>

    <button
      type="button"
      class="popup-glossary-add"
      :disabled="persistableCount >= termLimit"
      @click="addRow"
    >
      {{ t('glossary.addEntry') }}
    </button>

    <p v-if="notice" class="popup-notice" role="alert">{{ notice }}</p>
  </section>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref} from 'vue';
import {config, requestConfigPatch, subscribeConfig} from '@/src/services/config/store';
import {GLOSSARY_LIMITS, type GlossaryEntry} from '@/src/core/glossary';
import {readSimpleGlossaryEntries, writeSimpleGlossaryLibraries} from '@/src/core/glossary/personal';
import {useUiI18n} from '@/src/ui/i18n';

const emit = defineEmits<{close: []}>();
const {t} = useUiI18n();
const termLength = GLOSSARY_LIMITS.termLength;
const termLimit = GLOSSARY_LIMITS.entriesPerLibrary;

type Draft = {key: string; id?: string; source: string; target: string; caseSensitive?: boolean};

const drafts = ref<Draft[]>([]);
const enabled = ref(false);
const notice = ref('');
let dirty = false;
let saving = false;
let queued = false;
let alive = true;
let keySeq = 0;
let persistTimer: ReturnType<typeof setTimeout> | undefined;

const persistableDrafts = () => drafts.value
    .map((row) => ({id: row.id, source: row.source, target: row.target, caseSensitive: row.caseSensitive}))
    .filter((row) => row.source.trim());
const persistableCount = computed(() => persistableDrafts().length);

function nextKey(): string {
    keySeq += 1;
    return `draft-${keySeq}`;
}

function toDrafts(entries: readonly GlossaryEntry[]): Draft[] {
    const rows: Draft[] = entries.map((entry) => ({
        key: entry.id, id: entry.id, source: entry.source, target: entry.target, caseSensitive: entry.caseSensitive,
    }));
    if (!rows.length || rows.every((row) => row.source.trim())) rows.push({key: nextKey(), source: '', target: ''});
    return rows;
}

function hydrate(): void {
    if (dirty || saving) return;
    enabled.value = config.glossaryEnabled;
    drafts.value = toDrafts(readSimpleGlossaryEntries(config.glossaryLibraries));
}

async function persist(patch: {glossaryEnabled?: boolean} = {}): Promise<void> {
    if (saving) {
        queued = true;
        return;
    }
    saving = true;
    notice.value = '';
    const hasTerms = persistableDrafts().length > 0;
    const wasEmpty = readSimpleGlossaryEntries(config.glossaryLibraries).length === 0;
    const glossaryEnabled = patch.glossaryEnabled ?? (wasEmpty && hasTerms ? true : enabled.value);
    const glossaryLibraries = writeSimpleGlossaryLibraries(persistableDrafts());
    try {
        await requestConfigPatch({glossaryEnabled, glossaryLibraries}, (message) => browser.runtime.sendMessage(message));
        dirty = false;
        if (!alive) return;
        enabled.value = glossaryEnabled;
        const saved = readSimpleGlossaryEntries(glossaryLibraries);
        let index = 0;
        drafts.value = drafts.value.map((row) => {
            if (!row.source.trim()) return row;
            const savedEntry = saved[index];
            index += 1;
            return savedEntry
                ? {...row, id: savedEntry.id, source: savedEntry.source, target: savedEntry.target, caseSensitive: savedEntry.caseSensitive}
                : row;
        });
    } catch {
        if (alive) notice.value = t('document.config.loadFailed');
    } finally {
        saving = false;
        if (queued) {
            queued = false;
            await persist();
        }
    }
}

function schedulePersist(): void {
    dirty = true;
    if (persistTimer !== undefined) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
        persistTimer = undefined;
        void persist();
    }, 400);
}

function flushPersist(patch?: {glossaryEnabled?: boolean}): void {
    if (persistTimer !== undefined) {
        clearTimeout(persistTimer);
        persistTimer = undefined;
    }
    dirty = true;
    void persist(patch);
}

function addRow(): void {
    if (persistableCount.value >= termLimit) return;
    drafts.value.push({key: nextKey(), source: '', target: ''});
}

function removeRow(key: string): void {
    drafts.value = drafts.value.filter((row) => row.key !== key);
    if (!drafts.value.length) drafts.value = [{key: nextKey(), source: '', target: ''}];
    flushPersist();
}

function toggleEnabled(next: boolean): void {
    enabled.value = next;
    flushPersist({glossaryEnabled: next});
}

function flushIfPending(): void {
    if (persistTimer === undefined && !dirty) return;
    flushPersist();
}

function closePanel(): void {
    flushIfPending();
    emit('close');
}

function onEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    closePanel();
}

let unsubscribe: (() => void) | undefined;
onMounted(() => {
    hydrate();
    unsubscribe = subscribeConfig(() => hydrate());
    window.addEventListener('keydown', onEscape);
});
onUnmounted(() => {
    alive = false;
    unsubscribe?.();
    window.removeEventListener('keydown', onEscape);
    flushIfPending();
});
</script>

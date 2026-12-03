<!--
 @file src/app/popup/PopupGlossaryPanel.vue
 文件职责：在精简 Popup 中提供专有名词设置面板，编辑不翻译或固定译法的词条。
 主要内容：总开关、保存状态、搜索、原文/译文双列词条卡与添加删除；空译文表示保留原文，保存时写入单一本地术语库。搜索只过滤显示，不改变已保存词条；输入防抖保存，删除与开关立即保存。
 模块边界：只通过 requestConfigPatch 持久化 glossaryEnabled 与 glossaryLibraries；不发起翻译请求。
-->
<template>
  <section class="popup-glossary" aria-labelledby="popup-glossary-title">
    <div class="popup-glossary-toolbar">
      <button type="button" class="popup-glossary-back" :aria-label="t('popup.glossary.back')" @click="closePanel">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M13 8H3m0 0 4-4M3 8l4 4" />
        </svg>
      </button>
      <div class="popup-glossary-heading">
        <h2 id="popup-glossary-title">{{ t('popup.glossary.title') }}</h2>
        <small>{{ t('glossary.entryCount', {count: persistableCount}) }}</small>
      </div>
      <span class="popup-save-state" role="status" aria-live="polite">{{ saveLabel }}</span>
    </div>

    <div class="popup-card popup-glossary-enable">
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
    <p class="popup-glossary-hint">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <circle cx="8" cy="8" r="6" />
        <path d="M8 7.3v3.2M8 5.4h.01" stroke-linecap="round" />
      </svg>
      <span>{{ t('popup.glossary.hint') }}</span>
    </p>

    <div v-if="showSearch" class="popup-glossary-search">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
        <circle cx="7" cy="7" r="4.2" />
        <path d="m10.2 10.2 3 3" />
      </svg>
      <input v-model="query" type="search" :aria-label="t('glossary.search')" :placeholder="t('glossary.search')" />
      <button v-if="query" type="button" class="popup-glossary-search-clear" :aria-label="t('glossary.clearSearch')" @click="query = ''">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
          <path d="m4 4 8 8M12 4l-8 8" />
        </svg>
      </button>
    </div>

    <ul ref="listElement" class="popup-glossary-list">
      <li v-for="row in visibleDrafts" :key="row.key" class="popup-glossary-entry">
        <div class="popup-glossary-fields">
          <label>
            <span>{{ t('glossary.source') }}</span>
            <input
              v-model="row.source"
              type="text"
              :placeholder="t('popup.glossary.sourcePlaceholder')"
              :maxlength="termLength"
              data-i18n-ignore
              @focus="focusedKey = row.key"
              @blur="focusedKey = ''"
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
              @focus="focusedKey = row.key"
              @blur="focusedKey = ''"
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
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M3 5h10M6 5V3.5h4V5M5 5l.6 8h4.8L11 5M6.8 7.5v3M9.2 7.5v3" />
          </svg>
        </button>
      </li>
      <li v-if="!visibleDrafts.length" class="popup-glossary-empty">{{ t('glossary.noResults') }}</li>
    </ul>

    <p v-if="persistableCount >= termLimit" class="popup-glossary-limit" role="status">
      {{ t('popup.glossary.limit', {count: termLimit}) }}
    </p>

    <button
      type="button"
      class="popup-glossary-add"
      :disabled="persistableCount >= termLimit"
      @click="addRow"
    >
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
        <path d="M8 3.5v9M3.5 8h9" />
      </svg>
      {{ t('glossary.addEntry') }}
    </button>

    <p v-if="notice" class="popup-notice" role="alert">{{ notice }}</p>
  </section>
</template>

<script setup lang="ts">
import {computed, nextTick, onMounted, onUnmounted, ref} from 'vue';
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
const saveState = ref<'idle' | 'saving' | 'saved'>('idle');
const query = ref('');
const focusedKey = ref('');
const listElement = ref<HTMLElement | null>(null);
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
const showSearch = computed(() => persistableCount.value > 4);
const saveLabel = computed(() => saveState.value === 'saving'
  ? t('glossary.saving')
  : saveState.value === 'saved' ? t('glossary.saved') : '');
const visibleDrafts = computed(() => {
  if (!showSearch.value) return drafts.value;
  const needle = query.value.trim().toLowerCase();
  if (!needle) return drafts.value;
  return drafts.value.filter((row) => row.key === focusedKey.value
    || row.source.toLowerCase().includes(needle)
    || row.target.toLowerCase().includes(needle));
});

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
    saveState.value = 'idle';
}

async function persist(patch: {glossaryEnabled?: boolean} = {}): Promise<void> {
    if (saving) {
        queued = true;
        return;
    }
    saving = true;
    saveState.value = 'saving';
    notice.value = '';
    const hasTerms = persistableDrafts().length > 0;
    const wasEmpty = readSimpleGlossaryEntries(config.glossaryLibraries).length === 0;
    const glossaryEnabled = patch.glossaryEnabled ?? (wasEmpty && hasTerms ? true : enabled.value);
    const glossaryLibraries = writeSimpleGlossaryLibraries(persistableDrafts());
    try {
        await requestConfigPatch({glossaryEnabled, glossaryLibraries}, (message) => browser.runtime.sendMessage(message));
        dirty = false;
        if (!alive) return;
        saveState.value = 'saved';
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
        if (alive) {
            notice.value = t('document.config.loadFailed');
            saveState.value = 'idle';
        }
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
    saveState.value = 'saving';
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

async function addRow(): Promise<void> {
    if (persistableCount.value >= termLimit) return;
    query.value = '';
    drafts.value.push({key: nextKey(), source: '', target: ''});
    await nextTick();
    if (listElement.value) listElement.value.scrollTop = listElement.value.scrollHeight;
}

function removeRow(key: string): void {
    drafts.value = drafts.value.filter((row) => row.key !== key);
    if (!drafts.value.length) drafts.value = [{key: nextKey(), source: '', target: ''}];
    if (persistableCount.value <= 4) query.value = '';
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

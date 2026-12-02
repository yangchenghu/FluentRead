/**
 * @file src/app/popup/pageActions.ts
 * 文件职责：管理 Popup 的标签页状态读取和全文翻译/恢复操作。
 * 主要内容：区分状态读取与页面翻译的操作归属；新文档通知只触发去重的只读握手。
 * 模块边界：只通过注入端口读取标签页、发送已有消息和修改界面状态。
 */
import {diagnoseFailure, normalizeDiagnostic, type Diagnostic} from '@/src/services/diagnostics'
import type {Config} from '@/src/core/config/model'
import {getSiteBaseDomain} from '@/src/core/site-rules/domain'
import {isBrowserTabId} from '@/src/platform/browser/ids'
import type {PopupActiveTab} from './pageContracts'
export type {PopupActiveTab} from './pageContracts'

export interface PopupPageState {tabId: number | null; windowId?: number; url: string; domain: string; translated: boolean; busy: boolean}
export interface PopupPagePorts {
  state: PopupPageState
  config: () => Config
  active: () => boolean
  warning: () => string
  getTab: () => Promise<PopupActiveTab | undefined>
  send: (tabId: number, message: {type: string; action?: string}) => Promise<unknown>
  notice: (message: string, type?: 'success' | 'error') => void
  close: () => void
  translate: (key: string) => string
  onStatus?: (response: unknown) => void
  onFailure?: (diagnostic: Diagnostic) => void
}

function isSupportedTargetUrl(url: string): boolean {
  return url === '' || /^(?:https?|file):/u.test(url)
}

export function createPopupPageActions(ports: PopupPagePorts) {
  const {state} = ports
  let revision = 0, readSequence = 0, stateSequence = 0, operation: symbol | null = null
  let documentToken: string | undefined
  type DocumentHint = {token: string; response: {isTranslated?: unknown; toolbarStatus?: unknown}}
  type DocumentProbe = {dirty: boolean; latest?: DocumentHint}
  let documentProbe: DocumentProbe | undefined
  const attemptedDocumentProbes = new Set<string>()
  function tokenOf(response: unknown): string | undefined {
    const value = (response as {documentToken?: unknown} | undefined)?.documentToken
    return typeof value === 'string' && value.length > 0 && value.length <= 128 ? value : undefined
  }
  function acceptStatus(response: unknown) {stateSequence += 1;documentToken = tokenOf(response);ports.onStatus?.(response)}
  const disabled = () => Boolean(state.domain && ports.config().disabledExtensionDomains.includes(state.domain))
  function invalidate() {
    revision += 1;readSequence += 1;stateSequence += 1;operation = null;state.busy = false
    documentProbe = undefined;attemptedDocumentProbes.clear()
  }
  function capture() {const captured = revision;return () => ports.active() && captured === revision}
  function bindTab(tab: PopupActiveTab & {id: number}) {
    state.tabId = tab.id;state.windowId = tab.windowId;state.url = tab.pendingUrl || tab.url || '';state.domain = getSiteBaseDomain(state.url) || ''
  }
  async function hydrate() {
    if (!ports.active()) return
    invalidate();const current = capture(), sequence = ++readSequence, statusVersion = stateSequence
    documentToken = undefined;ports.onStatus?.(undefined)
    state.tabId = null;state.url = '';state.domain = '';state.translated = false
    try {
      const tab = await ports.getTab()
      if (!current() || sequence !== readSequence || statusVersion !== stateSequence) return
      if (!isBrowserTabId(tab?.id)) {ports.onFailure?.(diagnoseFailure(undefined, {reason: 'source-closed'}));return}
      bindTab(tab as PopupActiveTab & {id: number})
      try {
        const response = await ports.send(tab.id, {type: 'getFullPageTranslationState'}) as {isTranslated?: unknown} | undefined
        if (current() && sequence === readSequence && statusVersion === stateSequence) {state.translated = response?.isTranslated === true;acceptStatus(response)}
      } catch {if (current() && sequence === readSequence && statusVersion === stateSequence) state.translated = false}
    } catch (error) {if (current() && sequence === readSequence && statusVersion === stateSequence) {
      ports.onFailure?.(diagnoseFailure(error))
      console.warn('[FluentRead] 无法读取当前网站', error)
    }}
  }
  function begin() {
    if (!ports.active() || state.busy || !ports.config().on || disabled()) return
    const token = Symbol();operation = token;stateSequence += 1;state.busy = true
    const active = capture()
    return {current: () => active() && operation === token, finish: () => {if (operation === token) {operation = null;state.busy = false}}}
  }
  async function target(current: () => boolean) {
    const tab = await ports.getTab()
    if (!current()) return
    if (!isBrowserTabId(tab?.id)) throw new Error('No active tab')
    if (state.tabId !== null && (state.tabId !== tab.id || state.url !== (tab.pendingUrl || tab.url || ''))) {
      await hydrate();return
    }
    bindTab(tab as PopupActiveTab & {id: number});return tab.id
  }
  async function translate(action: 'fullPage' | 'restore', success: (response: {isTranslated?: unknown}) => void, failure: string) {
    const task = begin();if (!task) return
    let responseVersion: number | undefined
    try {
      const tabId = await target(task.current);if (tabId === undefined || !task.current()) return
      const warning = ports.warning();if (warning) {ports.notice(warning, 'error');ports.onFailure?.(diagnoseFailure(undefined, {reason: 'configuration'}));return}
      responseVersion = stateSequence
      const response = await ports.send(tabId, {type: 'contextMenuTranslate', action}) as {status?: unknown; isTranslated?: unknown} | undefined
      if (!task.current() || responseVersion !== stateSequence) return
      if (response?.status !== 'success') {
        acceptStatus(response)
        responseVersion = stateSequence
        const diagnostic = normalizeDiagnostic((response as {diagnostic?: unknown} | undefined)?.diagnostic)
        if (diagnostic && ports.onFailure) {ports.onFailure(diagnostic);return}
        throw response || new Error('Translation failed')
      }
      acceptStatus(response)
      success(response)
    } catch (error) {if (task.current() && (responseVersion === undefined || responseVersion === stateSequence)) {
      const diagnostic = diagnoseFailure(error, {online: typeof navigator === 'undefined' ? undefined : navigator.onLine})
      const effectiveDiagnostic = diagnostic.code !== 'source-closed' && responseVersion !== undefined && !isSupportedTargetUrl(state.url)
        ? diagnoseFailure(undefined, {reason: 'unsupported-page'}) : diagnostic
      ports.notice(failure, 'error')
      ports.onFailure?.(effectiveDiagnostic)
    }}
    finally {task.finish()}
  }
  function toggle() {
    if (!ports.active() || state.busy || !ports.config().on || disabled()) return
    const action = state.translated ? 'restore' : 'fullPage'
    return translate(action, response => {state.translated = typeof response.isTranslated === 'boolean' ? response.isTranslated : action === 'fullPage'},
      '当前页面暂不支持翻译，请刷新后重试')
  }
  function probeCurrentDocument(token: string, response: {isTranslated?: unknown; toolbarStatus?: unknown}) {
    const phase = typeof response.toolbarStatus === 'string' && ['idle', 'translating', 'translated', 'error'].includes(response.toolbarStatus) ? response.toolbarStatus : 'unknown'
    if (documentProbe) {documentProbe.dirty = true;documentProbe.latest = {token, response: {isTranslated: response.isTranslated === true, toolbarStatus: phase}};return}
    const attempt = `${token}:${phase}:${response.isTranslated === true}`
    if (attemptedDocumentProbes.has(attempt)) return
    attemptedDocumentProbes.add(attempt)
    const probe: DocumentProbe = {dirty: false}, owned = capture(), tabId = state.tabId, url = state.url
    documentProbe = probe
    const currentOwner = () => owned() && state.tabId === tabId && state.url === url
      && ports.config().on && !disabled()
    const current = () => documentProbe === probe && currentOwner()
    async function read() {
      const version = stateSequence
      try {
        const tab = await ports.getTab()
        if (!current() || !isBrowserTabId(tabId) || tab?.id !== tabId || (tab.pendingUrl || tab.url || '') !== url) return
        const snapshot = await ports.send(tabId, {type: 'getFullPageTranslationState'}) as {status?: unknown; isTranslated?: unknown} | undefined
        if (!current() || version !== stateSequence || snapshot?.status !== 'success' || !tokenOf(snapshot)) return
        state.translated = snapshot.isTranslated === true;acceptStatus(snapshot)
      } catch { /* 只读握手失败保留原状态。 */ }
    }
    void (async () => {
      await read()
      if (probe.dirty && current()) {probe.dirty = false;probe.latest = undefined;await read()}
    })().finally(() => {
      if (documentProbe !== probe) return
      documentProbe = undefined
      if (probe.dirty && probe.latest && currentOwner()) probeCurrentDocument(probe.latest.token, probe.latest.response)
    })
  }
  function receiveStatus(tabId: number | undefined, url: string | undefined, response: {isTranslated?: unknown; documentToken?: unknown; toolbarStatus?: unknown}) {
    if (!ports.active() || !ports.config().on || disabled() || tabId !== state.tabId || (url !== undefined && url !== state.url)) return
    const incomingToken = tokenOf(response)
    if (!incomingToken) return
    if (!documentToken || incomingToken !== documentToken) {probeCurrentDocument(incomingToken, response);return}
    stateSequence += 1;state.translated = response.isTranslated === true;ports.onStatus?.(response)
  }
  return {hydrate, toggle, receiveStatus, invalidate}
}

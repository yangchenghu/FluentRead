/**
 * @file src/app/content/messageRuntime.ts
 * 文件职责：创建 content 侧 runtime 消息处理函数，把 popup/background 的设置变化和全文翻译命令映射到当前页面。
 * 主要内容：处理站点禁用、缓存清理、全文状态查询，以及右键「翻译此页 / 恢复原文」。
 * 模块边界：本文件只做消息到 feature 生命周期的适配，不注册全局监听器、不执行供应商翻译。
 */
import type {ContentScriptContext} from 'wxt/utils/content-script-context';
import {invalidateFullPageTranslationSessionCache} from './features';
import {handleFullPageCompletionQuery} from './fullPageCompletionQuery';
import {forwardLegacyCacheClear} from './cacheMessage';
import {handleContextMenuNotice, handleContextMenuTranslation} from './contextMenuCommands';
import {browserCapabilities, type BrowserCapabilities} from '@/src/platform/browser/capabilities';

export interface ContentRuntimeMessageState {
    isSiteDisabled(): boolean;
    isPageSuspended?(): boolean;
    updateSiteDisabled(disabled: boolean): Promise<void>;
}
export type ContentRuntimeMessageHandler = (message: unknown, sender: unknown, sendResponse: (response?: unknown) => void) => boolean;

/** 创建当前 document 私有的 runtime message handler，避免跨生命周期共享可变状态。 */
export function createContentRuntimeMessageHandler(ctx: ContentScriptContext, state: ContentRuntimeMessageState,
    capabilities: BrowserCapabilities = browserCapabilities): ContentRuntimeMessageHandler {
    return (message, _sender, sendResponse) => {
        if (!message || typeof message !== 'object') return false;
        const payload = message as Record<string, unknown>;
        if (import.meta.env.BROWSER !== 'userscript') {
            const notice = handleContextMenuNotice(payload, ctx, state, sendResponse);
            if (notice !== undefined) return notice;
        }
        if (payload.message === 'clearCache') {
            forwardLegacyCacheClear(
                (request) => browser.runtime.sendMessage(request),
                sendResponse,
            );
            return true;
        }
        if (payload.type === 'translationCacheCleared') {
            invalidateFullPageTranslationSessionCache();
            sendResponse({status: 'success'});
            return true;
        }
        if (payload.type === 'updateSiteExtensionDisabled') {
            if (typeof payload.isDisabled !== 'boolean') return false;
            void state.updateSiteDisabled(payload.isDisabled)
                .then(() => sendResponse({status: 'success'}))
                .catch(() => sendResponse({status: 'failed'}));
            return true;
        }
        if ((state.isSiteDisabled() || state.isPageSuspended?.()) && payload.type !== 'getFullPageTranslationState') {
            sendResponse({status: 'disabled'});
            return true;
        }
        if (payload.type === 'getFullPageTranslationState') {
            return handleFullPageCompletionQuery(payload, _sender, ctx, state, sendResponse);
        }
        const contextMenu = handleContextMenuTranslation(payload, state, capabilities, sendResponse);
        if (contextMenu !== undefined) return contextMenu;
        return false;
    };
}

/**
 * @file src/app/background/messageRuntime.ts
 * 文件职责：构建并安装后台消息总运行时，把配置、翻译和全文状态等公开 handler 连接到 browser.runtime。
 * 主要内容：装配翻译 fallback、缓存清理、配置持久化与全文标签页状态。
 * 模块边界：本文件是 composition root，只决定依赖装配和监听生命周期。
 */
import {clearTranslationCache, getTranslationCacheStats, translateWithCache} from '@/src/app/translation/runtime';
import {serializeTranslationError} from '@/src/services/translation/errors';
import {createBackgroundMessageRouter, createBackgroundRuntimeMessageListener} from '@/src/services/messaging/backgroundRouter';
import {createTranslationCacheHandlers, createTranslationCacheInvalidationBroadcaster} from './handlers/translationCache';
import {createFullPageTranslationStateHandlers} from './handlers/fullPageTranslationState';
import {createUiLanguageBaseHandler} from './handlers/uiLanguageBase';
import {createTranslationCancelHandler, createTranslationRequestFallback, createTranslationRequestRegistry} from './handlers/translation';
import {browserCapabilities} from '@/src/platform/browser/capabilities';
import {createConfigBackgroundHandlers} from './configMessageHandlers';
import {installBrowserConfigStorageBroadcast, installBrowserTabBroadcastRuntime} from './configStorageRuntime';
import type {BackgroundRuntimeContext, BackgroundMessageRuntimeOptions} from './messageRuntimeTypes';
import {isBrowserTabId} from './tabTranslationState';
export type {BackgroundMessageRuntimeOptions} from './messageRuntimeTypes';

function safeSubRuntime<T>(name: string, fn: () => T, fallback: T): T {
    try { return fn(); } catch (error) { console.error(`[FluentRead] 后台消息子运行时 ${name} 初始化失败:`, error); return fallback; }
}

export function installBackgroundMessageRuntime(options: BackgroundMessageRuntimeOptions): void {
    const capabilities = options.capabilities ?? browserCapabilities;
    const tabBroadcast = safeSubRuntime('tabBroadcast', () => installBrowserTabBroadcastRuntime(capabilities.browser), {
        registerContentReceiver: async () => undefined,
        queryTabs: async () => [],
        sendTabMessage: async () => undefined,
        broadcastTabMessage: async () => undefined,
        removeTab: async () => undefined,
    });
    const translationRequestRegistry = createTranslationRequestRegistry();
    const handlers = [
        createTranslationCancelHandler(translationRequestRegistry),
        ...createTranslationCacheHandlers(clearTranslationCache, getTranslationCacheStats, createTranslationCacheInvalidationBroadcaster({
            ...tabBroadcast,
            warn: (message, error) => console.warn(message, error),
        })),
        ...createConfigBackgroundHandlers<BackgroundRuntimeContext>(tabBroadcast.registerContentReceiver),
        ...createFullPageTranslationStateHandlers({
            stateStore: options.tabTranslationStates,
            isTabId: isBrowserTabId,
            onStateChanged: options.onFullPageStateChanged,
        }),
        createUiLanguageBaseHandler({runtimeId: browser.runtime.id}),
    ];
    const router = createBackgroundMessageRouter(handlers,
        createTranslationRequestFallback({
            translate: translateWithCache,
            serializeError: serializeTranslationError,
            requestRegistry: translationRequestRegistry,
        }),
    );
    const listener = createBackgroundRuntimeMessageListener(router, (sender) => ({sender}) as BackgroundRuntimeContext);
    browser.runtime?.onMessage?.addListener(listener);
    safeSubRuntime('configStorageBroadcast', () => installBrowserConfigStorageBroadcast(tabBroadcast), undefined);
}

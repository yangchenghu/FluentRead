/**
 * @file src/app/background/configMessageHandlers.ts
 * 文件职责：集中组装后台配置消息处理器，使保存、翻译计数和历史恢复共享同一条修改队列。
 * 主要内容：连接配置 store 与配置消息 handler，让保存与补丁批次复用持久化实例。
 * 模块边界：本文件属于后台 composition root，只负责依赖接线。
 */
import {
    applyConfigHistoryAction,
    config,
    configHistoryReady,
    configReady,
    getConfigRevision,
    incrementConfigCount,
    prepareConfigPatchRequest,
    prepareConfigSaveRequest,
    saveConfig,
} from '@/src/services/config/store';
import {configStorage} from '@/src/platform/storage/configStorageRuntime';
import type {BackgroundMessageHandler} from '@/src/services/messaging/backgroundRouter';
import {createConfigStorageReadHandler, createPopupStartupHandler} from './handlers/configStorage';
import {createConfigCountIncrementHandler} from './handlers/configCount';
import {createConfigHistoryHandler} from './handlers/configHistory';
import {backgroundConfigMutations} from './configMutationQueue';
import {
    createConfigPersistenceBatchHandler,
    createConfigPersistenceHandler,
    type ConfigPersistenceContext,
} from './handlers/configPersistence';

/** 把配置保存、计数与历史放入同一 mutation 队列。 */
export function createConfigBackgroundHandlers<TContext extends ConfigPersistenceContext>(
    registerContentReceiver?: (sender: ConfigPersistenceContext['sender']) => Promise<void>,
): Array<BackgroundMessageHandler<TContext>> {
    const mutations = backgroundConfigMutations;
    const persistence = createConfigPersistenceHandler({
        ready: configReady,
        getCurrentConfig: () => config,
        prepareConfigPatchRequest,
        prepareConfigSaveRequest,
        saveConfig,
        getCurrentRevision: getConfigRevision,
        runMutation: mutations.run,
        isExtensionUrl: (url) => url.startsWith(browser.runtime.getURL('/')),
    });
    return [
        createPopupStartupHandler({
            ready: configReady,
            getSetupCompleted: () => config.uiLanguageSetupCompleted,
            isExtensionUrl: (url) => url.startsWith(browser.runtime.getURL('/')),
        }),
        createConfigStorageReadHandler({
            ready: configReady,
            registerContentReceiver,
            read: async key => {
                if (key === 'local:configHistory') await configHistoryReady;
                return configStorage.getItem(key);
            },
            isExtensionUrl: (url) => url.startsWith(browser.runtime.getURL('/')),
        }),
        createConfigCountIncrementHandler((delta, operationId) => (
            mutations.run(() => incrementConfigCount(delta, operationId))
        )),
        createConfigHistoryHandler((action, version) => (
            mutations.run(() => applyConfigHistoryAction(action, version))
        )),
        persistence,
        createConfigPersistenceBatchHandler(persistence),
    ] as Array<BackgroundMessageHandler<TContext>>;
}

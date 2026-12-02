/**
 * @file src/app/background/messageRuntimeTypes.ts
 * 文件职责：集中声明后台消息装配使用的共享上下文与启动选项。
 * 主要内容：组合配置持久化与全文翻译状态 handler 的来源上下文。
 * 模块边界：仅包含类型，不注册监听器、不读取浏览器全局。
 */
import type {ConfigPersistenceContext} from './handlers/configPersistence';
import type {FullPageBackgroundContext} from './handlers/fullPageTranslationState';
import type {TabTranslationStateStore} from './tabTranslationState';
import type {BrowserCapabilities} from '@/src/platform/browser/capabilities';

export type BackgroundRuntimeContext = ConfigPersistenceContext & FullPageBackgroundContext;

export interface BackgroundMessageRuntimeOptions {
    tabTranslationStates: TabTranslationStateStore;
    onFullPageStateChanged(tabId: number): void;
    capabilities?: BrowserCapabilities;
}

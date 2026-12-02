/**
 * @file src/app/background/contextMenuActions.ts
 * 文件职责：执行右键菜单点击后的实际动作，把菜单语义翻译成发往顶层文档的全文翻译消息。
 * 主要内容：转发整页翻译/恢复原文请求并回收全文翻译状态。
 * 模块边界：本文件只负责动作执行，不创建菜单、不计算标题、不缓存标签页状态。
 */
import type {ContextMenuActionId} from '@/src/core/context-menu/domain';
import type {FullPageStateResponse} from './tabTranslationQuery';
import type {ContextMenuFailureReason} from '@/src/core/context-menu/feedback';

export interface ContextMenuClickInfo {
    readonly menuItemId?: unknown;
    readonly srcUrl?: string;
    readonly frameId?: number;
    readonly frameUrl?: string;
    readonly pageUrl?: string;
    readonly selectionText?: string;
}

export interface ContextMenuClickTab {
    readonly id?: number;
    readonly url?: string;
    readonly title?: string;
}

/** 点击结果：翻译类动作回传新的全文翻译状态。 */
export interface ContextMenuActionResult {
    readonly handled: boolean;
    readonly isTranslated?: boolean;
    readonly isSiteDisabled?: boolean;
    readonly reason?: ContextMenuFailureReason;
}

/** 执行一次菜单动作；isTranslated 表示页面在动作之后的全文翻译状态，未知时返回 undefined。 */
export async function runContextMenuAction(
    action: ContextMenuActionId,
    tabId: number,
    _info: ContextMenuClickInfo,
    _tab: ContextMenuClickTab,
    wasTranslated: boolean,
): Promise<ContextMenuActionResult> {
    if (action !== 'translatePage') return {handled: false};
    const response = await browser.tabs.sendMessage(tabId, {
        type: 'contextMenuTranslate',
        action: wasTranslated ? 'restore' : 'fullPage',
    }, {frameId: 0}) as FullPageStateResponse | undefined;
    if (response?.status !== 'success') return {handled: false};
    return {
        handled: true,
        isTranslated: typeof response.isTranslated === 'boolean' ? response.isTranslated : !wasTranslated,
    };
}

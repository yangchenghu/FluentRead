/**
 * @file src/app/content/readerFeatures.ts
 * 文件职责：为内容脚本组装全文翻译进度面板的静态功能定义。
 * 主要内容：在总开关开启且进度面板启用时挂载 TranslationProgressPanel。
 * 模块边界：仅声明注册表输入；启停和挂载所有权由注册表负责。
 */
import type {ContentScriptContext} from 'wxt/utils/content-script-context';
import type {Config} from '@/src/core/config/model';
import type {ContentFeatureDefinition} from './featureRegistry';
import {
    mountTranslationProgressPanel,
    unmountTranslationProgressPanel,
} from './features';

export function createReaderContentFeatures(ctx: ContentScriptContext, config: Config): ContentFeatureDefinition[] {
    return [
        {
            id: 'translation-progress-panel',
            isEnabled: () => config.on && config.translationProgressPanelEnabled === true,
            mount: () => mountTranslationProgressPanel(ctx),
            unmount: unmountTranslationProgressPanel,
            isMounted: () => Boolean(document.getElementById('fluent-read-translation-status-container')),
        },
    ];
}

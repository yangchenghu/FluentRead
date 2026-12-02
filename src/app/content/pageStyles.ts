/**
 * @file src/app/content/pageStyles.ts
 * 文件职责：为当前顶层文档安装公共翻译样式，并让用户的译文外观微调随页面样式一起生效与移除。
 * 主要内容：合并双语译文与页面状态样式，按需为开放 ShadowRoot 安装同一份公共样式。
 * 模块边界：仅绑定内联 CSS、配置订阅与文档生命周期，不发现候选、不挂载 UI。
 */
import type {ContentScriptContext} from 'wxt/utils/content-script-context';
import {config, subscribeConfig} from '@/src/services/config/store';
import translationDisplayStyles from '@/src/ui/styles/translation-display.css?inline';
import pageStyles from './page.css?inline';
import {syncTranslationAppearanceStyles} from './translationAppearance';
import {buildTranslationAppearanceCss} from '@/src/core/config/translationAppearance';
import {subscribeTranslationStyleRoots} from '@/src/features/full-page-translation/content/public';

export function installPageStyles(ctx: ContentScriptContext): () => void {
    const existing = document.getElementById('fluent-read-page-styles');
    if (existing) return () => undefined;
    const style = document.createElement('style');
    style.id = 'fluent-read-page-styles';
    style.textContent = `${translationDisplayStyles}\n${pageStyles}`;
    (document.head ?? document.documentElement).appendChild(style);
    let shadowStyles = new WeakMap<ShadowRoot, HTMLStyleElement>();
    const liveStyles = new Set<WeakRef<HTMLStyleElement>>();
    let styleSweep: Iterator<WeakRef<HTMLStyleElement>> | undefined;
    let appearanceCss = buildTranslationAppearanceCss(config.translationAppearance);
    let shadowCss = `${style.textContent}\n${appearanceCss}`;
    const unsubscribeRoots = subscribeTranslationStyleRoots(root => {
        if (root.ownerDocument !== style.ownerDocument) return;
        let shadowStyle = shadowStyles.get(root);
        if (!shadowStyle) {
            styleSweep ??= liveStyles.values();
            for (let count = 0; count < 16; count++) {
                const step = styleSweep.next();
                if (step.done) {styleSweep = undefined; break;}
                if (!step.value.deref()) liveStyles.delete(step.value);
            }
            shadowStyle = root.ownerDocument.createElement('style');
            shadowStyle.id = 'fluent-read-shadow-translation-styles';
            shadowStyle.setAttribute('data-fr-translation-owned', 'true');
            shadowStyles.set(root, shadowStyle);
            liveStyles.add(new WeakRef(shadowStyle));
        }
        if (shadowStyle.textContent !== shadowCss) shadowStyle.textContent = shadowCss;
        if (shadowStyle.parentNode !== root) root.appendChild(shadowStyle);
    });
    syncTranslationAppearanceStyles(document, config.translationAppearance);
    const unsubscribe = subscribeConfig((nextConfig) => {
        syncTranslationAppearanceStyles(document, nextConfig.translationAppearance);
        const nextAppearanceCss = buildTranslationAppearanceCss(nextConfig.translationAppearance);
        if (nextAppearanceCss === appearanceCss) return;
        appearanceCss = nextAppearanceCss;
        shadowCss = `${style.textContent}\n${appearanceCss}`;
        liveStyles.forEach(reference => {
            const shadowStyle = reference.deref();
            if (shadowStyle) shadowStyle.textContent = shadowCss;
            else liveStyles.delete(reference);
        });
    });
    let removed = false;
    let detachInvalidation: (() => void) | undefined;
    const remove = () => {
        if (removed) return;
        removed = true;
        detachInvalidation?.();
        detachInvalidation = undefined;
        unsubscribe();
        unsubscribeRoots();
        liveStyles.forEach(reference => reference.deref()?.remove());
        liveStyles.clear();
        styleSweep = undefined;
        shadowStyles = new WeakMap();
        style.remove();
        syncTranslationAppearanceStyles(document, null);
    };
    const detach = ctx.onInvalidated(remove);
    if (typeof detach === 'function') {
        if (removed) detach();
        else detachInvalidation = detach;
    }
    return remove;
}

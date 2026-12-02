/**
 * @file tests/readerContentFeatures.test.ts
 * 文件职责：验证精简版内容脚本只注册全文翻译进度面板。
 * 主要内容：核对功能 id、总开关/进度开关与挂载所有权。
 * 模块边界：只测试 registry 绑定，不挂载真实 Shadow UI。
 */
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {ContentScriptContext} from 'wxt/utils/content-script-context';
import {Config} from '@/src/core/config/model';
import {createReaderContentFeatures} from '@/src/app/content/readerFeatures';

const mocks = vi.hoisted(() => ({
    mountTranslationProgressPanel: vi.fn(),
    unmountTranslationProgressPanel: vi.fn(),
}));
vi.mock('@/src/app/content/features', () => mocks);
afterEach(() => {vi.unstubAllGlobals(); vi.resetAllMocks();});

describe('reading UI registry bindings', () => {
    const ctx = {} as ContentScriptContext;
    function preferences() {
        return Object.assign(new Config(), {
            on: true, translationProgressPanelEnabled: true,
        });
    }

    it('keeps only the full-page progress panel', () => {
        const features = createReaderContentFeatures(ctx, preferences());
        expect(features.map(({id}) => id)).toEqual(['translation-progress-panel']);
        const runtime = {ctx, signal: new AbortController().signal, isCurrent: () => true};
        features.forEach(feature => {feature.mount(runtime); feature.unmount?.();});
        expect(mocks.mountTranslationProgressPanel).toHaveBeenCalledWith(ctx);
        expect(mocks.unmountTranslationProgressPanel).toHaveBeenCalledOnce();
        const getElementById = vi.fn(() => ({}));
        vi.stubGlobal('document', {getElementById});
        expect(features.map(feature => feature.isMounted?.())).toEqual([true]);
        expect(getElementById.mock.calls).toEqual([['fluent-read-translation-status-container']]);
    });

    it('reads current config whenever the registry reconciles', () => {
        const config = preferences();
        const features = createReaderContentFeatures(ctx, config);
        expect(features.map(feature => feature.isEnabled())).toEqual([true]);
        config.on = false;
        expect(features.map(feature => feature.isEnabled())).toEqual([false]);
        Object.assign(config, {on: true, translationProgressPanelEnabled: false});
        expect(features.map(feature => feature.isEnabled())).toEqual([false]);
    });
});

/**
 * @file tests/popupGlossaryPanel.test.ts
 * 文件职责：执行 Popup 专有名词面板真实 SFC 的开关、词条编辑、自动保存、删除与返回。
 * 主要内容：用 Vue 官方编译器与 Linkedom renderer 验证启用、空译法保留原文、防抖写入单一术语库，以及设置页打开/关闭专有名词面板。
 * 模块边界：配置存储为受控端口；不把 Linkedom 当作真实浏览器布局或扩展 Popup 视口验收。
 */
import {afterEach, describe, expect, it, vi} from 'vitest';
import * as Vue from 'vue';
import {parseHTML} from 'linkedom';
import {compileVueInlineFixture} from './helpers/compiledVueFixture';
import './helpers/vueDomFixture';
import * as personal from '@/src/core/glossary/personal';
import * as glossary from '@/src/core/glossary';

const panelFile = 'src/app/popup/PopupGlossaryPanel.vue';
const appFile = 'src/app/popup/PopupApp.vue';
const panelCompiled = compileVueInlineFixture(panelFile, {id: 'popup-glossary-panel'});
const appCompiled = compileVueInlineFixture(appFile, {id: 'popup-glossary-app'});
let app: Vue.App | undefined;

afterEach(() => {
    try { app?.unmount(); } catch { /* mount 失败时实例可能尚未挂载 */ }
    app = undefined;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

function createRenderer(document: Document) {
    const handlers = new WeakMap<Element, Map<string, EventListener>>();
    return Vue.createRenderer<Node, Element>({
        createElement: (tag) => Vue.markRaw(document.createElement(tag)),
        createText: (value) => document.createTextNode(value),
        createComment: (value) => document.createComment(value),
        insert: (node, parent, anchor) => { parent.insertBefore(node, anchor ?? null); },
        remove: (node) => { node.parentNode?.removeChild(node); },
        setText: (node, text) => { node.nodeValue = text; },
        setElementText: (node, text) => { node.textContent = text; },
        parentNode: (node) => node.parentNode as Element | null,
        nextSibling: (node) => node.nextSibling,
        patchProp(element, key, previous, value) {
            if (/^on[A-Z]/.test(key)) {
                const name = key.slice(2).toLowerCase();
                const registered = handlers.get(element) || new Map<string, EventListener>();
                handlers.set(element, registered);
                const old = registered.get(name);
                if (old) element.removeEventListener(name, old);
                registered.delete(name);
                if (value) {
                    const callback: EventListener = (event) => value(event);
                    registered.set(name, callback);
                    element.addEventListener(name, callback);
                }
            } else if (key === 'value') {
                const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set
                    ?? Object.getOwnPropertyDescriptor(element, 'value')?.set;
                if (setter) setter.call(element, value == null ? '' : String(value));
                else if (value != null && value !== false) element.setAttribute('value', String(value));
            } else if (value == null || value === false && key === 'disabled') {
                element.removeAttribute(key);
            } else {
                element.setAttribute(key, String(value));
            }
        },
    });
}

function mountPanel(initial?: {glossaryEnabled?: boolean; glossaryLibraries?: unknown[]}) {
    vi.useFakeTimers();
    const dom = parseHTML('<html><body></body></html>');
    const document = dom.document;
    const window = Object.assign(new EventTarget(), {document, addEventListener: EventTarget.prototype.addEventListener,
        removeEventListener: EventTarget.prototype.removeEventListener});
    vi.stubGlobal('window', window);
    vi.stubGlobal('document', document);
    vi.stubGlobal('browser', {runtime: {sendMessage: vi.fn(async () => ({success: true}))}});
    const config = {
        glossaryEnabled: initial?.glossaryEnabled === true,
        glossaryLibraries: initial?.glossaryLibraries ?? [],
    };
    const requestConfigPatch = vi.fn(async (patch: Record<string, unknown>) => {
        Object.assign(config, patch);
        publish();
    });
    let publish = () => {};
    const stop = vi.fn();
    const closed = vi.fn();
    const exports: {default?: Vue.Component} = {};
    new Function('require', 'exports', panelCompiled.code)((id: string) => {
        if (id === 'vue') return Vue;
        if (id === '@/src/services/config/store') return {
            config, requestConfigPatch,
            subscribeConfig: (listener: () => void) => { publish = listener; return stop; },
        };
        if (id === '@/src/core/glossary') return glossary;
        if (id === '@/src/core/glossary/personal') return personal;
        if (id === '@/src/ui/i18n') return {useUiI18n: () => ({t: (key: string, params?: Record<string, unknown>) =>
            params ? `${key}:${JSON.stringify(params)}` : key})};
        throw new Error(`Unexpected glossary panel import: ${id}`);
    }, exports);
    const renderer = createRenderer(document);
    const current = renderer.createApp({
        setup: () => () => Vue.h(exports.default!, {onClose: closed}),
    });
    const errors = vi.fn();
    current.config.errorHandler = errors;
    app = current;
    current.mount(document.body);
    return {
        document, window, config, requestConfigPatch, errors, stop, closed,
        async advance(ms = 0) {
            if (ms) await vi.advanceTimersByTimeAsync(ms);
            await Vue.nextTick();
            expect(errors).not.toHaveBeenCalled();
        },
        click(selector: string) {
            const node = document.querySelector(selector);
            expect(node).not.toBeNull();
            node!.dispatchEvent(new dom.window.Event('click', {bubbles: true}));
        },
        type(selector: string, value: string) {
            const input = document.querySelector<HTMLInputElement>(selector);
            expect(input).not.toBeNull();
            input!.value = value;
            input!.dispatchEvent(new dom.window.Event('input', {bubbles: true}));
        },
        unmount() { current.unmount(); app = undefined; },
    };
}

describe('Popup 专有名词设置面板', () => {
    it('开启开关并保存空译法词条，保留原文配置', async () => {
        const fixture = mountPanel();
        await fixture.advance();
        expect(fixture.document.querySelector('.popup-glossary-intro')?.textContent).toBe('popup.glossary.intro');
        fixture.click('.popup-switch');
        await fixture.advance();
        expect(fixture.requestConfigPatch).toHaveBeenCalledWith(
            expect.objectContaining({glossaryEnabled: true, glossaryLibraries: []}),
            expect.any(Function),
        );
        fixture.type('.popup-glossary-fields input', 'Claude');
        await fixture.advance(400);
        const patch = fixture.requestConfigPatch.mock.calls.at(-1)?.[0] as {glossaryEnabled: boolean; glossaryLibraries: Array<{
            id: string; entries: Array<{source: string; target: string}>;
        }>};
        expect(patch.glossaryEnabled).toBe(true);
        expect(patch.glossaryLibraries[0]).toMatchObject({
            id: personal.PERSONAL_GLOSSARY_LIBRARY_ID,
            entries: [expect.objectContaining({source: 'Claude', target: ''})],
        });
    });

    it('删除词条立即保存，Escape 关闭面板并在卸载时释放监听', async () => {
        const fixture = mountPanel({
            glossaryEnabled: true,
            glossaryLibraries: personal.writeSimpleGlossaryLibraries([{source: 'Claude', target: ''}, {source: 'API', target: '接口'}]),
        });
        await fixture.advance();
        expect(fixture.document.querySelectorAll('.popup-glossary-delete')).toHaveLength(3);
        fixture.click('.popup-glossary-delete');
        await fixture.advance();
        const patch = fixture.requestConfigPatch.mock.calls.at(-1)?.[0] as {glossaryLibraries: Array<{entries: Array<{source: string}>}>};
        expect(patch.glossaryLibraries[0]?.entries.map((entry) => entry.source)).toEqual(['API']);
        const escape = new Event('keydown');
        Object.defineProperty(escape, 'key', {value: 'Escape'});
        fixture.window.dispatchEvent(escape);
        await fixture.advance();
        expect(fixture.closed).toHaveBeenCalledTimes(1);
        fixture.click('.popup-glossary-back');
        await fixture.advance();
        expect(fixture.closed).toHaveBeenCalledTimes(2);
        fixture.unmount();
        expect(fixture.stop).toHaveBeenCalled();
    });

    it('卸载时立即写出尚未到达防抖窗口的词条', async () => {
        const fixture = mountPanel();
        await fixture.advance();
        fixture.type('.popup-glossary-fields input', 'Claude');
        await fixture.advance();
        expect(fixture.requestConfigPatch.mock.calls.every((call) => {
            const patch = call[0] as {glossaryLibraries?: unknown[]};
            return !patch.glossaryLibraries?.length;
        })).toBe(true);
        fixture.unmount();
        await Vue.nextTick();
        const patch = fixture.requestConfigPatch.mock.calls.at(-1)?.[0] as {glossaryEnabled: boolean; glossaryLibraries: Array<{
            entries: Array<{source: string; target: string}>;
        }>};
        expect(patch.glossaryEnabled).toBe(true);
        expect(patch.glossaryLibraries[0]?.entries).toEqual([
            expect.objectContaining({source: 'Claude', target: ''}),
        ]);
    });
});

describe('设置页打开专有名词面板', () => {
    it('点击入口打开面板，关闭后回到设置，且不含总开关和翻译按钮', async () => {
        const dom = parseHTML('<html><body></body></html>');
        const document = dom.document;
        const window = Object.assign(new EventTarget(), {
            document, close: vi.fn(),
            addEventListener: EventTarget.prototype.addEventListener,
            removeEventListener: EventTarget.prototype.removeEventListener,
            requestAnimationFrame: (callback: FrameRequestCallback) => { callback(0); return 1; },
        });
        vi.stubGlobal('window', window);
        vi.stubGlobal('document', document);
        vi.stubGlobal('browser', {
            runtime: {sendMessage: vi.fn(async () => ({success: true}))},
        });
        const config = {to: 'zh-Hans', service: 'google', display: 0, glossaryEnabled: true,
            glossaryLibraries: personal.writeSimpleGlossaryLibraries([{source: 'Claude', target: ''}])};
        const exports: {default?: Vue.Component} = {};
        new Function('require', 'exports', appCompiled.code)((id: string) => {
            if (id === 'vue') return Vue;
            if (id === '@/src/services/config/store') return {config, requestConfigPatch: vi.fn(), subscribeConfig: () => () => {}};
            if (id === '@/src/core/glossary/personal') return personal;
            if (id === '@/src/core/language/catalog') return {translationLanguageOptions: [{value: 'zh-Hans', label: '中文'}]};
            if (id === '@/src/ui/i18n') return {useUiI18n: () => ({t: (key: string, params?: Record<string, unknown>) =>
                params ? `${key}:${JSON.stringify(params)}` : key})};
            if (id.endsWith('PopupGlossaryPanel.vue')) return Vue.defineComponent({
                emits: ['close'],
                setup(_, {emit}) {
                    return () => Vue.h('button', {class: 'glossary-panel-stub', onClick: () => emit('close')}, 'panel');
                },
            });
            throw new Error(`Unexpected popup app import: ${id}`);
        }, exports);
        const renderer = createRenderer(document);
        const current = renderer.createApp(exports.default!);
        const errors = vi.fn();
        current.config.errorHandler = errors;
        app = current;
        current.mount(document.body);
        await Vue.nextTick();
        expect(errors).not.toHaveBeenCalled();
        expect(document.querySelector('input[type="checkbox"]')).toBeNull();
        expect(document.querySelector('.popup-action')).toBeNull();
        expect(document.querySelector('.popup-hint')?.textContent).toBe('popup.settings.hint');
        const labels = [...document.querySelectorAll('.popup-row span')].map((node) => node.textContent);
        expect(labels).toEqual(['popup.sourceLanguage', 'popup.targetLanguage', 'popup.translationService', 'popup.displayMode']);
        expect(document.querySelector('.popup-glossary-open')?.textContent).toContain('popup.glossary.title');
        expect(document.querySelector('.popup-glossary-open')?.textContent).toContain('glossary.entryCount');
        expect(document.querySelectorAll('select')).toHaveLength(2);
        expect(document.querySelectorAll('.popup-segmented')).toHaveLength(2);
        expect(document.querySelectorAll('.popup-segmented input[type="radio"]')).toHaveLength(4);
        document.querySelector('.popup-glossary-open')!.dispatchEvent(new dom.window.Event('click', {bubbles: true}));
        await Vue.nextTick();
        expect(document.querySelector('.glossary-panel-stub')).not.toBeNull();
        expect(document.querySelector('.popup-row')).toBeNull();
        document.querySelector('.glossary-panel-stub')!.dispatchEvent(new dom.window.Event('click', {bubbles: true}));
        await Vue.nextTick();
        expect(document.querySelector('.glossary-panel-stub')).toBeNull();
        expect(document.querySelector('.popup-glossary-open')).not.toBeNull();
    });
});

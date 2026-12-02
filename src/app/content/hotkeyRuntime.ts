/**
 * @file src/app/content/hotkeyRuntime.ts
 * 文件职责：在宿主页面接管全文翻译快捷键，并按配置与站点禁用状态切换翻译/恢复。
 * 主要内容：复用 core 记录组合键，将全文手势绑定主键/code 与配置的悬浮球快捷键身份（现为全文翻译快捷键）。
 * 模块边界：这里判定并分派手势，不实现翻译请求或 UI 挂载；具体动作由全文翻译公共函数完成。
 */
import {config} from '@/src/services/config/store';
import {isTypingKeystroke} from '@/src/shared/dom/editingTarget';
import {
    addPressedHotkeyEventKey,
    canonicalizeHotkey,
    deletePressedHotkeyEventKey,
    normalizeHotkeyEventKey,
    parseHotkey,
    resolveConfiguredHotkey,
} from '@/src/core/hotkey';
import {
    autoTranslateEnglishPage,
    isFullPageTranslationActive,
    restoreOriginalContent,
} from '@/src/features/full-page-translation/public';

export interface ContentHotkeyRuntime {installFloatingBallHotkey(signal: AbortSignal): () => void}

/** 为单个 document 创建隔离的键盘状态，避免页面失效后残留按键组合。 */
export function createContentHotkeyRuntime(isSiteDisabled: () => boolean,
    options: {toggleFullPage?: () => void} = {}): ContentHotkeyRuntime {
    const toggleFullPageTranslation = options.toggleFullPage ?? (() => {
        if (isFullPageTranslationActive()) restoreOriginalContent();
        else autoTranslateEnglishPage();
    });

    const installFloatingBallHotkey = (signal: AbortSignal): (() => void) => {
        const hotkeysPressed = new Set<string>();
        const hotkeyByCode = new Map<string, string>();
        const resetKeyboardGesture = () => { hotkeysPressed.clear(); hotkeyByCode.clear(); };
        const configuredParts = (): string[] => {
            const parsed = parseHotkey(resolveConfiguredHotkey(config.floatingBallHotkey, config.customFloatingBallHotkey));
            if (!parsed.isValid) return [];
            return [...parsed.modifiers.map((key) => key === 'ctrl' ? 'control' : key), parsed.key];
        };
        const shortcutIdentity = (): string => {
            const resolved = resolveConfiguredHotkey(config.floatingBallHotkey, config.customFloatingBallHotkey);
            return !resolved || resolved === 'none' ? '' : canonicalizeHotkey(resolved) || resolved;
        };
        const discardUnavailableGesture = (event: KeyboardEvent): boolean => {
            if (!config.on || isSiteDisabled()
                || event.metaKey || normalizeHotkeyEventKey(event) === 'meta') {
                resetKeyboardGesture();
                return true;
            }
            return false;
        };

        document.addEventListener('keydown', (event) => {
            if (!event.isTrusted) return;
            if (discardUnavailableGesture(event) || event.repeat) return;
            if (isTypingKeystroke(event, document) || !shortcutIdentity()) {
                resetKeyboardGesture();
                return;
            }
            if (event.altKey) hotkeysPressed.add('alt');
            if (event.ctrlKey) hotkeysPressed.add('control');
            if (event.shiftKey) hotkeysPressed.add('shift');
            addPressedHotkeyEventKey(event, hotkeysPressed, hotkeyByCode);
            const parts = configuredParts();
            if (parts.length === 0
                || !parts.every((key) => hotkeysPressed.has(key))
                || parts.length !== hotkeysPressed.size) {
                return;
            }
            event.preventDefault();
            event.stopPropagation();
            toggleFullPageTranslation();
        }, {signal, capture: true});

        document.addEventListener('keyup', (event) => {
            if (!event.isTrusted) return;
            if (discardUnavailableGesture(event)) return;
            deletePressedHotkeyEventKey(event, hotkeysPressed, hotkeyByCode);
            if (!event.altKey) hotkeysPressed.delete('alt');
            if (!event.ctrlKey) hotkeysPressed.delete('control');
            if (!event.shiftKey) hotkeysPressed.delete('shift');
        }, {signal, capture: true});

        document.addEventListener('fluentread-route-change', resetKeyboardGesture, {signal});
        window.addEventListener('blur', resetKeyboardGesture, {signal});
        signal.addEventListener('abort', resetKeyboardGesture, {once: true});
        return resetKeyboardGesture;
    };

    return {installFloatingBallHotkey};
}

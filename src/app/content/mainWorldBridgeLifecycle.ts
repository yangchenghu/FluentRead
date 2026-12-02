/**
 * @file src/app/content/mainWorldBridgeLifecycle.ts
 * 文件职责：通过 DOM CustomEvent 跨越扩展 isolated world 与页面 MAIN world，启停 Shadow API 宿主桥。
 * 主要内容：根据 enabled 向给定 EventTarget 派发 shadow bridge 的 enable/dispose 事件。
 * 模块边界：本文件不注入 MAIN-world 脚本、不修改宿主 prototype；实际桥接实现属于 platform/shadow-ui。
 */
import {
    SHADOW_BRIDGE_DISPOSE_EVENT,
    SHADOW_BRIDGE_ENABLE_EVENT,
} from '@/src/platform/shadow-ui/pageBridgeCore';

export interface MainWorldBridgeEventTarget {
    dispatchEvent(event: Event): unknown;
}

/** 以 DOM 事件跨越 isolated/MAIN world，切换 Shadow API bridge。 */
export function setMainWorldBridgesEnabled(target: MainWorldBridgeEventTarget, enabled: boolean): void {
    const eventName = enabled ? SHADOW_BRIDGE_ENABLE_EVENT : SHADOW_BRIDGE_DISPOSE_EVENT;
    target.dispatchEvent(new CustomEvent(eventName));
}

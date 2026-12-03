/**
 * @file src/features/full-page-translation/content/hostLayoutOscillation.ts
 * 文件职责：识别宿主脚本因译文撑高容器而陷入的布局振荡（例如按侧栏宽度缩放 logo：出现滚动条→变窄→缩小→滚动条消失→变宽→放大），为 runtime 提供撤回译文的熔断信号与作用范围。
 * 主要内容：按元素在短窗口内统计 style 写入次数与不同取值，高频写入但只在少数几个值间循环即判定为振荡，达到阈值即报告并重新计数；并从振荡元素向上寻找最近的滚动容器作为撤回范围。
 * 模块边界：只读取传入的 mutation 旧值、时钟与计算样式，不写 DOM、不持有翻译状态、不发起请求；撤回译文、熔断发现和会话清理由 runtime 负责。
 */

/** 窗口内至少这么多次 style 写入才视为高频；正常交互和过渡远低于此频率。 */
const OSCILLATION_MIN_WRITES = 10;
/** 振荡只在少数几个状态间往返（含宿主分两步写入产生的中间态）；动画会产生大量不同值。 */
const OSCILLATION_MAX_DISTINCT_VALUES = 4;
const OSCILLATION_WINDOW_MS = 1_500;
/** 向上寻找滚动容器的最大层数，避免把熔断范围扩大到整页。 */
const OSCILLATION_SCOPE_MAX_DEPTH = 8;

interface OscillationWindow {
    startedAt: number;
    writes: number;
    values: Set<string>;
}

export interface HostLayoutOscillationDetector {
    /** 记录一次宿主 style 写入；窗口内判定为振荡时返回 true 并重新开窗，是否已处理由调用方按范围去重。 */
    record(element: Element, oldValue: string | null): boolean;
}

export function createHostLayoutOscillationDetector(now: () => number): HostLayoutOscillationDetector {
    const windows = new WeakMap<Element, OscillationWindow>();
    return {
        record(element, oldValue) {
            const at = now();
            let current = windows.get(element);
            if (!current || at - current.startedAt > OSCILLATION_WINDOW_MS) {
                current = {startedAt: at, writes: 0, values: new Set()};
                windows.set(element, current);
            }
            current.writes += 1;
            current.values.add(oldValue ?? '');
            if (current.values.size > OSCILLATION_MAX_DISTINCT_VALUES) {
                // 取值发散说明是动画或持续变化，重新开窗避免误判。
                windows.delete(element);
                return false;
            }
            if (current.writes < OSCILLATION_MIN_WRITES) return false;
            windows.delete(element);
            return true;
        },
    };
}

/** 振荡通常由同一滚动容器内的内容高度触发；找不到时退回直接父级，不扩大到文档表面。 */
export function resolveHostLayoutOscillationScope(element: Element): Element | null {
    const doc = element.ownerDocument;
    const view = doc?.defaultView;
    let current = element.parentElement;
    let depth = 0;
    while (current && current !== doc.body && current !== doc.documentElement && depth < OSCILLATION_SCOPE_MAX_DEPTH) {
        try {
            const overflowY = view?.getComputedStyle(current).overflowY ?? '';
            if (overflowY === 'auto' || overflowY === 'scroll') return current;
        } catch {
            // 计算样式不可用时继续向上，最终退回直接父级。
        }
        current = current.parentElement;
        depth += 1;
    }
    const parent = element.parentElement;
    return parent && parent !== doc.body && parent !== doc.documentElement ? parent : null;
}

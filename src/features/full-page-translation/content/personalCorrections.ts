/**
 * @file src/features/full-page-translation/content/personalCorrections.ts
 * 文件职责：为全文翻译保留个人校订端口的空实现，精简版不再接入校订记忆。
 * 主要内容：查询始终返回未命中，刷新与监听为空操作，避免切断现有翻译渲染调用点。
 * 模块边界：不持久化阅读历史、不改变请求队列、不把个人结果写入供应商缓存。
 */
import type {TranslationState} from './state';

export interface CorrectionQuery {
    source: string;
    sourceLanguage: string;
    targetLanguage: string;
    context: string;
    materialId: string;
}
export interface PersonalCorrectionSnapshot {
    query: CorrectionQuery;
    recordId?: string;
    recordRevision?: number;
    translation?: string;
    baseline?: readonly string[];
    enableGeneration?: number;
    discourseLanguageKey?: string;
}
export interface PersonalCorrectionPair extends CorrectionQuery {
    translation: string;
    apply(translation: string, recordId?: string): boolean;
    isCurrent(): boolean;
}

export function isPersonalCorrectionEnabled(): boolean {return false;}
export function readPersonalCorrectionContext(_node: HTMLElement): string {return '';}
export async function lookupPersonalCorrection(_node?: HTMLElement, _source?: string, _sourceLanguage?: string,
    _targetLanguage?: string, _signal?: AbortSignal): Promise<PersonalCorrectionSnapshot | undefined> {return undefined;}
export async function personalCorrectionIsCurrent(_snapshot?: PersonalCorrectionSnapshot, _node?: HTMLElement): Promise<boolean> {return true;}
export function registerPersonalCorrectionResult(_node: HTMLElement, _state: TranslationState, _snapshot?: PersonalCorrectionSnapshot): void {}
export function readPersonalCorrectionPair(): PersonalCorrectionPair | undefined {return undefined;}
export function listVisiblePersonalCorrectionPairs(): PersonalCorrectionPair[] {return [];}
export async function refreshVisiblePersonalCorrections(): Promise<void> {}
export function watchPersonalCorrectionContext(): () => void {return () => undefined;}
export function disableVisiblePersonalCorrections(): void {}

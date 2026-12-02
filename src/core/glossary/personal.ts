/**
 * @file src/core/glossary/personal.ts
 * 文件职责：把精简 Popup 的专有名词列表映射到单一本地术语库，复用既有术语库配置契约。
 * 主要内容：读取全部词库中的词条作为简单列表；保存时收敛为 id=personal 的单一词库，空译法表示保留原文。
 * 模块边界：纯数据转换，不读取存储、不发起翻译请求，也不渲染界面。
 */
import {normalizeGlossaryLibraries, type GlossaryEntry, type GlossaryLibrary} from './model';

export const PERSONAL_GLOSSARY_LIBRARY_ID = 'personal';
export const PERSONAL_GLOSSARY_LIBRARY_NAME = '专有名词';

/** 精简面板把所有词库展平为一张列表，保存时再收敛回单一词库。 */
export function readSimpleGlossaryEntries(libraries: readonly GlossaryLibrary[] | undefined): GlossaryEntry[] {
    return (libraries ?? []).flatMap((library) => library.entries);
}

export function countSimpleGlossaryEntries(libraries: readonly GlossaryLibrary[] | undefined): number {
    return readSimpleGlossaryEntries(libraries).length;
}

export function writeSimpleGlossaryLibraries(
    drafts: readonly {id?: string; source: string; target: string; caseSensitive?: boolean}[],
): GlossaryLibrary[] {
    const libraries = normalizeGlossaryLibraries([{
        id: PERSONAL_GLOSSARY_LIBRARY_ID,
        name: PERSONAL_GLOSSARY_LIBRARY_NAME,
        enabled: true,
        sourceLanguage: '',
        targetLanguage: '',
        domains: [],
        entries: drafts.map((draft) => ({
            id: draft.id,
            source: draft.source,
            target: draft.target,
            caseSensitive: draft.caseSensitive === true,
        })),
    }]);
    return libraries[0]?.entries.length ? libraries : [];
}

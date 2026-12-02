/**
 * @file tests/glossaryPersonal.test.ts
 * 文件职责：验证精简 Popup 专有名词列表与单一本地术语库之间的纯数据映射。
 * 主要内容：展平读取、空译法保留原文、保存时收敛为 personal 词库，并丢弃空原词与其它词库元数据。
 * 模块边界：只覆盖 src/core/glossary/personal.ts 的同步转换，不挂载 Vue 或发起翻译请求。
 */
import {describe, expect, it} from 'vitest';
import {
    PERSONAL_GLOSSARY_LIBRARY_ID, PERSONAL_GLOSSARY_LIBRARY_NAME, countSimpleGlossaryEntries,
    readSimpleGlossaryEntries, writeSimpleGlossaryLibraries, type GlossaryLibrary,
} from '@/src/core/glossary';

const library = (overrides: Partial<GlossaryLibrary> = {}): GlossaryLibrary => ({
    id: 'legacy', name: '旧词库', enabled: true, sourceLanguage: 'en', targetLanguage: 'zh-hans',
    domains: ['example.com'], entries: [
        {id: 'term-claude', source: 'Claude', target: '', caseSensitive: false},
        {id: 'term-api', source: 'API', target: '接口', caseSensitive: true},
    ], ...overrides,
});

describe('精简专有名词列表', () => {
    it('把多个词库的词条展平为一张列表，并统计有效条数', () => {
        const libraries = [library(), library({id: 'second', entries: [{id: 'term-sdk', source: 'SDK', target: '', caseSensitive: false}]})];
        expect(readSimpleGlossaryEntries(libraries).map(({source, target}) => ({source, target}))).toEqual([
            {source: 'Claude', target: ''}, {source: 'API', target: '接口'}, {source: 'SDK', target: ''},
        ]);
        expect(countSimpleGlossaryEntries(libraries)).toBe(3);
        expect(readSimpleGlossaryEntries(undefined)).toEqual([]);
        expect(countSimpleGlossaryEntries([])).toBe(0);
    });

    it('保存时收敛为单一 personal 词库，空译法表示保留原文', () => {
        expect(writeSimpleGlossaryLibraries([
            {id: 'term-claude', source: 'Claude', target: ''},
            {source: '  FluentRead  ', target: '流畅阅读'},
            {source: '   ', target: '忽略'},
        ])).toEqual([{
            id: PERSONAL_GLOSSARY_LIBRARY_ID, name: PERSONAL_GLOSSARY_LIBRARY_NAME, enabled: true,
            sourceLanguage: '', targetLanguage: '', domains: [], entries: [
                {id: 'term-claude', source: 'Claude', target: '', caseSensitive: false},
                {id: 'term-1', source: 'FluentRead', target: '流畅阅读', caseSensitive: false},
            ],
        }]);
        expect(writeSimpleGlossaryLibraries([{source: '', target: '无原词'}])).toEqual([]);
    });

    it('保存后不再保留其它词库的语言、网站范围或停用状态', () => {
        const saved = writeSimpleGlossaryLibraries(readSimpleGlossaryEntries([library({enabled: false})]));
        expect(saved).toHaveLength(1);
        expect(saved[0]).toMatchObject({
            id: PERSONAL_GLOSSARY_LIBRARY_ID, enabled: true, sourceLanguage: '', targetLanguage: '', domains: [],
        });
        expect(saved[0]?.entries.map(({source, target, caseSensitive}) => ({source, target, caseSensitive}))).toEqual([
            {source: 'Claude', target: '', caseSensitive: false},
            {source: 'API', target: '接口', caseSensitive: true},
        ]);
    });
});

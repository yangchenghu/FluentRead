/**
 * @file src/services/translation/context/readableExtractor.ts
 *
 * 文件职责：按需加载完整网页正文提取器（Defuddle 与结构化 Markdown 转换器），供单元测试与开发模式验证 AI 上下文路径。
 * 主要内容：复用单次动态导入 Promise 并在失败后重置缓存，允许后续调用重试加载；生产 content/background 由构建期别名换成空实现，且本函数在 PROD 下直接返回 null，避免把提取栈打进扩展产物。
 * 模块边界：只负责模块动态加载边界，不读取页面 DOM、不清洗敏感属性，也不直接构造翻译上下文。
 */

export interface ReadablePageExtractor {
    Defuddle: typeof import('defuddle')['default'];
    createReadablePageMarkdown: typeof import('./markdown')['createReadablePageMarkdown'];
}

let extractorPromise: Promise<ReadablePageExtractor> | null = null;

export function loadReadablePageExtractor(): Promise<ReadablePageExtractor | null> {
    // 精简版生产包只保留 Google / 微软全文翻译，不把 AI 正文提取栈打进扩展脚本。
    if (import.meta.env.PROD) return Promise.resolve(null);
    if (extractorPromise) return extractorPromise;
    const pending = Promise.all([import('defuddle'), import('./markdown')])
        .then(([{default: Defuddle}, {createReadablePageMarkdown}]) => ({Defuddle, createReadablePageMarkdown}));
    const wrapped = pending.catch((error) => {
        // 已创建的模块加载 Promise 在结算前不可替换。
        extractorPromise = null;
        throw error;
    });
    extractorPromise = wrapped;
    return extractorPromise;
}

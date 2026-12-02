/**
 * @file src/services/translation/context/subframeReadableExtractor.ts
 *
 * 文件职责：生产扩展入口的轻量正文提取器空实现，避免把 Defuddle、Turndown 与 MathML-to-LaTeX 打进 content/background。
 * 主要内容：loadReadablePageExtractor 立即返回 null，browser 适配器走已有清洗正文回退；单元测试仍直接导入完整 readableExtractor。
 * 模块边界：只提供与完整提取器相同的加载函数签名，不读取 DOM、不转换 Markdown、不引入第三方解析器。
 */

export function loadReadablePageExtractor(): Promise<null> {
    return Promise.resolve(null);
}

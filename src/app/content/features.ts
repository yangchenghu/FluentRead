/**
 * @file src/app/content/features.ts
 * 文件职责：定义 content composition root 可使用的全文翻译公共面。
 * 主要内容：汇总全文翻译控制、进度面板挂载与会话状态查询，让 runtime 只依赖经过审核的 public 契约。
 * 模块边界：该 barrel 不创建实例、不执行翻译，也不越过 public.ts 读取 feature 内部实现。
 */
export {
    autoTranslateEnglishPage,
    invalidateFullPageTranslationSessionCache,
    isFullPageTranslationActive,
    getTranslationToolbarStatus,
    getFullPageTranslationDiagnostic,
    getFullPageTranslationDocumentToken,
    readFullPageUnchangedCompletion,
    getFullPageTranslationFrameState,
    resetFullPageTranslationRouteState,
    createPageTranslationDisplayModeSync,
    restoreOriginalContent,
} from '@/src/features/full-page-translation/public';
export {
    mountTranslationProgressPanel,
    unmountTranslationProgressPanel,
} from '@/src/features/full-page-translation/ui/public';

/**
 * @file src/app/background/maintenanceRuntime.ts
 * 文件职责：把浏览器运行时能力接入后台维护任务，安装翻译缓存清理生命周期。
 * 主要内容：检测到 alarms API 后注册每日翻译缓存清理任务，避免无闹钟宿主空转。
 * 模块边界：本文件是后台组合层，不实现缓存清理策略，也不读写翻译结果。
 */
import {installTranslationCacheCleanup} from './cacheCleanup';

/** 把浏览器 alarm 适配到可独立测试的后台维护任务。 */
export function installBackgroundMaintenance(): void {
    const alarms = (browser as unknown as {alarms?: {onAlarm?: {addListener?: unknown}}}).alarms;
    if (alarms?.onAlarm) installTranslationCacheCleanup();
}

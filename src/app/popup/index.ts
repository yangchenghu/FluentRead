/**
 * @file src/app/popup/index.ts
 * 文件职责：连接 Popup HTML 的启动反馈与配置就绪后的应用组装入口，保证精简菜单在配置水合完成前不绘制业务界面。
 * 主要内容：先加载 popup 样式并创建启动反馈，再动态导入挂载模块；失败时把启动反馈切到可重试状态。
 * 模块边界：未经配置就绪不导入 PopupApp 或页面动作，不读写翻译缓存。
 */
import './popup.css';
import {createPopupStartupFeedback} from './startupFeedback';

export async function mountPopupApp(selector: string): Promise<void> {
  const feedback = createPopupStartupFeedback(selector);
  try {
    const {mountPreparedPopupApp} = await import('./mount');
    await mountPreparedPopupApp(selector);
    feedback.dispose();
  } catch {feedback.fail();}
}

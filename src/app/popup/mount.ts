/**
 * @file src/app/popup/mount.ts
 * 文件职责：在轻量启动入口唤醒后台后，读取配置并创建 Popup Vue 应用。
 * 主要内容：配置 Promise 结束后确认水合未被阻止，再挂载精简主菜单。
 * 模块边界：本文件不保存配置、不发送翻译请求；业务交互由 PopupApp 完成。
 */
import {createApp} from 'vue';
import {createUiI18nPlugin} from '@/src/ui/i18n'
import {config, configReady, getConfigHydrationStatus} from '@/src/services/config/store'
import {prepareUiLanguageBundleForBoot} from '@/src/platform/i18n/uiLanguageBundles'

/** Popup 的唯一组装入口：配置就绪后才创建界面，避免默认布局先绘制。 */
export async function mountPreparedPopupApp(selector: string): Promise<void> {
  let exited = false;
  let mounted = false;
  const releaseContainer = () => { exited = true; };
  try {
    await configReady;
    if (exited) return;
    if (getConfigHydrationStatus() !== 'ready') throw new Error('Popup configuration is not ready');
    await prepareUiLanguageBundleForBoot(config.uiLanguage);
    if (exited) return;
    const {default: App} = await import('./PopupApp.vue');
    if (exited) return;
    if (getConfigHydrationStatus() !== 'ready') throw new Error('Popup configuration is not ready');
    const app = createApp(App)
    app.use(createUiI18nPlugin({documentRoot: document.body, documentTitleKey: 'metadata.popupTitle'}))
    app.onUnmount(releaseContainer);
    app.mount(selector)
    mounted = true;
  } finally {
    if (!mounted) releaseContainer();
  }
}

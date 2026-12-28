/**
 * @file src/core/i18n/messages/popupSettings.ts
 * 文件职责：提供精简版设置页的八语言静态目录，说明工具栏点击翻译与右键打开本页，并提供翻译服务配置字段的标签与提示。
 * 主要内容：聚合 popup-settings 目录下的简体中文、繁体中文与其余六语文案，分别导出中文常量与按 UiLanguage 索引的只读映射。
 * 模块边界：仅封装静态界面文案，不读写配置、不发起翻译请求。
 */
import type {UiLanguage} from '../types';
import chinese from './popup-settings/zh-CN.json';
import traditionalChinese from './popup-settings/zh-TW.json';
import english from './popup-settings/en-US.json';
import japanese from './popup-settings/ja-JP.json';
import korean from './popup-settings/ko-KR.json';
import french from './popup-settings/fr-FR.json';
import russian from './popup-settings/ru-RU.json';
import spanish from './popup-settings/es-ES.json';

export const popupSettingsChineseMessages = chinese;
export const popupSettingsMessages: Readonly<Record<UiLanguage, Readonly<Record<string, string>>>> = {
    'zh-CN': chinese,
    'zh-TW': traditionalChinese,
    'en-US': english,
    'ja-JP': japanese,
    'ko-KR': korean,
    'fr-FR': french,
    'ru-RU': russian,
    'es-ES': spanish,
};

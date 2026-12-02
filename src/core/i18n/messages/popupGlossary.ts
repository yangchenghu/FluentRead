/**
 * @file src/core/i18n/messages/popupGlossary.ts
 * 文件职责：提供精简版 Popup 专有名词设置面板的八语言静态目录。
 * 主要内容：聚合 popup-glossary 目录下的简体中文、繁体中文与其余六语 JSON 文案，分别导出中文常量与按 UiLanguage 索引的只读映射。
 * 模块边界：仅封装静态界面文案，不读写术语库配置、不发起翻译请求。
 */
import type {UiLanguage} from '../types';
import chinese from './popup-glossary/zh-CN.json';
import traditionalChinese from './popup-glossary/zh-TW.json';
import english from './popup-glossary/en-US.json';
import japanese from './popup-glossary/ja-JP.json';
import korean from './popup-glossary/ko-KR.json';
import french from './popup-glossary/fr-FR.json';
import russian from './popup-glossary/ru-RU.json';
import spanish from './popup-glossary/es-ES.json';

export const popupGlossaryChineseMessages = chinese;
export const popupGlossaryMessages: Readonly<Record<UiLanguage, Readonly<Record<string, string>>>> = {
    'zh-CN': chinese,
    'zh-TW': traditionalChinese,
    'en-US': english,
    'ja-JP': japanese,
    'ko-KR': korean,
    'fr-FR': french,
    'ru-RU': russian,
    'es-ES': spanish,
};

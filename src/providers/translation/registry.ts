/**
 * @file src/providers/translation/registry.ts
 *
 * 文件职责：集中登记翻译服务标识到 provider 函数的映射，是 background 路由查找适配器的唯一目录。
 * 主要内容：精简版只登记免费 Google 与免费微软两个服务。
 * 模块边界：本文件位于 provider 适配层，只把统一翻译请求转换为外部服务协议。
 */

import {services} from "@/src/core/config/catalog";
import microsoft from "./microsoft";
import google from "./google";

import type {TranslationProviderRegistry, TranslationProviderResult} from '@/src/services/translation/types';

export const translationProviderRegistry: TranslationProviderRegistry<TranslationProviderResult> = {
    [services.google]: google,
    [services.microsoft]: microsoft,
};

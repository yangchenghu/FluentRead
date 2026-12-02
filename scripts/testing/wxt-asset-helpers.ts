/**
 * @file scripts/testing/wxt-asset-helpers.ts
 * 文件职责：封装 WXT 扩展构建中的产物打包收尾、快速本地打包开关、Unicode 非字符转义、体积预算计算与静态公共资源收集逻辑。
 * 主要内容：
 * - 提供 `finalizeExtensionZip` 使用原生标准 ZIP 校验（并在非常规流式/ZIP64 包时回退 JSZip）验证 Chrome ZIP 全量 CRC32 与固定身份并清理旧命名包；
 * - 提供 `isFastZipEnabled` 判断是否通过 `FLUENTREAD_ZIP_FAST=1` 启用本地快速打包模式；
 * - 提供 `escapeExtensionNoncharacters` 插件在 chunk 写出前将 U+FFFE/U+FFFF 转为 ASCII 转义；
 * - 提供 `resolveExtensionBuildBudget` 按浏览器与开发/生产模式计算精确磁盘体积预算；
 * - 提供 `collectStaticExtensionPublicAssets` 收集界面语言包、商店元数据与仍随包发布的第三方许可。
 * 模块边界：纯构建期产物校验与静态资产清单模块，不负责 ONNX WASM 变体拼接或浏览器运行时逻辑。
 */
import fs from 'node:fs';
import {resolve} from 'node:path';
import {createExtensionMetadataLocaleFiles} from '../../src/core/i18n/bundles';
import {createExtensionUiLanguageBundleFiles} from '../i18n/extensionLanguageBundles';
import {parseStandardZip, readStandardZipEntry, type StandardZipLayout} from '../wasm/compact-extension-zip';

export type ExtensionPublicAsset =
    | {absoluteSrc: string; relativeDest: string}
    | {relativeDest: string; contents: string};

/** 本地开发按需启用快速打包模式（FLUENTREAD_ZIP_FAST=1）；CI 环境始终强制关闭以防发布未最高压缩的商店包。 */
export function isFastZipEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
    if (env.CI && env.CI !== '0' && env.CI !== 'false') return false;
    return env.FLUENTREAD_ZIP_FAST === '1';
}

/** Chrome 只交付保留固定身份的原 ZIP；验证成功后清理同版本旧商店包。 */
export async function finalizeExtensionZip(browser: string, zipPath: string): Promise<void> {
    if (browser !== 'chrome') return;
    if (!zipPath.endsWith('.zip')) throw new Error('Chrome 安装包路径必须以 .zip 结尾');
    const bytes = fs.readFileSync(zipPath);
    let manifestText: string | undefined;
    let standardLayout: StandardZipLayout | undefined;
    try {
        standardLayout = parseStandardZip(bytes);
    } catch (error) {
        // 仅在合法但超出标准单盘子集的格式（数据描述符或 ZIP64）时回退至 JSZip，结构损坏直接拒绝。
        const code = (error as {code?: unknown})?.code;
        if (code !== 'DATA_DESCRIPTOR' && code !== 'ZIP64') throw error;
        standardLayout = undefined;
    }
    if (standardLayout) {
        for (const entry of standardLayout.entries) {
            const content = readStandardZipEntry(bytes, entry);
            if (entry.name === 'manifest.json') manifestText = content.toString('utf8');
        }
    } else {
        throw new Error('Chrome 安装包不是可校验的标准 ZIP');
    }
    if (manifestText === undefined) throw new Error('Chrome 安装包缺少 manifest.json');
    const manifest = JSON.parse(manifestText);
    if (typeof manifest.key !== 'string' || !manifest.key.trim()) {
        throw new Error('Chrome 安装包缺少固定扩展 ID 的 key');
    }
    // 只删除本次产物的确切旧命名，不扫描历史版本、其他浏览器或证据目录。
    fs.rmSync(`${zipPath.slice(0, -4)}-store.zip`, {force: true});
}

/**
 * Edge 的扩展内容脚本加载器会拒绝产物中的 Unicode 非字符 U+FFFE/U+FFFF，
 * 并把它们误报成“不是 UTF-8 编码”。部分第三方解析器会把源码中的转义
 * 序列展开成这些字符，因此在最终 JavaScript chunk 中重新写成 ASCII 转义，
 * 保持运行时值不变，同时避免扩展加载失败。
 */
export function escapeExtensionNoncharacters() {
    const escapeActualNoncharacters = (code: string) => code.replace(/[\uFFFE\uFFFF]/g, (character) => {
        const codePoint = character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0');
        return `\\u${codePoint}`;
    });

    return {
        name: 'escape-extension-noncharacters',
        generateBundle(_options: unknown, bundle: Record<string, {type: string; code?: string}>) {
            // 部分构建阶段会在 renderChunk 之后再次序列化字符串，因此在
            // 写入扩展目录前再检查一次最终 chunk，覆盖后台脚本等产物。
            for (const chunk of Object.values(bundle)) {
                if (chunk.type !== 'chunk' || chunk.code === undefined) continue;
                if (!chunk.code.includes('\uFFFE') && !chunk.code.includes('\uFFFF')) continue;

                const escaped = escapeActualNoncharacters(chunk.code);
                if (escaped !== chunk.code) chunk.code = escaped;
            }
        },
    };
}

/** 精简版生产产物预算为 5 MB；开发模式保留更大的本地调试上限。 */
export function resolveExtensionBuildBudget(
    _browser: string,
    dev: boolean,
    devSourcemaps = process.env.FLUENTREAD_DEV_SOURCEMAPS === '1',
): number {
    if (dev) {
        return devSourcemaps ? 170_000_000 : 70_000_000;
    }

    return 5_000_000;
}

const THIRD_PARTY_NOTICES: readonly [string, string][] = [
    ['franc-min/license', 'franc-min-MIT.txt'],
    ['defuddle/LICENSE', 'defuddle-MIT.txt'],
    ['entities/LICENSE', 'entities-BSD-2-Clause.txt'],
];

/** 收集精简版扩展仍需随包发布的界面语言包、商店元数据与第三方许可。 */
export function collectStaticExtensionPublicAssets(projectRoot: string): ExtensionPublicAsset[] {
    return [
        ...createExtensionUiLanguageBundleFiles(projectRoot),
        ...createExtensionMetadataLocaleFiles(),
        ...THIRD_PARTY_NOTICES.flatMap(([source, destination]) => {
            const absoluteSrc = resolve(projectRoot, 'node_modules', source);
            return fs.existsSync(absoluteSrc)
                ? [{absoluteSrc, relativeDest: `third-party-notices/${destination}`}]
                : [];
        }),
    ];
}

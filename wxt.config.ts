import fs from 'fs';
import {resolve} from 'path';
import vue from '@vitejs/plugin-vue';
import type {PluginOption} from 'vite';
import {defineConfig, type ConfigEnv, type UserManifest} from 'wxt';
import {createDeepLXRuntimeBuildPlugin} from './scripts/testing/deeplx-runtime-build';
import {defuddleEntityBuildPlugin} from './scripts/testing/defuddle-entity-build';
import {extensionCspBuildPlugin} from './scripts/testing/extension-csp-build';
import {checkExtensionSize} from './scripts/testing/extension-size-budget';
import {francRuntimeBuildPlugin} from './scripts/testing/franc-runtime-build';
import {
    configureSafariBackgroundPage,
    configureStableContentUiResources,
    createChromiumManifest,
    createExtensionWebAccessibleResources,
    createFirefoxManifest,
    createSafariBackgroundPage,
    EXTENSION_HOST_PERMISSIONS,
    resolveOnnxWasmVariant,
} from './scripts/testing/wxt-manifest-helpers';
import {
    aiSdkGatewayStubBuildPlugin,
    attachRolldownTransformFilters,
    configureExtensionUiChunks,
    configureSharedContentScriptBuild,
    extendRemoteConfigBuildConfig,
    extendScopedChineseCatalogBuildConfig,
    extendSubframePageContextBuildConfig,
    extendSubframeSiteCatalogBuildConfig,
    extendSubframeSiteRulesBuildConfig,
    groupContentScriptRuntimes,
    groupModuleWorkers,
    pruneEntrypointVitePlugins,
    remoteConfigStorageBuildPlugin,
    sharedContentScriptBuildPlugin,
    subframePageContextBuildPlugin,
    subframeSiteCatalogBuildPlugin,
    subframeSiteRulesBuildPlugin,
} from './scripts/testing/wxt-vite-helpers';
import {
    collectStaticExtensionPublicAssets,
    escapeExtensionNoncharacters,
    finalizeExtensionZip,
    isFastZipEnabled,
    resolveExtensionBuildBudget,
} from './scripts/testing/wxt-asset-helpers';
import {GOOGLE_DRIVE_EXTENSION_PUBLIC_KEY} from './src/platform/google-drive/constants';

export {
    resolveOnnxWasmVariant,
    createSafariBackgroundPage,
    configureSafariBackgroundPage,
    configureStableContentUiResources,
    finalizeExtensionZip,
    isFastZipEnabled,
    aiSdkGatewayStubBuildPlugin,
    remoteConfigStorageBuildPlugin,
    extendRemoteConfigBuildConfig,
    subframePageContextBuildPlugin,
    extendSubframePageContextBuildConfig,
    subframeSiteCatalogBuildPlugin,
    extendSubframeSiteCatalogBuildConfig,
    subframeSiteRulesBuildPlugin,
    extendSubframeSiteRulesBuildConfig,
    extendScopedChineseCatalogBuildConfig,
    pruneEntrypointVitePlugins,
    attachRolldownTransformFilters,
    groupModuleWorkers,
    groupContentScriptRuntimes,
    sharedContentScriptBuildPlugin,
    configureSharedContentScriptBuild,
    configureExtensionUiChunks,
};

const packageJson = JSON.parse(fs.readFileSync(resolve(__dirname, 'package.json'), 'utf-8'));
const firefoxRunnerBinary = process.env.FLUENTREAD_FIREFOX_RUNNER_BINARY;
const firefoxRunnerProfile = process.env.FLUENTREAD_FIREFOX_RUNNER_PROFILE;
const firefoxRunnerStartUrl = process.env.FLUENTREAD_FIREFOX_RUNNER_START_URL;

/** 精简版清单：全文翻译所需的存储、右键菜单、闹钟与主机权限。 */
export function createExtensionManifest(
    env: Pick<ConfigEnv, 'browser' | 'manifestVersion'>,
): UserManifest {
    return {
        name: '__MSG_extensionName__',
        description: '__MSG_extensionDescription__',
        default_locale: 'en',
        permissions: [
            'storage',
            'unlimitedStorage',
            'alarms',
            'contextMenus',
        ],
        content_security_policy: {
            extension_pages: "script-src 'self'; object-src 'self';",
        },
        host_permissions: [...EXTENSION_HOST_PERMISSIONS],
        web_accessible_resources: createExtensionWebAccessibleResources(env),
        ...createChromiumManifest(env),
        ...createFirefoxManifest(env),
        ...(env.browser === 'chrome' ? {key: GOOGLE_DRIVE_EXTENSION_PUBLIC_KEY} : {}),
    } as UserManifest;
}

let cachedBuildStaticSetup: {plugins: PluginOption[]} | undefined;

function getBuildStaticSetup() {
    if (!cachedBuildStaticSetup) {
        cachedBuildStaticSetup = {
            plugins: [
                createDeepLXRuntimeBuildPlugin(__dirname),
                extensionCspBuildPlugin(),
                defuddleEntityBuildPlugin(),
                francRuntimeBuildPlugin(),
                escapeExtensionNoncharacters(),
            ],
        };
    }
    return cachedBuildStaticSetup;
}

// WXT 配置参考：https://wxt.dev/api/config.html
export default defineConfig({
    modules: ['@wxt-dev/webextension-polyfill'],
    webExt: {
        disabled: process.env.FLUENTREAD_DISABLE_BROWSER_RUNNER === '1',
        binaries: firefoxRunnerBinary ? {firefox: firefoxRunnerBinary} : undefined,
        firefoxProfile: firefoxRunnerProfile || undefined,
        startUrls: [firefoxRunnerStartUrl || 'about:blank'],
        firefoxPref: {
            'browser.aboutwelcome.enabled': false,
            'browser.aboutwelcome.screens': '',
            'browser.startup.homepage_override.mstone': 'ignore',
            'browser.startup.homepage_override.buildID': 'ignore',
            'startup.homepage_override_url': 'about:blank',
            'startup.homepage_override_nimbus_disable_wnp': true,
            'browser.messaging-system.whatsNewPanel.enabled': false,
            'browser.startup.homepage': 'about:blank',
            'startup.homepage_welcome_url': 'about:blank',
            'startup.homepage_welcome_url.additional': '',
            'trailhead.firstrun.didSeeAboutWelcome': true,
            'trailhead.firstrun.branches': 'nofirstrun-exp',
            'browser.shell.checkDefaultBrowser': false,
        },
    },
    imports: {
        addons: {
            vueTemplate: false,
        },
    },
    vite: (env) => {
        const isProductionBuild = env.command === 'build' && env.mode === 'production';
        const browserTargets: Readonly<Record<string, string>> = {chrome: 'chrome120', edge: 'edge120', firefox: 'firefox140'};
        const staticSetup = getBuildStaticSetup();
        return {
            plugins: [...staticSetup.plugins, vue()],
            build: {
                reportCompressedSize: false,
                target: browserTargets[env.browser] ?? ['es2020', 'edge120', 'firefox140', 'chrome120'],
                ...(isProductionBuild ? {rolldownOptions: {output: {minify: {mangle: true, compress: {dropConsole: true, dropDebugger: true}}}}} : {}),
                ...(env.command === 'serve' ? {sourcemap: process.env.FLUENTREAD_DEV_SOURCEMAPS === '1' ? 'inline' as const : false} : {}),
            },
            define: {
                'process.env.VUE_APP_VERSION': JSON.stringify(packageJson.version),
            },
        };
    },
    manifest: createExtensionManifest,
    zip: {
        name: 'fluent-read',
        compressionLevel: isFastZipEnabled() ? 1 : 9,
        includeSources: [
            '.nvmrc', 'LICENSE', 'README.md', 'PRIVACY.md', 'package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'tsconfig.json', 'wxt.config.ts',
            'entrypoints/**', 'src/**', 'public/**', 'scripts/**',
        ],
        excludeSources: [
            'coverage/**',
            'scripts/run-*.cjs',
            'scripts/run-*.mjs',
            'scripts/site-translation/**',
            'scripts/quality/**',
            'scripts/testing/image-format-fixtures/**',
            'scripts/testing/run-*.cjs',
            'scripts/testing/evidence/**',
            '**/.DS_Store',
        ],
    },
    hooks: {
        'build:manifestGenerated': (wxt, manifest) => {
            configureStableContentUiResources(wxt.config, manifest);
            delete manifest.side_panel;
        },
        'zip:extension:done': async (wxt, zipPath) => {
            await finalizeExtensionZip(wxt.config.browser, zipPath);
        },
        'build:done': async (wxt) => {
            const maxBytes = resolveExtensionBuildBudget(wxt.config.browser, wxt.config.command === 'serve');
            await checkExtensionSize(wxt.config.outDir, maxBytes);
        },
        'entrypoints:grouped': (_wxt, groups) => {
            groupContentScriptRuntimes(groups);
        },
        'vite:build:extendConfig': (entrypoints, viteConfig) => {
            extendRemoteConfigBuildConfig(entrypoints, viteConfig as {plugins?: unknown[]});
            extendSubframePageContextBuildConfig(entrypoints, viteConfig as {plugins?: unknown[]});
            extendScopedChineseCatalogBuildConfig(entrypoints, viteConfig as {plugins?: unknown[]});
            pruneEntrypointVitePlugins(entrypoints, viteConfig as {plugins?: unknown[]});
            attachRolldownTransformFilters(viteConfig as {plugins?: unknown[]});
            configureSharedContentScriptBuild(entrypoints, viteConfig);
            configureExtensionUiChunks(entrypoints, viteConfig);
        },
        'build:publicAssets': (_wxt, files) => {
            files.push(...collectStaticExtensionPublicAssets(__dirname));
        },
    },
});

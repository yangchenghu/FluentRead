<!--
 @file src/app/popup/PopupServiceSettings.vue
 文件职责：在精简版弹窗中选择翻译服务，并按所选服务显示密钥、地域、模型与接口地址等必填配置。
 主要内容：按服务目录的机器翻译、云服务厂商与 AI 分组生成下拉选项，过滤精简版不可用与用户停用的服务；字段由服务能力集合派生，文本框在失焦或回车时提交，避免逐字写入配置。
 模块边界：组件只派生表单并通过 patch 事件交给父组件持久化；不发起连接测试，不管理多 Key 轮询、自定义请求头等高级选项。
-->
<template>
  <div class="popup-row">
    <span>{{ t('popup.translationService') }}</span>
    <div class="popup-select">
      <select :value="service" :disabled="busy" @change="emitPatch({service: ($event.target as HTMLSelectElement).value})">
        <option v-if="!serviceListed" :value="service">{{ service }}</option>
        <optgroup v-for="group in serviceGroups" :key="group.label" :label="group.label">
          <option v-for="item in group.items" :key="item.value" :value="item.value">{{ item.label }}</option>
        </optgroup>
      </select>
    </div>
    <small v-if="serviceDescription" class="popup-service-note">{{ serviceDescription }}</small>
  </div>

  <div v-if="fields.length" class="popup-row popup-service-fields">
    <label v-for="field in fields" :key="field.id">
      <span>{{ field.label }}</span>
      <div v-if="field.kind === 'select'" class="popup-select">
        <select :value="field.value" :disabled="busy" @change="commit(field, ($event.target as HTMLSelectElement).value)">
          <option v-for="item in field.options" :key="item.value" :value="item.value">{{ item.label }}</option>
        </select>
      </div>
      <input
        v-else
        :type="field.kind"
        :value="field.value"
        :placeholder="field.placeholder"
        :disabled="busy"
        autocomplete="off"
        spellcheck="false"
        @change="commit(field, ($event.target as HTMLInputElement).value)"
      />
    </label>
  </div>
</template>

<script setup lang="ts">
import {computed, onMounted, onUnmounted, ref} from 'vue';
import {
  cloudRegionOptions,
  customModelString,
  defaultModels,
  getCloudCredentialLabels,
  getDefaultCloudRegion,
  models,
  options,
  services,
  servicesType,
  slimUnsupportedServices,
} from '@/src/core/config/catalog';
import {getServiceApiKeyRows} from '@/src/core/config/apiKeys';
import {DEFAULT_OLLAMA_ENDPOINT} from '@/src/core/config/constants';
import {DEFAULT_NEW_API_URL} from '@/src/core/config/model/interactionDefaults';
import {config, subscribeConfig} from '@/src/services/config/store';
import {useUiI18n} from '@/src/ui/i18n';

interface ServiceField {
  id: string;
  label: string;
  kind: 'text' | 'password' | 'select';
  value: string;
  placeholder?: string;
  options?: ReadonlyArray<{value: string; label: string}>;
  patch: (value: string) => Record<string, unknown>;
}

defineProps<{busy: boolean}>();
const emit = defineEmits<{patch: [patch: Record<string, unknown>]}>();
const {t, translateLegacy} = useUiI18n();

// config 是普通对象；订阅版本号让派生值在配置写回后重新计算。
const configVersion = ref(0);
let unsubscribe: (() => void) | undefined;
onMounted(() => { unsubscribe = subscribeConfig(() => { configVersion.value += 1; }); });
onUnmounted(() => { unsubscribe?.(); });

const GROUP_HEADERS = new Set(['machine', 'cloud', 'ai']);

const service = computed(() => {
  void configVersion.value;
  return config.service;
});

const serviceGroups = computed(() => {
  void configVersion.value;
  const disabled = new Set(config.disabledTranslationServices);
  const groups: Array<{label: string; items: Array<{value: string; label: string}>}> = [];
  for (const item of options.services) {
    if (GROUP_HEADERS.has(item.value)) {
      groups.push({label: translateLegacy(item.label), items: []});
      continue;
    }
    if (slimUnsupportedServices.has(item.value) || disabled.has(item.value)) continue;
    groups[groups.length - 1]?.items.push({value: item.value, label: translateLegacy(item.label)});
  }
  return groups.filter(group => group.items.length > 0);
});

const serviceListed = computed(() => serviceGroups.value.some(group => group.items.some(item => item.value === service.value)));

const serviceDescription = computed(() => {
  const description = options.services.find(item => item.value === service.value)?.description;
  return description ? translateLegacy(description) : '';
});

function mappingPatch(field: 'secret' | 'serviceRegion' | 'model' | 'customModel' | 'proxy', key: string, value: string): Record<string, unknown> {
  return {[field]: {...config[field], [key]: value}};
}

function tokenField(current: string, label: string): ServiceField {
  // 只替换首个 Key，保留上游配置里已有的其余轮询 Key。
  const rows = getServiceApiKeyRows(config, current);
  return {
    id: 'token', label: translateLegacy(label), kind: 'password', value: rows[0] ?? '',
    patch: (value) => {
      const next = [...rows];
      if (value) next[0] = value; else next.shift();
      return {apiKeys: {...config.apiKeys, [current]: next}};
    },
  };
}

function textField(id: string, label: string, value: string, patch: ServiceField['patch'], placeholder = '', kind: ServiceField['kind'] = 'text'): ServiceField {
  return {id, label, kind, value, placeholder, patch};
}

const fields = computed<ServiceField[]>(() => {
  void configVersion.value;
  const current = service.value;
  const result: ServiceField[] = [];
  const endpointLabel = t('popup.service.endpoint');

  if (servicesType.isTencent(current)) {
    result.push(
      textField('tencentSecretId', 'Secret ID', config.tencentSecretId, value => ({tencentSecretId: value}), '', 'password'),
      textField('tencentSecretKey', 'Secret Key', config.tencentSecretKey, value => ({tencentSecretKey: value}), '', 'password'),
    );
  }
  if (servicesType.isYoudao(current)) {
    result.push(
      textField('youdaoAppKey', 'App Key', config.youdaoAppKey, value => ({youdaoAppKey: value}), '', 'password'),
      textField('youdaoAppSecret', 'App Secret', config.youdaoAppSecret, value => ({youdaoAppSecret: value}), '', 'password'),
    );
  }
  if (current === services.deepL) {
    result.push({
      id: 'deeplApiPlan', label: t('popup.service.deeplPlan'), kind: 'select', value: config.deeplApiPlan,
      options: [{value: 'free', label: 'DeepL API Free'}, {value: 'pro', label: 'DeepL API Pro'}],
      patch: value => ({deeplApiPlan: value}),
    });
  }
  if (current === services.deeplx) {
    result.push(textField('deeplx', endpointLabel, config.deeplx, value => ({deeplx: value}), t('popup.service.deeplxPlaceholder')));
  }
  if (current === services.myMemory) {
    result.push(textField('myMemoryEmail', t('popup.service.myMemoryEmail'), config.myMemoryEmail, value => ({myMemoryEmail: value}), t('popup.service.myMemoryEmailPlaceholder')));
  }
  if (current === services.ollama) {
    result.push(textField('ollamaEndpoint', endpointLabel, config.proxy[current] ?? '', value => mappingPatch('proxy', current, value), DEFAULT_OLLAMA_ENDPOINT));
  }
  if (servicesType.isNewApi(current)) {
    result.push(textField('newApiUrl', endpointLabel, config.newApiUrl, value => ({newApiUrl: value}), DEFAULT_NEW_API_URL));
  }
  if (servicesType.isAzureOpenai(current)) {
    result.push(textField('azureOpenaiEndpoint', endpointLabel, config.azureOpenaiEndpoint, value => ({azureOpenaiEndpoint: value}), 'https://your-resource.openai.azure.com'));
  }
  if (current === services.custom) {
    result.push(textField('custom', endpointLabel, config.custom, value => ({custom: value}), DEFAULT_OLLAMA_ENDPOINT));
  }

  // 凭据与地域名称来自服务目录，沿用目录文案的旧版翻译表。
  if (servicesType.isUseToken(current)) {
    result.push(tokenField(current, getCloudCredentialLabels(current).token));
  }
  const secretLabel = getCloudCredentialLabels(current).secret;
  if (servicesType.isUseSecret(current) && secretLabel) {
    result.push(textField('secret', translateLegacy(secretLabel), config.secret[current] ?? '', value => mappingPatch('secret', current, value), '', 'password'));
  }
  if (servicesType.isUseRegion(current) && cloudRegionOptions[current]?.length) {
    result.push({
      id: 'serviceRegion', label: t('popup.service.region'), kind: 'select',
      value: config.serviceRegion[current] || getDefaultCloudRegion(current),
      options: cloudRegionOptions[current].map(item => ({value: item.value, label: translateLegacy(item.label)})),
      patch: value => mappingPatch('serviceRegion', current, value),
    });
  }
  const modelOptions = models.get(current) ?? [];
  if (servicesType.isUseModel(current) && modelOptions.length) {
    const selected = config.model[current] || defaultModels.get(current) || '';
    result.push({
      id: 'model', label: t('popup.service.model'), kind: 'select', value: selected,
      options: modelOptions.map(model => ({value: model, label: model === customModelString ? t('popup.service.customModel') : model})),
      patch: value => mappingPatch('model', current, value),
    });
    if (selected === customModelString) {
      result.push(textField('customModel', t('popup.service.customModel'), config.customModel[current] ?? '', value => mappingPatch('customModel', current, value), t('popup.service.customModelPlaceholder')));
    }
  }
  return result;
});

function emitPatch(patch: Record<string, unknown>): void {
  emit('patch', patch);
}

function commit(field: ServiceField, raw: string): void {
  const value = field.kind === 'select' ? raw : raw.trim();
  if (value === field.value) return;
  emitPatch(field.patch(value));
}
</script>

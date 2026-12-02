/**
 * @file entrypoints/popup/main.ts
 * 文件职责：启动精简版设置页的 Vue 应用。
 * 主要内容：把 #app 容器交给 mountPopupApp，呈现目标语言、翻译服务、显示模式和专有名词。
 * 模块边界：入口不访问标签页或配置存储，设置页负责组合所需的浏览器与业务端口。
 */
import {mountPopupApp} from '@/src/app/popup';

mountPopupApp('#app');

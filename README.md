# dynamic-report-ui

动态报表平台前台子应用，作为无纸化病案系统的独立报表子应用接入。

- Vue 3
- Vue Router 4
- Vuex 4
- Element Plus
- Vite

## Scripts

```bash
npm install
npm run dev
npm run build:prod
```

默认开发端口：`8110`。

主应用通过 iframe `postMessage` 注入上下文：

- `token`
- `user`
- `org`
- `permissions`

生产环境权限数组为空时默认不展示受控菜单和按钮；开发环境可通过
`VITE_APP_PERMISSION_EMPTY_ALLOW=true` 便于独立调试。

## 运行约定

- 报表后端 API 默认路径：`/report`
- 生产网关路径：`/prod-api/report/**`
- 独立访问无 token 时跳转到 `/login`
- 主系统嵌入时通过 `postMessage` 注入 token、机构、权限；子应用只接收同源或 `VITE_APP_TRUSTED_HOST_ORIGINS` 配置来源
- 生产嵌入不通过 URL 传 token；URL token 仅作为独立调试兜底，读取后会自动清理地址栏敏感参数

## 当前能力

- 数据源、数据集、模板、拖拽设计器、报表查询、发布、知识库、查询审计、AI 元数据配置。
- 设计器支持指标卡、明细表格、柱状图、折线图、饼图、文本组件。
- 查询条件支持输入框、日期、日期范围、下拉单选/多选。
- 查询运行态按发布布局渲染，指标卡使用后端 `SUMMARY`，图表使用后端 `AGGREGATE`，表格使用 `DETAIL`。

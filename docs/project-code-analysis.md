# 动态报表前端项目代码全盘分析

生成时间：2026-06-04

分析范围：

- 前端子应用：`D:\git\report`
- 关联后端模块：`D:\git\base-cloud\base-modules\base-report`
- 附件日志：发布模板时知识库文档唯一键冲突

## 1. 项目定位

`dynamic-report-ui` 是动态报表平台前端子应用，负责报表平台的管理端、设计器、运行态查询页、AI 元数据配置、知识库同步与查询审计等功能。

它既可以独立运行，也可以被主系统嵌入。入口代码支持：

- URL 参数传入 `token/access_token` 作为独立调试兜底。
- `postMessage` 接收宿主发送的 `REPORT_HOST_CONTEXT`。
- qiankun 风格的 `bootstrap/mount/unmount` 生命周期。
- 使用 `VITE_APP_TRUSTED_HOST_ORIGINS` 控制可信宿主来源。

主要技术栈：

- Vue 3.5
- Vite 6
- Vue Router 4
- Vuex 4
- Element Plus 2.9
- ECharts 5.4
- Axios 0.28

## 2. 目录结构

```text
src/
  api/
    auth.js              登录、验证码、用户信息、SSO
    report.js            动态报表全部业务接口
  layout/
    index.vue            平台侧边栏与主体布局
  router/
    index.js             静态路由、权限守卫、内链兼容
  store/
    index.js             token、用户、组织、权限、宿主上下文
  styles/
    index.scss           全局样式
  utils/
    permission.js        权限判断
    request.js           Axios 实例、token 注入、错误处理
  views/
    dashboard/           工作台概览
    datasource/          数据源管理
    dataset/             数据集管理
    template/            模板基础管理
    designer/            拖拽设计器，核心复杂模块
    dim/                 码表/维度字典管理
    query/               运行态查询页，核心复杂模块
    report-view/         嵌入式报表查看入口
    audit/               查询审计
    knowledge/           知识库文档同步
    ai-metadata/         AI 报表语义配置
    publish/             发布管理
```

页面规模大致如下：

| 文件 | 行数 | 说明 |
| --- | ---: | --- |
| `src/views/designer/index.vue` | 7000+ | 报表拖拽设计器，最核心也最重 |
| `src/views/query/index.vue` | 3000+ | 运行态报表渲染与查询编排 |
| `src/views/template/index.vue` | 500+ | 模板基础配置与旧版配置入口 |
| `src/views/dataset/index.vue` | 300 左右 | 数据集 SQL 与字段治理 |
| `src/views/dim/index.vue` | 300 左右 | 码表管理 |
| 其他页面 | 40-220 | 管理列表、审计、知识库、发布等 |

## 3. 应用启动与宿主集成

入口文件：`src/main.js`

启动流程：

1. 读取 URL 中的 `token/access_token/Authorization`。
2. 清洗 Bearer 前缀。
3. 如果 URL 中有 token，写入 Vuex。
4. 如果由宿主传入 props，则优先使用 props 中的 token/user/org/permissions。
5. 绑定 `message` 监听，接收 `REPORT_HOST_CONTEXT`。
6. 创建 Vue app，注册 Vuex、Router、Element Plus。

关键设计点：

- URL token 读取后会从地址栏清除，降低泄漏风险。
- 路由守卫和 Axios 请求都会等待宿主上下文，等待时间为 1500ms。
- `trustedHostOrigins()` 包含当前 origin、环境变量配置 origin、document.referrer origin。

风险点：

- 如果宿主加载慢于 1500ms，子应用可能跳登录。
- `document.referrer` 自动加入可信来源较方便，但安全边界依赖宿主部署环境是否可控。

## 4. 路由与权限模型

路由文件：`src/router/index.js`

路由分为：

- 公共路由：`/login`、`/sso/login`
- 兼容跳转：`/inner-link/:target(.*)*`
- 嵌入查看：`/report-view`
- 平台布局下的管理页：`dashboard/datasource/template/designer/dataset/dim/query/knowledge/audit/ai-metadata/publish`

权限控制：

- 每个业务路由通过 `meta.permission` 声明权限。
- `hasPermi()` 从 Vuex `permissions` 判断。
- 如果权限为空且 `VITE_APP_PERMISSION_EMPTY_ALLOW=true`，允许访问。
- 没权限时回到 `/dashboard`。

`/inner-link` 做了 URL 安全归一化：

- 支持两次 decode。
- 外部 http(s) 链接只允许同源。
- 只允许跳转到 `/report-view`、`/query`、`/dashboard`。

## 5. 请求封装与状态管理

请求封装：`src/utils/request.js`

主要职责：

- Axios baseURL 使用 `VITE_APP_BASE_API`。
- 业务报表 API 再叠加 `VITE_APP_REPORT_API`，默认 `/report`。
- 自动注入 `Authorization: Bearer <token>`。
- 自动注入 `X-Org-Id`。
- 未登录时跳转 `/login`。
- blob 响应如果是 JSON 错误，会读取文本并弹错。

状态管理：`src/store/index.js`

主要状态：

- `token`
- `user`
- `org/orgs`
- `permissions/roles`
- `hostContextReady`
- `authMessage`
- `userLoaded`

关键动作：

- `setHostContext()`：接收宿主上下文。
- `waitHostContext()`：等待宿主 token，最多 1500ms。
- `login()`：普通登录。
- `ssoLogin()`：SSO ticket 校验。
- `loadUserInfo()`：加载用户、组织、权限。
- `logout()`：清理登录态。

## 6. API 分层

核心文件：`src/api/report.js`

接口覆盖后端 `base-report` 的主要 API：

| 前端函数 | 后端路径 | 用途 |
| --- | --- | --- |
| `getDashboardOverview` | `/dashboard/overview` | 工作台概览 |
| `listDataSources/saveDataSource/testDataSource` | `/datasource/**` | 数据源管理 |
| `listReportDatasets/saveDataset/parseDataset` | `/dataset/**` | 数据集管理和 SQL 解析 |
| `saveDatasetFields/saveDatasetParams` | `/dataset/{code}/fields|params` | 字段/参数治理 |
| `listReportTemplates/saveTemplate/publishTemplate` | `/template/**` | 模板管理与发布 |
| `getTemplateDesign/saveTemplateDesign` | `/template/{code}/design` | 设计器保存与读取 |
| `previewTemplateDesign` | `/template/{code}/design/preview` | 设计态明细预览 |
| `previewAnalysisTemplateDesign` | `/template/{code}/design/preview/analysis` | 设计态分析预览 |
| `queryReport` | `/query` | 运行态明细/汇总/聚合查询 |
| `queryAnalysisReport` | `/query/analysis` | 运行态分析表格 |
| `queryAnalysisDrillDetail` | `/query/analysis/drill-detail` | 分析下钻明细 |
| `exportReportCsv` | `/query/export/csv` | CSV 导出 |
| `listQueryAudits` | `/query/audit/list` | 查询审计 |
| `listDimDefines/listDimOptions` | `/dim/**` | 码表定义与选项 |
| `getKnowledgeDocument/resyncKnowledge` | `/knowledge/**` | 知识库文档 |
| `listAiTemplates/getAiTemplateSchema/matchAiTemplates` | `/ai-metadata/**` | AI 报表元数据 |

## 7. 普通管理页面分析

### 7.1 工作台

文件：`src/views/dashboard/index.vue`

职责：

- 调用 `/dashboard/overview`。
- 展示数据源、数据集、模板、今日查询等概览指标。
- 展示模块运行状态。

### 7.2 数据源管理

文件：`src/views/datasource/index.vue`

职责：

- 列表查询、创建、编辑、测试连接。
- 字段包括 `sourceCode/sourceName/dbType/jdbcUrl/username/password/defaultSchema/maxPoolSize/rowLimit/status`。
- 权限点：`report:datasource:list/add/edit/test`。

风险点：

- 前端表单承载连接信息和密码，测试连接与保存都走后端。需要依赖后端加密和脱敏。

### 7.3 数据集管理

文件：`src/views/dataset/index.vue`

职责：

- 维护数据集 SQL。
- 调用后端解析 SQL 字段和参数。
- 支持字段治理：标签、角色、语义、敏感、可见、可筛选、可排序。
- 支持 `DETAIL_SQL` 和 `AGGREGATED_SQL`。

关键链路：

```text
新增/编辑数据集 -> 保存 -> 解析字段 -> 后端返回 fields/params -> 前端展示治理表 -> 保存字段治理
```

### 7.4 模板管理

文件：`src/views/template/index.vue`

职责：

- 管理模板基础属性：编码、名称、数据集、权限码、AI 配置等。
- 旧版 filters/dimensions/metrics/columns 表格配置。
- 跳转新版设计器。
- 发布模板。

说明：

- 当前真正复杂的布局设计能力主要在 `designer/index.vue`。
- `template/index.vue` 仍保留一套表格化配置能力，可视作基础配置/兼容入口。

### 7.5 码表管理

文件：`src/views/dim/index.vue`

职责：

- 维护查询条件下拉/树形数据源。
- 支持普通码表和树形码表。
- 通过 SQL 指定 key/value/parent/order 字段。
- 可预览码值。

### 7.6 审计、知识库、AI、发布

审计：`src/views/audit/index.vue`

- 查询模板编码、用户名、渠道、成功状态。
- 展示行数、耗时、错误信息。

知识库：`src/views/knowledge/index.vue`

- 查看指定模板版本文档。
- 查看待同步文档。
- 支持单个或批量重同步。

AI 元数据：`src/views/ai-metadata/index.vue`

- 列出 AI 可用模板。
- 查看 schema。
- 根据自然语言问题匹配报表。
- 保存模板 AI 语义配置。

发布管理：`src/views/publish/index.vue`

- 列出模板。
- 发布模板。
- 查看版本摘要。
- 复制菜单链接。

## 8. 设计器核心分析

核心文件：`src/views/designer/index.vue`

这是项目最复杂的模块，职责包括：

- 加载模板设计 schema。
- 拖拽组件到画布。
- 拖拽字段生成查询条件。
- 拖拽字段配置表格列、图表维度/指标。
- 指标卡配置。
- 分析表格配置。
- 维度选择器配置。
- 表格列宽、可见性、格式化、脱敏配置。
- 下钻列配置。
- 保存设计。
- 设计态预览。
- 发布模板。
- 图标库选择。

### 8.1 设计器数据模型

设计器最终保存的是一个 `layoutConfig` JSON，大致结构：

```json
{
  "components": [],
  "filterLayout": [],
  "paddingTop": 0,
  "paddingBottom": 0,
  "filterMarginTop": 0,
  "filterMarginBottom": 14,
  "resultMarginTop": 0,
  "resultMarginBottom": 0,
  "version": 1
}
```

组件类型：

- `METRIC_CARD`
- `TABLE`
- `BAR_CHART`
- `LINE_CHART`
- `PIE_CHART`
- `ANALYSIS_TABLE`
- `DIMENSION_SELECTOR`
- `TEXT`

### 8.2 加载链路

```text
mounted()
  -> load()
    -> getTemplateDesignSchema(templateCode)
    -> parseLayoutConfig(design.layoutConfig)
    -> normalizeComponent(component)
    -> 初始化 filters/components/dataset fields
```

`normalizeComponent()` 是兼容旧配置和统一字段的关键方法：

- 统一组件类型。
- 规范位置尺寸。
- 规范指标卡字段。
- 规范图表维度和指标。
- 规范分析表格配置。
- 清理不属于当前组件类型的字段。

### 8.3 保存链路

```text
save()
  -> validateDesign()
  -> buildDesignPayload()
  -> saveTemplateDesign(templateCode, payload)
```

`buildDesignPayload()` 会生成：

- `layoutConfig`
- `filters`
- `dimensions`
- `metrics`
- `columns`
- `analysisViews`

它不是单纯保存画布 JSON，还会把画布组件编译成后端模板结构。例如：

- 指标卡会生成 metric。
- 图表会生成 dimension/metric。
- 表格会生成 column。
- 分析表格会生成 analysis view。

### 8.4 预览链路

```text
preview()
  -> validateDesign(requireRunnable=true)
  -> buildDesignPayload()
  -> saveTemplateDesign()
  -> 初始化 previewParams
  -> runPreviewWithParams()
```

`runPreviewWithParams()` 会根据组件类型发起不同请求：

- 明细表格：`previewTemplateDesign`
- 指标卡：汇总查询
- 普通图表：聚合查询
- 分析表格：`previewAnalysisTemplateDesign`
- 分析下钻：`previewAnalysisDrillDetailTemplateDesign`

### 8.5 指标卡现状

指标卡现在保留：

- 指标字段
- 展示标签
- 聚合函数
- 图标选择

已取消：

- “指标卡图表”配置
- 画布、预览、运行页中的迷你图表显示

保留兼容清理：

- 如果旧布局里存在 `metricCardChartType/chartType`，归一化或保存时会删除。

### 8.6 图标库

设计器内置企业级图标库：

- 导航
- 通用
- 用户
- 数据分析
- 文件文档
- 操作反馈
- 媒体
- 通讯
- 安全
- 时间日期
- 地图定位
- 设备网络
- 电商支付
- 编辑工具
- 箭头方向
- 品牌/社交
- 其他扩展
- 全部 Element Plus 图标

图标最终保存为组件的 `iconName`，运行页通过 Element Plus 动态组件渲染。

## 9. 运行页核心分析

核心文件：`src/views/query/index.vue`

运行页负责把已发布模板变成真实用户查询页面。

### 9.1 加载链路

```text
mounted()
  -> loadTemplates()
  -> 如果 URL 有 templateCode，则 loadSchema()
```

`loadSchema()` 调用：

```text
GET /report/query/templates/{templateCode}/schema
```

拿到：

- template
- fields
- params
- filters
- dimensions
- metrics
- columns
- analysisViews
- layoutConfig

然后：

```text
parseLayoutConfig(template.layoutConfig)
  -> normalizeComponent()
  -> 初始化 filters/form params/tableState/analysisState
```

### 9.2 查询链路

运行页有两种模式：

#### 无布局或普通明细模式

```text
runQuery('DETAIL')
  -> buildQueryPayload('DETAIL')
  -> queryReport()
  -> rows/columns/total
```

#### 有布局模式

```text
runQuery()
  -> runLayoutQuery()
```

`runLayoutQuery()` 会按组件类型拆分请求：

- 指标卡：`SUMMARY`
- 表格：`DETAIL`
- 图表：`AGGREGATE`
- 分析表格：`queryAnalysisComponent()`

核心思想是：一个布局里可能同时有多个组件，每个组件有自己的数据集、字段、维度、指标和分页状态。

### 9.3 分析表格和下钻

分析表格：

```text
queryAnalysisComponent(component)
  -> buildAnalysisPayload()
  -> queryAnalysisReport()
```

下钻：

```text
openAnalysisDrillDetail(component,row,field)
  -> buildAnalysisDrillPayload()
  -> queryAnalysisDrillDetail()
```

运行页维护：

- `analysisState`
- `analysisDrill`
- `tableState`
- `aggregateRows`
- `summaryRows`

### 9.4 导出

导出分为：

- 后端 CSV：`exportReportCsv`
- 前端 Excel HTML Blob：用于布局表格、分析表格、下钻弹窗等局部表格导出。

## 10. 与后端的架构关系

后端模块：`base-report`

核心接口与前端对应：

- `/datasource`
- `/dataset`
- `/template`
- `/query`
- `/dim`
- `/drilldown`
- `/knowledge`
- `/ai-metadata`

后端职责：

- 管理 PostgreSQL 元数据表。
- 数据源连接池与只读查询。
- 数据集 SQL 校验与字段解析。
- 模板保存、发布、版本快照。
- 动态 SQL 生成和查询执行。
- 权限校验和审计。
- AI/MCP 元数据接口。
- 发布后知识库文档生成和同步。

前端职责：

- 配置和设计。
- 把布局配置编译成模板结构。
- 把已发布模板渲染成查询页面。
- 发起不同查询模式请求。
- 管理用户交互、表格列配置、导出和预览。

## 11. 附件日志分析：知识库唯一键冲突

附件日志显示：

```text
POST /report/template/print_detail_statistics/publish
DuplicateKeyException
duplicate key value violates unique constraint
rep_knowledge_document_template_code_version_no_doc_type_key
Key (template_code, version_no, doc_type)=(print_detail_statistics, 13, FIELD) already exists.
```

相关后端代码：

- `ReportTemplateServiceImpl.publish()`
- `ReportKnowledgeServiceImpl.buildAndSave()`
- `ReportKnowledgeMapper.upsertDocument()`

根因：

1. 知识库文档现在是一棵树，一个模板版本会生成多个 `FIELD` 类型文档。
2. Mapper 的 upsert 冲突目标是：

```sql
ON CONFLICT (template_code, version_no, doc_code)
```

3. 但老表结构里仍存在旧唯一约束：

```sql
UNIQUE(template_code, version_no, doc_type)
```

4. 多个字段文档都是 `doc_type=FIELD`，因此第二个 FIELD 插入就撞旧唯一约束。

项目里已有修复脚本：

- `V20260694__repair_report_knowledge_document_tree_columns.sql`
- `V20260695__drop_legacy_report_knowledge_doc_type_unique_constraint.sql`

这些脚本会删除旧约束并建立：

```sql
CREATE UNIQUE INDEX IF NOT EXISTS uk_rep_knowledge_doc_code
ON rep_knowledge_document(template_code, version_no, doc_code);
```

建议：

- 确认目标数据库是否已执行 `V20260694` 或 `V20260695`。
- 如果没有执行，需要补执行迁移。
- 如果已经执行但仍报错，检查 Flyway/迁移执行记录和真实数据库约束。

## 12. 代码质量观察

### 优点

- API 集中，调用关系清楚。
- 请求封装考虑了宿主上下文、blob 错误、组织头。
- 路由权限声明集中。
- 设计器和运行页共用类似的布局解析、组件归一化模型。
- 动态报表的核心能力比较完整：字段治理、筛选、维度、指标、图表、分析表格、下钻、导出、AI 元数据。
- 近期已把指标卡图标改为图标库选择，并移除了低价值的“指标卡图表”。

### 主要风险

#### 1. `designer/index.vue` 过大

单文件 7000+ 行，包含：

- UI 模板
- 状态
- 拖拽
- 布局算法
- 组件归一化
- 预览查询
- 发布
- 表格列配置
- 下钻列配置
- 图标库
- ECharts 渲染
- 样式

这会带来：

- 回归风险高。
- 修改局部功能时容易影响其他组件。
- 方法间耦合较强。
- 新人理解成本高。

#### 2. 设计器和运行页存在重复逻辑

重复点包括：

- `parseLayoutConfig`
- `normalizeComponent`
- 图表维度/指标归一化
- 指标卡归一化
- 表格列归一化
- 分析表格字段处理
- 格式化和导出逻辑

建议抽取到：

```text
src/utils/report-layout.js
src/utils/report-format.js
src/utils/report-export.js
src/constants/report-components.js
```

#### 3. 布局配置是自由 JSON

优点是灵活，缺点是：

- 缺少 schema 校验。
- 历史字段兼容靠大量 `normalize/delete`。
- 前后端对字段语义可能漂移。

建议定义显式版本：

```js
layoutConfig.version = 2
```

并提供迁移函数：

```js
migrateLayoutConfig(layout, fromVersion, toVersion)
```

#### 4. 权限空列表允许访问依赖环境变量

`VITE_APP_PERMISSION_EMPTY_ALLOW=true` 时空权限放行，适合开发，但生产要谨慎。

#### 5. 构建 chunk 体积较大

当前生产构建会提示：

- `installCanvasRenderer` 超过 500KB
- 主 chunk 超过 1MB

主要原因可能是：

- Element Plus 全量图标注册。
- ECharts/Element Plus 打包。
- 设计器单文件过大。

建议：

- 设计器、运行页已是路由级懒加载，但内部仍可进一步拆。
- 图标库可做图标白名单而不是全量注册。
- ECharts 继续保持按需引入。

## 13. 建议的重构路线

### 第一阶段：低风险抽离

目标是不改变行为，只降低维护成本。

建议抽出：

- `src/constants/report-icons.js`
- `src/constants/report-components.js`
- `src/utils/report-layout.js`
- `src/utils/report-format.js`

优先抽：

- 图标库常量
- 组件类型常量
- 日期相对值常量
- 字段格式化函数
- 导出文件名和 Excel HTML 生成

### 第二阶段：设计器组件化

把 `designer/index.vue` 拆成：

```text
views/designer/
  index.vue
  components/
    DesignerToolbar.vue
    ComponentLibrary.vue
    IconLibrary.vue
    FilterCanvas.vue
    ResultCanvas.vue
    PropertyPanel.vue
    PreviewDialog.vue
    DrillColumnDialog.vue
    TableColumnDialog.vue
  composables/
    useReportLayout.js
    useDesignerPreview.js
    useDesignerDrag.js
    useDesignerValidation.js
```

### 第三阶段：统一设计态和运行态模型

目标是让设计器和运行页用同一份 layout parser。

建议：

- `normalizeComponent()` 只保留一份。
- `buildQueryPayload()` 和 `buildPreviewPayload()` 差异显式化。
- 组件 schema 定义统一。

### 第四阶段：补测试

适合补单元测试的纯函数：

- layout config parse/migrate
- component normalize
- filter option normalize
- date default parse
- field format
- export filename sanitize
- permission route guard helper

## 14. 当前验证情况

已执行：

```powershell
cmd /c npm.cmd run build:prod
```

结果：

- 构建通过。
- Vite 仍提示部分 chunk 超过 500KB，这是体积提示，不影响功能。

## 15. 总结

这个项目已经具备完整动态报表平台前端能力，核心价值集中在：

- 元数据治理：数据源、数据集、字段、码表。
- 可视化设计：拖拽布局、过滤条件、指标、维度、图表、表格、分析表格。
- 运行态查询：根据发布布局自动拆分明细、汇总、聚合、分析请求。
- 智能化扩展：AI 元数据、知识库文档、MCP/Agent 侧接口联动。

当前最大工程问题不是能力缺失，而是核心文件过大、重复逻辑较多、布局 JSON 缺少显式 schema。后续如果继续迭代，建议先做低风险抽离和布局模型统一，再逐步组件化设计器。

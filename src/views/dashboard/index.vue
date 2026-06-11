<template>
  <div v-loading="loading">
    <el-alert
      v-if="errorMessage"
      :title="errorMessage"
      type="warning"
      show-icon
      :closable="false"
      style="margin-bottom: 12px"
    />
    <div class="metric-row">
      <div v-for="item in metrics" :key="item.label" class="metric">
        <div class="metric__label">{{ item.label }}</div>
        <div class="metric__value">{{ item.value }}</div>
      </div>
    </div>
    <div class="panel">
      <div class="panel-title">平台运行概况</div>
      <el-table :data="scopeRows" border>
        <el-table-column prop="module" label="模块" width="180" />
        <el-table-column prop="content" label="建设内容" />
        <el-table-column prop="status" label="状态" width="120" />
      </el-table>
    </div>
  </div>
</template>

<script>
import { getDashboardOverview } from '@/api/report'

export default {
  name: 'ReportDashboard',
  data() {
    return {
      loading: false,
      errorMessage: '',
      metrics: [
        { label: '数据源', value: 0, key: 'datasourceTotal' },
        { label: '数据集', value: 0, key: 'datasetTotal' },
        { label: '报表模板', value: 0, key: 'templateTotal' },
        { label: '已发布', value: 0, key: 'templatePublished' },
        { label: 'AI可用', value: 0, key: 'aiEnabled' },
        { label: '今日查询', value: 0, key: 'queryToday' }
      ],
      scopeRows: [
        { module: '数据源', content: '已启用 0 个，可为数据集提供只读查询连接', status: '运行中' },
        { module: '数据集', content: '已启用 0 个，SQL 解析字段后供模板复用', status: '运行中' },
        { module: '报表模板', content: '已发布 0 个，草稿 0 个', status: '运行中' },
        { module: 'AI Agent', content: 'AI 可用报表 0 个，今日 AI 查询 0 次', status: '预留完成' },
        { module: '知识库', content: '待同步文档 0 个', status: '运行中' }
      ]
    }
  },
  mounted() {
    this.loadOverview()
  },
  methods: {
    async loadOverview() {
      this.loading = true
      this.errorMessage = ''
      try {
        const res = await getDashboardOverview()
        const data = res.data || {}
        this.metrics = this.metrics.map(item => ({ ...item, value: data[item.key] || 0 }))
        this.scopeRows = [
          { module: '数据源', content: `已启用 ${data.datasourceEnabled || 0} 个，可为数据集提供只读查询连接`, status: '运行中' },
          { module: '数据集', content: `已启用 ${data.datasetEnabled || 0} 个，SQL 解析字段后供模板复用`, status: '运行中' },
          { module: '报表模板', content: `已发布 ${data.templatePublished || 0} 个，草稿 ${data.templateDraft || 0} 个`, status: '运行中' },
          { module: 'AI Agent', content: `AI 可用报表 ${data.aiEnabled || 0} 个，今日 AI 查询 ${data.queryAiToday || 0} 次`, status: '预留完成' },
          { module: '知识库', content: `待同步文档 ${data.knowledgePending || 0} 个`, status: '运行中' }
        ]
      } catch (e) {
        this.errorMessage = e.message || '暂无报表平台概览权限或服务暂不可用'
      } finally {
        this.loading = false
      }
    }
  }
}
</script>

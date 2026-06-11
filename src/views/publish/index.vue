<template>
  <div class="panel">
    <div class="publish-head">
      <div>
        <div class="panel-title">发布管理</div>
        <div class="publish-head__desc">选择一个或多个报表模板，生成发布版本并同步报表知识库文档。</div>
      </div>
      <div class="publish-head__actions">
        <el-button :disabled="loading || batchPublishing" @click="loadRows">刷新</el-button>
        <el-button
          v-if="can('report:template:publish')"
          type="success"
          :loading="batchPublishing"
          :disabled="!selectedRows.length || !!publishingCode"
          @click="batchPublish"
        >批量发布</el-button>
      </div>
    </div>

    <el-alert
      v-if="selectedRows.length && !batchPublishing"
      class="publish-selection-tip"
      type="info"
      :closable="false"
      show-icon
      :title="`已选择 ${selectedRows.length} 个报表模板`"
    />

    <div v-if="batchPublishing" class="batch-progress-card">
      <div class="batch-progress-card__head">
        <span>批量发布中</span>
        <strong>{{ batchProgress.current }}/{{ batchProgress.total }}</strong>
      </div>
      <el-progress :percentage="batchProgressPercent" :stroke-width="10" />
      <div class="batch-progress-card__meta">
        <span>当前：{{ batchProgress.currentName || '-' }}</span>
        <span>成功 {{ batchProgress.successCount }} 个，失败 {{ batchProgress.failedCount }} 个</span>
      </div>
    </div>

    <el-table
      ref="table"
      v-loading="loading"
      :data="rows"
      border
      empty-text="暂无发布记录"
      @selection-change="handleSelectionChange"
    >
      <el-table-column v-if="can('report:template:publish')" type="selection" width="48" :selectable="canSelectRow" />
      <el-table-column prop="templateCode" label="模板编码" min-width="180" />
      <el-table-column prop="templateName" label="模板名称" min-width="180" />
      <el-table-column prop="currentVersion" label="版本" width="100" />
      <el-table-column prop="status" label="状态" width="120">
        <template #default="{ row }">
          <el-tag :type="row.status === 'PUBLISHED' ? 'success' : 'info'">{{ formatStatus(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="updateTime" label="更新时间" width="180" />
      <el-table-column label="操作" width="280" fixed="right">
        <template #default="{ row }">
          <el-button v-if="can('report:template:query')" link type="primary" @click="showVersion(row)">版本</el-button>
          <el-button
            v-if="can('report:template:publish')"
            link
            type="success"
            :loading="publishingCode === row.templateCode"
            :disabled="batchPublishing || (!!publishingCode && publishingCode !== row.templateCode)"
            @click="publish(row)"
          >发布</el-button>
          <el-button v-if="row.status === 'PUBLISHED' && can('report:template:query')" link type="success" @click="copyMenuLink(row)">菜单链接</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="versionVisible" title="最新发布版本" width="560px">
      <el-descriptions v-if="latestVersion" :column="1" border>
        <el-descriptions-item label="模板编码">{{ latestVersion.templateCode }}</el-descriptions-item>
        <el-descriptions-item label="版本号">{{ latestVersion.versionNo }}</el-descriptions-item>
        <el-descriptions-item label="发布状态">{{ formatPublishStatus(latestVersion.publishStatus) }}</el-descriptions-item>
        <el-descriptions-item label="发布人">{{ latestVersion.publishBy }}</el-descriptions-item>
        <el-descriptions-item label="发布时间">{{ latestVersion.publishTime }}</el-descriptions-item>
        <el-descriptions-item label="校验结果">{{ validateSummary(latestVersion.validateResult) }}</el-descriptions-item>
      </el-descriptions>
      <el-table
        v-if="validateDetail(latestVersion?.validateResult).length"
        :data="validateDetail(latestVersion.validateResult)"
        border
        size="small"
        style="margin-top: 14px"
      >
        <el-table-column prop="label" label="校验项" />
        <el-table-column prop="value" label="结果" />
      </el-table>
      <el-empty v-else description="暂无发布版本" />
    </el-dialog>

    <el-dialog v-model="batchResultVisible" title="批量发布结果" width="680px">
      <div v-if="batchResult" class="batch-summary">
        <el-tag type="info">总数 {{ batchResult.total || 0 }}</el-tag>
        <el-tag type="success">成功 {{ batchResult.successCount || 0 }}</el-tag>
        <el-tag type="danger">失败 {{ batchResult.failedCount || 0 }}</el-tag>
      </div>
      <el-table :data="batchResultItems" border size="small" max-height="420" empty-text="暂无结果">
        <el-table-column prop="templateCode" label="模板编码" min-width="180" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.success ? 'success' : 'danger'">{{ row.success ? '成功' : '失败' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="versionNo" label="版本号" width="100" />
        <el-table-column prop="message" label="说明" min-width="220" show-overflow-tooltip />
      </el-table>
    </el-dialog>
  </div>
</template>

<script>
import { ElMessage, ElMessageBox } from 'element-plus'
import request from '@/utils/request'
import { getTemplateMenuLink, listReportTemplates, publishTemplate, validateTemplatePublish } from '@/api/report'
import { hasPermi } from '@/utils/permission'

const reportApi = import.meta.env.VITE_APP_REPORT_API || '/report'

export default {
  name: 'ReportPublish',
  data() {
    return {
      loading: false,
      rows: [],
      selectedRows: [],
      versionVisible: false,
      latestVersion: null,
      publishingCode: '',
      batchPublishing: false,
      batchResultVisible: false,
      batchResult: null,
      batchProgress: {
        current: 0,
        total: 0,
        currentName: '',
        successCount: 0,
        failedCount: 0
      }
    }
  },
  computed: {
    batchResultItems() {
      return this.batchResult && Array.isArray(this.batchResult.items) ? this.batchResult.items : []
    },
    batchProgressPercent() {
      if (!this.batchProgress.total) return 0
      return Math.min(100, Math.round((this.batchProgress.current / this.batchProgress.total) * 100))
    }
  },
  mounted() {
    this.loadRows()
  },
  methods: {
    can(permission) {
      return hasPermi(permission)
    },
    async loadRows() {
      this.loading = true
      try {
        const res = await listReportTemplates({ pageSize: 200 })
        this.rows = res.data?.rows || []
        this.selectedRows = []
        this.$nextTick(() => {
          if (this.$refs.table) this.$refs.table.clearSelection()
        })
      } finally {
        this.loading = false
      }
    },
    canSelectRow() {
      return !this.batchPublishing && !this.publishingCode
    },
    handleSelectionChange(rows) {
      this.selectedRows = rows || []
    },
    async publish(row) {
      if (this.publishingCode || this.batchPublishing) {
        return
      }
      this.versionVisible = false
      this.publishingCode = row.templateCode
      try {
        await validateTemplatePublish(row.templateCode)
        await ElMessageBox.confirm(
          `「${row.templateName || row.templateCode}」发布校验已通过，确认生成新版本并生成知识库文档？`,
          '发布确认',
          { type: 'success' }
        )
        const res = await publishTemplate(row.templateCode)
        this.latestVersion = res.data || null
        ElMessage.success(`发布完成，版本号：${this.latestVersion?.versionNo || '-'}`)
        this.loadRows()
      } finally {
        this.publishingCode = ''
      }
    },
    async batchPublish() {
      if (!this.selectedRows.length || this.batchPublishing || this.publishingCode) {
        return
      }
      const targets = this.selectedRows
        .map(row => ({ templateCode: row.templateCode, templateName: row.templateName }))
        .filter(item => item.templateCode)
      if (!targets.length) {
        ElMessage.warning('请选择需要发布的报表模板')
        return
      }
      await ElMessageBox.confirm(
        `确认批量发布选中的 ${targets.length} 个报表模板？将逐个发布，避免单次请求超时。`,
        '批量发布确认',
        { type: 'warning' }
      )
      this.batchPublishing = true
      this.batchResultVisible = false
      this.batchResult = {
        total: targets.length,
        successCount: 0,
        failedCount: 0,
        items: []
      }
      this.batchProgress = {
        current: 0,
        total: targets.length,
        currentName: '',
        successCount: 0,
        failedCount: 0
      }
      try {
        for (const target of targets) {
          this.batchProgress.currentName = target.templateName || target.templateCode
          const item = {
            templateCode: target.templateCode,
            success: false,
            versionNo: null,
            message: ''
          }
          try {
            const res = await publishTemplate(target.templateCode)
            const version = res.data || null
            item.success = true
            item.versionNo = version?.versionNo || null
            item.message = '发布成功'
            this.batchResult.successCount += 1
          } catch (error) {
            item.success = false
            item.message = this.formatRequestError(error)
            this.batchResult.failedCount += 1
          }
          this.batchResult.items.push(item)
          this.batchProgress.current += 1
          this.batchProgress.successCount = this.batchResult.successCount
          this.batchProgress.failedCount = this.batchResult.failedCount
        }
        this.batchResultVisible = true
        if (this.batchResult.failedCount) {
          ElMessage.warning(`批量发布完成：成功 ${this.batchResult.successCount} 个，失败 ${this.batchResult.failedCount} 个`)
        } else {
          ElMessage.success(`批量发布完成：成功 ${this.batchResult.successCount} 个`)
        }
        this.loadRows()
      } finally {
        this.batchPublishing = false
        this.batchProgress.currentName = ''
      }
    },
    formatRequestError(error) {
      const responseMessage = error?.response?.data?.msg || error?.response?.data?.message
      if (responseMessage) return responseMessage
      if (error?.code === 'ECONNABORTED' || /timeout/i.test(error?.message || '')) return '请求超时，请稍后重试'
      return error?.message || '发布失败'
    },
    async showVersion(row) {
      const res = await request({
        url: reportApi + `/template/${row.templateCode}/latest-version`,
        method: 'get'
      })
      this.latestVersion = res.data || null
      this.versionVisible = true
    },
    async copyMenuLink(row) {
      const res = await getTemplateMenuLink(row.templateCode)
      const link = res.data?.menuLink || `/report-view?templateCode=${encodeURIComponent(row.templateCode)}`
      await this.writeClipboard(link)
      ElMessage.success(`已复制菜单链接：${link}`)
    },
    async writeClipboard(text) {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
        return
      }
      const input = document.createElement('textarea')
      input.value = text
      input.setAttribute('readonly', 'readonly')
      input.style.position = 'fixed'
      input.style.left = '-9999px'
      document.body.appendChild(input)
      input.select()
      document.execCommand('copy')
      document.body.removeChild(input)
    },
    formatStatus(value) {
      const map = { PUBLISHED: '已发布', DRAFT: '草稿' }
      return map[value] || value || '-'
    },
    formatPublishStatus(value) {
      const map = { PUBLISHED: '已发布' }
      return map[value] || value || '-'
    },
    validateSummary(value) {
      if (!value) {
        return '-'
      }
      try {
        const parsed = typeof value === 'string' ? JSON.parse(value) : value
        return parsed.success ? '校验通过' : (parsed.message || '校验未通过')
      } catch (e) {
        return String(value)
      }
    },
    validateDetail(value) {
      if (!value) {
        return []
      }
      try {
        const parsed = typeof value === 'string' ? JSON.parse(value) : value
        return [
          { label: '可用字段', value: parsed.fieldCount },
          { label: '数据集参数', value: parsed.paramCount },
          { label: '筛选条件', value: parsed.filterCount },
          { label: '汇总维度', value: parsed.dimensionCount },
          { label: '统计指标', value: parsed.metricCount },
          { label: '展示列', value: parsed.columnCount },
          { label: 'AI可用', value: parsed.aiEnabled === 1 ? '是' : '否' }
        ].filter(item => item.value !== undefined)
      } catch (e) {
        return []
      }
    }
  }
}
</script>

<style scoped>
.publish-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.publish-head__desc {
  margin-top: 4px;
  color: #667085;
  font-size: 13px;
}

.publish-head__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.publish-selection-tip {
  margin-bottom: 12px;
}

.batch-summary {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.batch-progress-card {
  margin-bottom: 12px;
  padding: 12px;
  border: 1px solid #d9ecff;
  border-radius: 8px;
  background: #f5faff;
}

.batch-progress-card__head,
.batch-progress-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.batch-progress-card__head {
  margin-bottom: 8px;
  color: #1f2937;
}

.batch-progress-card__meta {
  margin-top: 8px;
  color: #667085;
  font-size: 13px;
}
</style>
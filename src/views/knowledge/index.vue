<template>
  <div class="panel">
    <div class="panel-title">知识库文档</div>
    <div class="knowledge-toolbar">
      <el-input
        v-model="resyncTemplateCode"
        clearable
        placeholder="输入模板编码，重同步最新版本"
        class="knowledge-toolbar__input"
        @keyup.enter="resyncLatest"
      />
      <el-button type="primary" :loading="resyncingKey === 'latest'" @click="resyncLatest">重同步最新版本</el-button>
      <el-button type="success" :loading="resyncingKey === 'pending'" @click="resyncPending">一键处理待同步</el-button>
      <el-button @click="loadRows">刷新待同步文档</el-button>
    </div>
    <el-table v-loading="loading" :data="rows" border empty-text="暂无待同步文档" style="margin-top: 14px">
      <el-table-column prop="templateCode" label="模板编码" min-width="180" />
      <el-table-column prop="versionNo" label="版本" width="90" />
      <el-table-column label="同步状态" width="130">
        <template #default="{ row }">
          <el-tag :type="syncStatusType(row.syncStatus)" effect="plain">{{ syncStatusText(row.syncStatus) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="contentText" label="知识文本" min-width="360" show-overflow-tooltip />
      <el-table-column label="更新时间" width="180">
        <template #default="{ row }">{{ formatDateTime(row.updateTime) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openDocument(row)">查看</el-button>
          <el-button
            link
            type="success"
            :loading="resyncingKey === rowKey(row)"
            @click="resyncRow(row)"
          >
            重同步
          </el-button>
        </template>
      </el-table-column>
    </el-table>
    <div class="knowledge-pagination">
      <el-pagination
        v-model:current-page="query.pageNum"
        v-model:page-size="query.pageSize"
        background
        layout="total, sizes, prev, pager, next, jumper"
        :page-sizes="[10, 20, 50, 100]"
        :total="total"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>
    <el-dialog v-model="detailVisible" title="知识文档详情" width="760px">
      <el-descriptions v-if="detail" :column="2" border>
        <el-descriptions-item label="模板编码">{{ detail.templateCode }}</el-descriptions-item>
        <el-descriptions-item label="版本">{{ detail.versionNo }}</el-descriptions-item>
        <el-descriptions-item label="文档类型">{{ detail.docType }}</el-descriptions-item>
        <el-descriptions-item label="同步状态">
          <el-tag :type="syncStatusType(detail.syncStatus)" effect="plain">{{ syncStatusText(detail.syncStatus) }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="更新时间">{{ formatDateTime(detail.updateTime) }}</el-descriptions-item>
      </el-descriptions>
      <el-input
        v-if="detail"
        :model-value="detail.contentText"
        type="textarea"
        :rows="16"
        readonly
        style="margin-top: 14px"
      />
    </el-dialog>
  </div>
</template>

<script>
import { ElMessage, ElMessageBox } from 'element-plus'
import { getKnowledgeDocument, listPendingKnowledge, resyncKnowledge, resyncPendingKnowledge } from '@/api/report'

export default {
  name: 'ReportKnowledge',
  data() {
    return {
      loading: false,
      rows: [],
      total: 0,
      query: {
        pageNum: 1,
        pageSize: 20
      },
      detailVisible: false,
      detail: null,
      resyncTemplateCode: '',
      resyncingKey: ''
    }
  },
  mounted() {
    this.loadRows()
  },
  methods: {
    async loadRows() {
      this.loading = true
      try {
        const res = await listPendingKnowledge(this.query)
        const data = res.data || {}
        if (Array.isArray(data)) {
          this.rows = data
          this.total = data.length
        } else {
          this.rows = data.rows || []
          this.total = data.total || 0
        }
      } finally {
        this.loading = false
      }
    },
    handleSizeChange(size) {
      this.query.pageSize = size
      this.query.pageNum = 1
      this.loadRows()
    },
    handleCurrentChange(page) {
      this.query.pageNum = page
      this.loadRows()
    },
    async openDocument(row) {
      const res = await getKnowledgeDocument(row.templateCode, row.versionNo)
      this.detail = res.data || row
      this.detailVisible = true
    },
    rowKey(row) {
      return `${row.templateCode}:${row.versionNo}`
    },
    syncStatusText(status) {
      const map = {
        PENDING: '待同步',
        SUCCESS: '同步成功',
        FAILED: '同步失败',
        SYNCING: '同步中'
      }
      return map[status] || status || '-'
    },
    syncStatusType(status) {
      const map = {
        PENDING: 'warning',
        SUCCESS: 'success',
        FAILED: 'danger',
        SYNCING: 'primary'
      }
      return map[status] || 'info'
    },
    formatDateTime(value) {
      if (!value) return '-'
      let date
      if (Array.isArray(value)) {
        const [year, month, day, hour = 0, minute = 0, second = 0] = value
        date = new Date(year, Number(month || 1) - 1, day || 1, hour, minute, second)
      } else if (typeof value === 'number') {
        date = new Date(value)
      } else {
        const text = String(value).trim()
        const normalized = text.includes('T') ? text : text.replace(/-/g, '/')
        date = new Date(normalized)
      }
      if (Number.isNaN(date.getTime())) return String(value)
      const pad = (num) => String(num).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
    },
    async resyncLatest() {
      const templateCode = (this.resyncTemplateCode || '').trim()
      if (!templateCode) {
        ElMessage.warning('请输入模板编码')
        return
      }
      await this.resync(templateCode, null, 'latest')
    },
    async resyncRow(row) {
      await this.resync(row.templateCode, row.versionNo, this.rowKey(row))
    },
    async resyncPending() {
      if (this.resyncingKey) return
      if (!this.rows.length) {
        ElMessage.info('当前没有待同步知识文档')
        return
      }
      this.resyncingKey = 'pending'
      ElMessage.info('正在提交待同步知识文档处理任务')
      try {
        const res = await resyncPendingKnowledge()
        ElMessage.success(`已提交 ${res.data || 0} 个待同步知识文档`)
        await this.loadRows()
      } catch (error) {
        const status = error && error.response && error.response.status
        if (status === 404) {
          ElMessage.error('后端批量重同步接口暂不可用，请先部署或重启 base-report')
        } else if (status === 403) {
          ElMessage.error('没有批量同步权限：report:knowledge:sync')
        } else {
          ElMessage.error((error && error.message) || '一键处理提交失败')
        }
      } finally {
        this.resyncingKey = ''
      }
    },
    async resync(templateCode, versionNo, key) {
      await ElMessageBox.confirm(
        versionNo ? `确认重同步 ${templateCode} v${versionNo} 的知识库文档？` : `确认重同步 ${templateCode} 最新版本的知识库文档？`,
        '重同步确认',
        { type: 'warning' }
      )
      this.resyncingKey = key
      try {
        const res = await resyncKnowledge(templateCode, versionNo)
        ElMessage.success(`已提交 ${res.data || 0} 个知识文档重新同步`)
        await this.loadRows()
      } catch (error) {
        const status = error && error.response && error.response.status
        if (status === 404) {
          ElMessage.error('后端重同步接口暂不可用，请先部署或重启 base-report')
        } else {
          ElMessage.error((error && error.message) || '重同步提交失败')
        }
      } finally {
        this.resyncingKey = ''
      }
    }
  }
}
</script>

<style scoped>
.knowledge-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
}

.knowledge-toolbar__input {
  width: 320px;
}

.knowledge-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;
}
</style>
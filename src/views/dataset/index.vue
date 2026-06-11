<template>
  <div class="panel">
    <div class="panel-title">数据集管理</div>
    <el-form :inline="true" class="toolbar">
      <el-form-item label="关键字">
        <el-input v-model="query.keyword" placeholder="编码/名称" clearable />
      </el-form-item>
      <el-form-item label="类型">
        <el-select v-model="query.datasetType" placeholder="全部" clearable style="width: 150px">
          <el-option v-for="item in datasetTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadRows"><el-icon><Search /></el-icon><span>查询</span></el-button>
        <el-button v-if="can('report:dataset:add')" @click="openCreate"><el-icon><Plus /></el-icon><span>新增数据集</span></el-button>
      </el-form-item>
    </el-form>
    <el-table v-loading="loading" :data="rows" border empty-text="暂无数据集">
      <el-table-column prop="datasetCode" label="数据集编码" min-width="180" />
      <el-table-column prop="datasetName" label="数据集名称" min-width="180" />
      <el-table-column label="类型" width="120">
        <template #default="{ row }">
          <el-tag :type="datasetTypeTagType(row.datasetType)">{{ datasetTypeLabel(row.datasetType) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="sourceCode" label="数据源" width="140" />
      <el-table-column prop="status" label="状态" width="100" />
      <el-table-column label="操作" width="180" fixed="right">
        <template #default="{ row }">
          <el-button v-if="can('report:dataset:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button v-if="can('report:dataset:query')" link type="primary" @click="openDetail(row)">详情</el-button>
          <el-button v-if="can('report:dataset:parse')" link type="primary" @click="parse(row)">解析</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="dialogVisible" title="数据集配置" width="820px">
      <el-form label-width="110px">
        <el-form-item label="编码"><el-input v-model="form.datasetCode" /></el-form-item>
        <el-form-item label="名称"><el-input v-model="form.datasetName" /></el-form-item>
        <el-form-item label="类型">
          <el-select v-model="form.datasetType" placeholder="请选择数据集类型" style="width: 100%">
            <el-option v-for="item in datasetTypeOptions" :key="item.value" :label="item.label" :value="item.value">
              <span>{{ item.label }}</span>
              <span class="option-meta">{{ item.description }}</span>
            </el-option>
          </el-select>
          <div class="form-tip">{{ datasetTypeDescription(form.datasetType) }}</div>
        </el-form-item>
        <el-form-item label="数据源">
          <el-select
            v-model="form.sourceCode"
            filterable
            clearable
            placeholder="请选择数据源"
            style="width: 100%"
          >
            <el-option
              v-for="item in datasourceOptions"
              :key="item.sourceCode"
              :label="`${item.sourceName || item.sourceCode}（${item.sourceCode}）`"
              :value="item.sourceCode"
            >
              <span>{{ item.sourceName || item.sourceCode }}</span>
              <span class="option-meta">{{ item.sourceCode }} · {{ item.dbType }}</span>
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="SQL">
          <el-input v-model="form.sqlText" type="textarea" :rows="8" />
          <div class="form-tip">仅允许单条 SELECT/WITH SELECT 查询；禁止多语句 SQL、DDL/DML；建议显式声明字段。</div>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="form.status">
            <el-option label="草稿" value="DRAFT" />
            <el-option label="启用" value="ENABLED" />
            <el-option label="停用" value="DISABLED" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button v-if="can('report:dataset:parse')" @click="openSqlPreview(form)">测试SQL</el-button>
        <el-button v-if="can('report:dataset:parse')" @click="parse(form)">解析字段</el-button>
        <el-button v-if="can('report:dataset:add') || can('report:dataset:edit')" type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
    <el-dialog
      v-model="sqlPreviewVisible"
      title="SQL 测试 / 预览结果"
      width="92%"
      top="4vh"
      class="sql-preview-dialog"
      destroy-on-close
      append-to-body
      @closed="resetSqlPreview"
    >
      <div class="sql-preview-layout">
        <section class="sql-preview-section">
          <div class="sql-preview-section__head">
            <strong>SQL预览</strong>
            <el-tag size="small">{{ sqlPreviewForm.sourceCode || '未选择数据源' }}</el-tag>
          </div>
          <el-input v-model="sqlPreviewForm.sqlText" type="textarea" :rows="8" readonly />
        </section>

        <section class="sql-preview-section">
          <div class="sql-preview-section__head">
            <strong>测试参数</strong>
            <el-button size="small" :loading="sqlPreviewParsing" @click="loadSqlPreviewParams">重新识别</el-button>
          </div>
          <el-alert
            v-if="sqlPreviewSystemParams.length"
            type="info"
            :closable="false"
            show-icon
            class="sql-preview-alert"
          >
            <template #title>
              后台自动注入：{{ sqlPreviewSystemParams.map(item => item.name).join('、') }}
            </template>
          </el-alert>
          <el-form label-position="top" class="sql-preview-param-form">
            <el-form-item
              v-for="param in sqlPreviewUserParams"
              :key="param.name"
              :label="param.name"
            >
              <el-input v-model="sqlPreviewParamValues[param.name]" clearable :placeholder="`请输入 ${param.name}`" />
            </el-form-item>
          </el-form>
          <el-empty v-if="!sqlPreviewParsing && !sqlPreviewUserParams.length" description="没有需要手动填写的参数" :image-size="80" />
        </section>

        <section class="sql-preview-section sql-preview-result-section">
          <div class="sql-preview-section__head">
            <strong>执行结果</strong>
            <div class="sql-preview-actions">
              <el-input-number v-model="sqlPreviewForm.limit" :min="1" :max="100" controls-position="right" />
              <el-button type="primary" :loading="sqlPreviewLoading" @click="runSqlPreview">执行测试</el-button>
            </div>
          </div>
          <el-alert
            v-if="sqlPreviewError"
            type="error"
            :title="sqlPreviewError"
            :closable="false"
            show-icon
            class="sql-preview-alert"
          />
          <div v-if="sqlPreviewElapsed !== null" class="sql-preview-meta">
            耗时 {{ sqlPreviewElapsed }} ms，返回 {{ sqlPreviewRows.length }} 行，限制 {{ sqlPreviewLimit }} 行
          </div>
          <el-table
            v-loading="sqlPreviewLoading"
            :data="sqlPreviewRows"
            border
            max-height="360"
            empty-text="暂无预览数据"
          >
            <el-table-column
              v-for="column in sqlPreviewColumns"
              :key="column.name"
              :prop="column.name"
              :label="column.label || column.name"
              min-width="160"
              show-overflow-tooltip
            />
          </el-table>
        </section>
      </div>
    </el-dialog>
    <el-dialog v-model="detailVisible" title="数据集字段" width="980px">
      <template v-if="detail">
        <el-descriptions :column="3" border>
          <el-descriptions-item label="数据集">{{ detail.datasetName }}</el-descriptions-item>
          <el-descriptions-item label="编码">{{ detail.datasetCode }}</el-descriptions-item>
          <el-descriptions-item label="类型">{{ datasetTypeLabel(detail.datasetType) }}</el-descriptions-item>
          <el-descriptions-item label="数据源">{{ detail.sourceCode }}</el-descriptions-item>
        </el-descriptions>
        <el-table :data="governanceFields" border max-height="420" empty-text="暂无字段，请先解析" style="margin-top: 14px">
          <el-table-column prop="fieldName" label="字段名" min-width="150" />
          <el-table-column prop="fieldLabel" label="字段标签" min-width="180">
            <template #default="{ row }"><el-input v-model="row.fieldLabel" /></template>
          </el-table-column>
          <el-table-column prop="jdbcType" label="JDBC类型" min-width="130" />
          <el-table-column label="可见" width="80">
            <template #default="{ row }"><el-switch v-model="row.visibleFlag" :active-value="1" :inactive-value="0" /></template>
          </el-table-column>
          <el-table-column label="可筛选" width="90">
            <template #default="{ row }"><el-switch v-model="row.filterableFlag" :active-value="1" :inactive-value="0" /></template>
          </el-table-column>
        </el-table>
        <div class="dialog-actions">
          <el-button v-if="can('report:dataset:edit')" type="primary" @click="saveFieldGovernance">保存字段治理</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import { Plus, Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { getReportDataset, listDataSources, listReportDatasets, parseDataset, parseDatasetSqlParams, previewDatasetSql, saveDataset, saveDatasetFields } from '@/api/report'
import { hasPermi } from '@/utils/permission'

export default {
  name: 'ReportDataset',
  components: { Plus, Search },
  data() {
    return {
      loading: false,
      dialogVisible: false,
      sqlPreviewVisible: false,
      sqlPreviewParsing: false,
      sqlPreviewLoading: false,
      sqlPreviewError: '',
      sqlPreviewElapsed: null,
      sqlPreviewLimit: 20,
      sqlPreviewForm: { datasetCode: '', sourceCode: '', sqlText: '', limit: 20 },
      sqlPreviewParams: [],
      sqlPreviewParamValues: {},
      sqlPreviewColumns: [],
      sqlPreviewRows: [],
      query: { keyword: '', datasetType: '' },
      rows: [],
      datasourceOptions: [],
      form: {},
      detailVisible: false,
      detail: null,
      datasetTypeOptions: [
        {
          label: '明细数据集',
          value: 'DETAIL_SQL',
          description: '明细 SQL，可用于表格、图表、分析汇总和自动下钻'
        },
        {
          label: '分析数据集',
          value: 'AGGREGATED_SQL',
          description: '已汇总 SQL，适合复杂统计，下钻需另配明细来源'
        }
      ]
    }
  },
  computed: {
    governanceFields() {
      return (this.detail?.fields || []).filter(field => !this.isSystemField(field))
    },
    sqlPreviewSystemParams() {
      return this.sqlPreviewParams.filter(item => item.system)
    },
    sqlPreviewUserParams() {
      return this.sqlPreviewParams.filter(item => !item.system)
    }
  },
  mounted() {
    this.loadRows()
    this.loadDatasourceOptions()
  },
  methods: {
    can(permission) {
      return hasPermi(permission)
    },
    async loadRows() {
      this.loading = true
      try {
        const res = await listReportDatasets(this.query)
        this.rows = res.data?.rows || []
      } finally {
        this.loading = false
      }
    },
    async loadDatasourceOptions() {
      const res = await listDataSources({ status: 'ENABLED', pageSize: 500 })
      this.datasourceOptions = res.data?.rows || []
    },
    openCreate() {
      if (!this.datasourceOptions.length) {
        this.loadDatasourceOptions()
      }
      this.form = { datasetType: 'DETAIL_SQL', status: 'DRAFT', defaultLimit: 1000, timeoutSeconds: 30 }
      this.dialogVisible = true
    },
    async openEdit(row) {
      if (!this.datasourceOptions.length) {
        this.loadDatasourceOptions()
      }
      const res = await getReportDataset(row.id)
      this.form = { ...(res.data || row) }
      this.dialogVisible = true
    },
    async openDetail(row) {
      const res = await getReportDataset(row.id)
      this.detail = res.data || row
      this.detailVisible = true
    },
    async saveFieldGovernance() {
      if (!this.detail?.datasetCode) {
        return
      }
      await saveDatasetFields(this.detail.datasetCode, this.detail.fields || [])
      ElMessage.success('字段治理配置已保存')
      const res = await getReportDataset(this.detail.id)
      this.detail = res.data || this.detail
      this.detailVisible = false
    },
    async save() {
      const payload = this.normalizeDatasetForSubmit(this.form)
      this.form.sqlText = payload.sqlText
      const res = await saveDataset(payload)
      ElMessage.success('已保存')
      this.dialogVisible = false
      await this.loadRows()
      return res
    },
    async parse(row) {
      const payload = this.normalizeDatasetForSubmit(row)
      if (row === this.form) {
        this.form.sqlText = payload.sqlText
        if (!payload.id) {
          await this.save()
          const saved = this.rows.find(item => item.datasetCode === payload.datasetCode)
          if (saved) {
            Object.assign(row, saved)
            payload.id = saved.id
          }
        }
      }
      const res = await parseDataset(payload)
      ElMessage.success(`解析成功：${res.data?.fields?.length || 0} 个字段`)
      if (payload.id) {
        const detailRes = await getReportDataset(payload.id)
        this.detail = detailRes.data || payload
      } else {
        this.detail = {
          ...payload,
          fields: (res.data?.fields || []).map(field => ({
            fieldName: field.name,
            fieldLabel: field.label,
            jdbcType: field.jdbcType,
            javaType: field.javaType,
            visibleFlag: 1,
            filterableFlag: 1
          }))
        }
      }
      this.detailVisible = true
    },
    async openSqlPreview(row) {
      const payload = this.normalizeDatasetForSubmit(row)
      if (!payload.sourceCode) {
        ElMessage.warning('请选择数据源后再测试SQL')
        return
      }
      if (!payload.sqlText) {
        ElMessage.warning('请填写SQL后再测试')
        return
      }
      this.sqlPreviewForm = {
        datasetCode: payload.datasetCode || '',
        sourceCode: payload.sourceCode || '',
        sqlText: payload.sqlText || '',
        limit: 20
      }
      this.sqlPreviewVisible = true
      await this.loadSqlPreviewParams()
    },
    async loadSqlPreviewParams() {
      if (!this.sqlPreviewForm.sqlText) {
        return
      }
      this.sqlPreviewParsing = true
      this.sqlPreviewError = ''
      try {
        const res = await parseDatasetSqlParams({ sqlText: this.sqlPreviewForm.sqlText })
        this.sqlPreviewParams = res.data?.params || []
        const values = {}
        this.sqlPreviewUserParams.forEach(param => {
          values[param.name] = this.sqlPreviewParamValues[param.name] || ''
        })
        this.sqlPreviewParamValues = values
      } catch (e) {
        this.sqlPreviewError = this.errorMessage(e)
      } finally {
        this.sqlPreviewParsing = false
      }
    },
    async runSqlPreview() {
      this.sqlPreviewLoading = true
      this.sqlPreviewError = ''
      this.sqlPreviewElapsed = null
      try {
        const res = await previewDatasetSql({
          ...this.sqlPreviewForm,
          params: { ...this.sqlPreviewParamValues }
        })
        const data = res.data || {}
        this.sqlPreviewColumns = data.columns || []
        this.sqlPreviewRows = data.rows || []
        this.sqlPreviewElapsed = data.elapsedMs ?? null
        this.sqlPreviewLimit = data.limit || this.sqlPreviewForm.limit
      } catch (e) {
        this.sqlPreviewColumns = []
        this.sqlPreviewRows = []
        this.sqlPreviewError = this.errorMessage(e)
      } finally {
        this.sqlPreviewLoading = false
      }
    },
    resetSqlPreview() {
      this.sqlPreviewError = ''
      this.sqlPreviewElapsed = null
      this.sqlPreviewParams = []
      this.sqlPreviewParamValues = {}
      this.sqlPreviewColumns = []
      this.sqlPreviewRows = []
      this.sqlPreviewLoading = false
      this.sqlPreviewParsing = false
    },
    errorMessage(error) {
      return error?.response?.data?.msg || error?.response?.data?.message || error?.message || '操作失败'
    },
    normalizeDatasetForSubmit(row) {
      return {
        ...row,
        datasetType: row?.datasetType || 'DETAIL_SQL',
        sqlText: this.decodeSqlEntities(row?.sqlText)
      }
    },
    datasetTypeLabel(value) {
      return this.datasetTypeOptions.find(item => item.value === value)?.label || value || '明细数据集'
    },
    datasetTypeDescription(value) {
      return this.datasetTypeOptions.find(item => item.value === value)?.description || ''
    },
    datasetTypeTagType(value) {
      return value === 'AGGREGATED_SQL' ? 'warning' : 'success'
    },
    decodeSqlEntities(value) {
      if (!value) {
        return value
      }
      let text = String(value)
      for (let i = 0; i < 3; i++) {
        const next = text
          .replace(/&amp;/g, '&')
          .replace(/&gt;/g, '>')
          .replace(/&lt;/g, '<')
          .replace(/&quot;/g, '"')
          .replace(/&#34;/g, '"')
          .replace(/&#39;|&apos;/g, "'")
          .replace(/&nbsp;/g, ' ')
        if (next === text) {
          break
        }
        text = next
      }
      return text
    },
    isSystemField(field) {
      const name = String(field?.fieldName || '')
      return field?.systemFlag === 1 || ['orgId', 'org_id', 'securityLevel', 'security_level', 'userId', 'user_id', 'deptId', 'dept_id'].includes(name)
    }
  }
}
</script>

<style scoped>
.dialog-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}

.option-meta {
  float: right;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.sql-preview-dialog :deep(.el-dialog__body) {
  max-height: calc(100vh - 150px);
  padding: 12px;
  overflow: auto;
  background: #f6f8fb;
}

.sql-preview-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(300px, 360px);
  gap: 12px;
}

.sql-preview-section {
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: #fff;
}

.sql-preview-result-section {
  grid-column: 1 / -1;
}

.sql-preview-section__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.sql-preview-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.sql-preview-actions :deep(.el-input-number) {
  width: 120px;
}

.sql-preview-alert {
  margin-bottom: 10px;
}

.sql-preview-param-form {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 12px;
}

.sql-preview-meta {
  margin-bottom: 10px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

@media (max-width: 980px) {
  .sql-preview-layout,
  .sql-preview-param-form {
    grid-template-columns: 1fr;
  }
}
</style>

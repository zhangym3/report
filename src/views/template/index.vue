<template>
  <div class="panel">
    <div class="panel-title">报表模板</div>
    <el-form :inline="true">
      <el-form-item label="报表名称">
        <el-input v-model="query.keyword" placeholder="请输入报表名称" clearable />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable>
          <el-option label="草稿" value="DRAFT" />
          <el-option label="已发布" value="PUBLISHED" />
          <el-option label="已停用" value="DISABLED" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadRows">
          <el-icon><Search /></el-icon>
          <span>查询</span>
        </el-button>
        <el-button v-if="can('report:template:add')" @click="openCreate">
          <el-icon><Plus /></el-icon>
          <span>新建模板</span>
        </el-button>
      </el-form-item>
    </el-form>
    <el-table v-loading="loading" :data="rows" border empty-text="暂无报表模板">
      <el-table-column prop="templateCode" label="模板编码" min-width="180" />
      <el-table-column prop="templateName" label="模板名称" min-width="180">
        <template #default="{ row }">
          <span class="template-name-link" @dblclick="previewReport(row)">
            {{ row.templateName || row.templateCode }}
          </span>
        </template>
      </el-table-column>
      <el-table-column prop="datasetCode" label="数据集编码" min-width="220" />
      <el-table-column prop="categoryName" label="分类" width="130" />
      <el-table-column prop="permissionCode" label="权限编码" min-width="240" />
      <el-table-column prop="aiEnabled" label="AI预留" width="100" />
      <el-table-column prop="status" label="状态" width="100" />
      <el-table-column label="操作" width="340" fixed="right">
        <template #default="{ row }">
          <el-button v-if="can('report:template:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button v-if="can('report:template:edit')" link type="primary" @click="openDesigner(row)">设计</el-button>
          <el-button v-if="can('report:template:edit')" link type="primary" @click="openDesign(row)">高级配置</el-button>
          <el-button v-if="can('report:template:publish')" link type="primary" @click="publish(row)">发布</el-button>
          <el-button v-if="row.status === 'PUBLISHED' && can('report:template:query')" link type="success" @click="copyMenuLink(row)">菜单链接</el-button>
          <el-button v-if="can('report:template:remove')" link type="danger" @click="removeTemplate(row)">删除</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog
      v-model="previewVisible"
      :title="previewTitle"
      width="86%"
      top="3vh"
      class="template-preview-dialog"
      destroy-on-close
      append-to-body
    >
      <ReportQuery
        v-if="previewVisible && previewTemplateCode"
        :key="previewTemplateCode"
        embedded
        :fixed-template-code="previewTemplateCode"
        :auto-run="true"
      />
    </el-dialog>
    <el-dialog v-model="dialogVisible" title="报表模板配置" width="760px">
      <el-form label-width="120px">
        <el-form-item label="模板编码"><el-input v-model="form.templateCode" /></el-form-item>
        <el-form-item label="模板名称"><el-input v-model="form.templateName" /></el-form-item>
        <el-form-item label="数据集编码" required>
          <el-select
            v-model="form.datasetCode"
            filterable
            clearable
            placeholder="请选择数据集"
            style="width: 100%"
          >
            <el-option
              v-for="item in datasetOptions"
              :key="item.datasetCode"
              :label="datasetOptionLabel(item)"
              :value="item.datasetCode"
            >
              <span>{{ item.datasetName || item.datasetCode }}</span>
              <span class="option-meta">{{ item.datasetCode }} · {{ item.status }}</span>
            </el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="权限编码" required><el-input v-model="form.permissionCode" placeholder="例如 report:archive:summary:view" /></el-form-item>
        <el-form-item label="AI启用">
          <el-switch v-model="form.aiEnabled" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="AI别名"><el-input v-model="form.aiAliases" /></el-form-item>
        <el-form-item label="业务边界"><el-input v-model="form.businessBoundary" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button v-if="can('report:template:add') || can('report:template:edit')" type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="designVisible" title="报表设计配置" width="92%">
      <el-tabs>
        <el-tab-pane label="过滤条件">
          <el-button @click="addFilter">新增过滤条件</el-button>
          <el-table :data="design.filters" border style="margin-top: 12px">
            <el-table-column min-width="160"><template #header><span class="required-label">编码</span></template><template #default="{ row, $index }"><el-input v-model="row.filterCode" placeholder="如 deptCode" clearable /><div v-if="getRowError('filters', $index, 'filterCode')" class="field-error">{{ getRowError('filters', $index, 'filterCode') }}</div></template></el-table-column>
            <el-table-column min-width="160"><template #header><span class="required-label">名称</span></template><template #default="{ row, $index }"><el-input v-model="row.filterLabel" placeholder="查询项名称" clearable /><div v-if="getRowError('filters', $index, 'filterLabel')" class="field-error">{{ getRowError('filters', $index, 'filterLabel') }}</div></template></el-table-column>
            <el-table-column min-width="160"><template #header><span class="required-label">字段</span></template><template #default="{ row, $index }"><el-input v-model="row.fieldName" placeholder="数据集字段" clearable /><div v-if="getRowError('filters', $index, 'fieldName')" class="field-error">{{ getRowError('filters', $index, 'fieldName') }}</div></template></el-table-column>
            <el-table-column width="150"><template #header><span class="required-label">操作符</span></template><template #default="{ row, $index }"><el-select v-model="row.operatorCode" placeholder="请选择"><el-option label="等于" value="EQ" /><el-option label="包含" value="LIKE" /><el-option label="任一匹配" value="IN" /><el-option label="区间" value="BETWEEN" /><el-option label="大于等于" value="GE" /><el-option label="小于等于" value="LE" /><el-option label="大于" value="GT" /><el-option label="小于" value="LT" /></el-select><div v-if="getRowError('filters', $index, 'operatorCode')" class="field-error">{{ getRowError('filters', $index, 'operatorCode') }}</div></template></el-table-column>
            <el-table-column width="150"><template #header><span class="required-label">组件</span></template><template #default="{ row, $index }"><el-select v-model="row.componentType" placeholder="请选择"><el-option label="输入框" value="INPUT" /><el-option label="日期" value="DATE" /><el-option label="日期范围" value="DATE_RANGE" /><el-option label="下拉" value="SELECT" /></el-select><div v-if="getRowError('filters', $index, 'componentType')" class="field-error">{{ getRowError('filters', $index, 'componentType') }}</div></template></el-table-column>
            <el-table-column label="选项" min-width="220"><template #default="{ row }"><el-input v-if="row.componentType === 'SELECT'" v-model="row.optionText" type="textarea" :rows="2" placeholder="每行一个；可写 值=显示名" /><span v-else class="muted-text">-</span></template></el-table-column>
            <el-table-column label="默认值" min-width="260">
              <template #default="{ row }">
                <el-select v-if="row.componentType === 'DATE'" v-model="row.defaultValue" clearable placeholder="无默认值">
                  <el-option v-for="option in relativeDateOptions" :key="option.value" :label="option.label" :value="option.value" />
                </el-select>
                <div v-else-if="row.componentType === 'DATE_RANGE'" class="date-default-range">
                  <el-select
                    :model-value="dateRangeDefaultPart(row, 'start')"
                    clearable
                    placeholder="开始"
                    @change="value => setDateRangeDefaultPart(row, 'start', value)"
                  >
                    <el-option v-for="option in relativeDateOptions" :key="option.value" :label="option.label" :value="option.value" />
                  </el-select>
                  <el-select
                    :model-value="dateRangeDefaultPart(row, 'end')"
                    clearable
                    placeholder="结束"
                    @change="value => setDateRangeDefaultPart(row, 'end', value)"
                  >
                    <el-option v-for="option in relativeDateOptions" :key="option.value" :label="option.label" :value="option.value" />
                  </el-select>
                </div>
                <span v-else class="muted-text">-</span>
              </template>
            </el-table-column>
            <el-table-column label="必填" width="90"><template #default="{ row }"><el-switch v-model="row.requiredFlag" :active-value="1" :inactive-value="0" /></template></el-table-column>
            <el-table-column label="操作" width="190" fixed="right"><template #default="{ $index }"><div class="design-row-actions"><el-button link type="primary" :disabled="!canMoveDesignRow('filters', $index, -1)" @click="moveDesignRow('filters', $index, -1)"><el-icon><Top /></el-icon><span>上移</span></el-button><el-button link type="primary" :disabled="!canMoveDesignRow('filters', $index, 1)" @click="moveDesignRow('filters', $index, 1)"><el-icon><Bottom /></el-icon><span>下移</span></el-button><el-button link type="danger" @click="removeDesignRow('filters', $index)"><el-icon><Delete /></el-icon><span>删除</span></el-button></div></template></el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="维度">
          <el-button @click="addDimension">新增维度</el-button>
          <el-table :data="design.dimensions" border style="margin-top: 12px">
            <el-table-column min-width="160"><template #header><span class="required-label">编码</span></template><template #default="{ row, $index }"><el-input v-model="row.dimensionCode" placeholder="如 month" clearable /><div v-if="getRowError('dimensions', $index, 'dimensionCode')" class="field-error">{{ getRowError('dimensions', $index, 'dimensionCode') }}</div></template></el-table-column>
            <el-table-column min-width="160"><template #header><span class="required-label">名称</span></template><template #default="{ row, $index }"><el-input v-model="row.dimensionLabel" placeholder="维度名称" clearable /><div v-if="getRowError('dimensions', $index, 'dimensionLabel')" class="field-error">{{ getRowError('dimensions', $index, 'dimensionLabel') }}</div></template></el-table-column>
            <el-table-column min-width="160"><template #header><span class="required-label">字段</span></template><template #default="{ row, $index }"><el-input v-model="row.fieldName" placeholder="分组字段" clearable /><div v-if="getRowError('dimensions', $index, 'fieldName')" class="field-error">{{ getRowError('dimensions', $index, 'fieldName') }}</div></template></el-table-column>
            <el-table-column label="粒度" width="140"><template #default="{ row }"><el-input v-model="row.granularity" placeholder="可选" clearable /></template></el-table-column>
            <el-table-column label="格式化" width="170"><template #default="{ row }"><el-select v-model="row.formatPattern" placeholder="原值" clearable><el-option v-for="option in dimensionFormatOptions" :key="option.value" :label="option.label" :value="option.value" /></el-select></template></el-table-column>
            <el-table-column label="默认" width="90"><template #default="{ row }"><el-switch v-model="row.defaultFlag" :active-value="1" :inactive-value="0" /></template></el-table-column>
            <el-table-column label="操作" width="190" fixed="right"><template #default="{ $index }"><div class="design-row-actions"><el-button link type="primary" :disabled="!canMoveDesignRow('dimensions', $index, -1)" @click="moveDesignRow('dimensions', $index, -1)"><el-icon><Top /></el-icon><span>上移</span></el-button><el-button link type="primary" :disabled="!canMoveDesignRow('dimensions', $index, 1)" @click="moveDesignRow('dimensions', $index, 1)"><el-icon><Bottom /></el-icon><span>下移</span></el-button><el-button link type="danger" @click="removeDesignRow('dimensions', $index)"><el-icon><Delete /></el-icon><span>删除</span></el-button></div></template></el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="指标">
          <el-button @click="addMetric">新增指标</el-button>
          <el-table :data="design.metrics" border style="margin-top: 12px">
            <el-table-column min-width="160"><template #header><span class="required-label">编码</span></template><template #default="{ row, $index }"><el-input v-model="row.metricCode" placeholder="如 totalAmount" clearable /><div v-if="getRowError('metrics', $index, 'metricCode')" class="field-error">{{ getRowError('metrics', $index, 'metricCode') }}</div></template></el-table-column>
            <el-table-column min-width="160"><template #header><span class="required-label">名称</span></template><template #default="{ row, $index }"><el-input v-model="row.metricLabel" placeholder="指标名称" clearable /><div v-if="getRowError('metrics', $index, 'metricLabel')" class="field-error">{{ getRowError('metrics', $index, 'metricLabel') }}</div></template></el-table-column>
            <el-table-column min-width="160"><template #header><span class="required-label">字段</span></template><template #default="{ row, $index }"><el-input v-model="row.fieldName" placeholder="聚合字段" clearable /><div v-if="getRowError('metrics', $index, 'fieldName')" class="field-error">{{ getRowError('metrics', $index, 'fieldName') }}</div></template></el-table-column>
            <el-table-column width="170"><template #header><span class="required-label">函数</span></template><template #default="{ row, $index }"><el-select v-model="row.metricType" placeholder="请选择"><el-option label="COUNT" value="COUNT" /><el-option label="COUNT_DISTINCT" value="COUNT_DISTINCT" /><el-option label="SUM" value="SUM" /><el-option label="AVG" value="AVG" /><el-option label="MAX" value="MAX" /><el-option label="MIN" value="MIN" /></el-select><div v-if="getRowError('metrics', $index, 'metricType')" class="field-error">{{ getRowError('metrics', $index, 'metricType') }}</div></template></el-table-column>
            <el-table-column label="下钻" width="90"><template #default="{ row }"><el-switch v-model="row.drillEnabled" :active-value="1" :inactive-value="0" /></template></el-table-column>
            <el-table-column label="操作" width="190" fixed="right"><template #default="{ $index }"><div class="design-row-actions"><el-button link type="primary" :disabled="!canMoveDesignRow('metrics', $index, -1)" @click="moveDesignRow('metrics', $index, -1)"><el-icon><Top /></el-icon><span>上移</span></el-button><el-button link type="primary" :disabled="!canMoveDesignRow('metrics', $index, 1)" @click="moveDesignRow('metrics', $index, 1)"><el-icon><Bottom /></el-icon><span>下移</span></el-button><el-button link type="danger" @click="removeDesignRow('metrics', $index)"><el-icon><Delete /></el-icon><span>删除</span></el-button></div></template></el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane label="展示列">
          <el-button @click="addColumn">新增展示列</el-button>
          <el-table :data="design.columns" border style="margin-top: 12px">
            <el-table-column min-width="160"><template #header><span class="required-label">编码</span></template><template #default="{ row, $index }"><el-input v-model="row.columnCode" placeholder="如 patientName" clearable /><div v-if="getRowError('columns', $index, 'columnCode')" class="field-error">{{ getRowError('columns', $index, 'columnCode') }}</div></template></el-table-column>
            <el-table-column min-width="160"><template #header><span class="required-label">名称</span></template><template #default="{ row, $index }"><el-input v-model="row.columnLabel" placeholder="列名" clearable /><div v-if="getRowError('columns', $index, 'columnLabel')" class="field-error">{{ getRowError('columns', $index, 'columnLabel') }}</div></template></el-table-column>
            <el-table-column min-width="160"><template #header><span class="required-label">字段</span></template><template #default="{ row, $index }"><el-input v-model="row.fieldName" placeholder="展示字段" clearable /><div v-if="getRowError('columns', $index, 'fieldName')" class="field-error">{{ getRowError('columns', $index, 'fieldName') }}</div></template></el-table-column>
            <el-table-column label="宽度" width="120"><template #default="{ row }"><el-input-number v-model="row.width" :min="80" :max="600" /></template></el-table-column>
            <el-table-column label="格式化" width="170"><template #default="{ row }"><el-select v-model="row.formatPattern" placeholder="原值" clearable><el-option v-for="option in columnFormatOptions" :key="option.value" :label="option.label" :value="option.value" /></el-select></template></el-table-column>
            <el-table-column label="敏感" width="90"><template #default="{ row }"><el-switch v-model="row.sensitiveFlag" :active-value="1" :inactive-value="0" @change="syncColumnMaskPattern(row)" /></template></el-table-column>
            <el-table-column label="脱敏" width="140"><template #default="{ row }"><el-select v-if="row.sensitiveFlag === 1" v-model="row.maskPattern" placeholder="请选择"><el-option v-for="option in maskPatternOptions" :key="option.value" :label="option.label" :value="option.value" /></el-select><span v-else class="muted-text">-</span></template></el-table-column>
            <el-table-column label="显示" width="90"><template #default="{ row }"><el-switch v-model="row.visibleFlag" :active-value="1" :inactive-value="0" /></template></el-table-column>
            <el-table-column label="操作" width="190" fixed="right"><template #default="{ $index }"><div class="design-row-actions"><el-button link type="primary" :disabled="!canMoveDesignRow('columns', $index, -1)" @click="moveDesignRow('columns', $index, -1)"><el-icon><Top /></el-icon><span>上移</span></el-button><el-button link type="primary" :disabled="!canMoveDesignRow('columns', $index, 1)" @click="moveDesignRow('columns', $index, 1)"><el-icon><Bottom /></el-icon><span>下移</span></el-button><el-button link type="danger" @click="removeDesignRow('columns', $index)"><el-icon><Delete /></el-icon><span>删除</span></el-button></div></template></el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
      <template #footer>
        <el-button @click="designVisible = false">取消</el-button>
        <el-button v-if="can('report:template:edit')" type="primary" @click="saveDesign">保存设计</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import { Bottom, Delete, Plus, Search, Top } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { deleteTemplate, getTemplateDesign, getTemplateMenuLink, listReportDatasets, listReportTemplates, publishTemplate, saveTemplate, saveTemplateDesign } from '@/api/report'
import ReportQuery from '@/views/query/index.vue'
import { hasPermi } from '@/utils/permission'

export default {
  name: 'ReportTemplate',
  components: {
    Delete,
    Bottom,
    Plus,
    Search,
    Top,
    ReportQuery
  },
  data() {
    return {
      query: {
        keyword: '',
        status: ''
      },
      loading: false,
      dialogVisible: false,
      designVisible: false,
      previewVisible: false,
      previewTemplateCode: '',
      previewTemplateName: '',
      rows: [],
      datasetOptions: [],
      form: {},
      design: { templateCode: '', filters: [], dimensions: [], metrics: [], columns: [] },
      dimensionFormatOptions: [
        { label: '原值', value: 'RAW' },
        { label: '年份 YYYY', value: 'YEAR' },
        { label: '月份 YYYY-MM', value: 'MONTH' },
        { label: '日期 YYYY-MM-DD', value: 'DATE' },
        { label: '日期时间', value: 'DATETIME' }
      ],
      columnFormatOptions: [
        { label: '原值', value: 'RAW' },
        { label: '年份 YYYY', value: 'YEAR' },
        { label: '月份 YYYY-MM', value: 'MONTH' },
        { label: '日期 YYYY-MM-DD', value: 'DATE' },
        { label: '日期时间', value: 'DATETIME' },
        { label: '整数', value: 'NUMBER' },
        { label: '两位小数', value: 'NUMBER_2' },
        { label: '金额', value: 'AMOUNT' },
        { label: '百分比', value: 'PERCENT' }
      ],
      relativeDateOptions: [
        { label: '今天', value: 'TODAY' },
        { label: '昨天', value: 'YESTERDAY' },
        { label: '一周前', value: 'ONE_WEEK_AGO' },
        { label: '一个月前', value: 'ONE_MONTH_AGO' },
        { label: '本月第一天', value: 'CURRENT_MONTH_START' },
        { label: '本月最后一天', value: 'CURRENT_MONTH_END' },
        { label: '上月第一天', value: 'PREVIOUS_MONTH_START' },
        { label: '上月最后一天', value: 'PREVIOUS_MONTH_END' }
      ],
      maskPatternOptions: [
        { label: '姓名', value: 'NAME' },
        { label: '手机号', value: 'PHONE' },
        { label: '证件号', value: 'ID_CARD' },
        { label: '邮箱', value: 'EMAIL' },
        { label: '银行卡', value: 'BANK_CARD' },
        { label: '全部隐藏', value: 'FULL' }
      ],
      designErrors: {}
    }
  },
  computed: {
    previewTitle() {
      return `报表预览：${this.previewTemplateName || this.previewTemplateCode}`
    }
  },
  mounted() {
    this.loadRows()
    this.loadDatasetOptions()
  },
  methods: {
    can(permission) {
      return hasPermi(permission)
    },
    async loadRows() {
      this.loading = true
      try {
        const res = await listReportTemplates(this.query)
        this.rows = res.data?.rows || []
      } finally {
        this.loading = false
      }
    },
    async loadDatasetOptions() {
      const res = await listReportDatasets({ pageSize: 1000 })
      this.datasetOptions = res.data?.rows || []
    },
    datasetOptionLabel(item) {
      if (!item) {
        return ''
      }
      return `${item.datasetName || item.datasetCode}（${item.datasetCode}）`
    },
    openCreate() {
      if (!this.datasetOptions.length) {
        this.loadDatasetOptions()
      }
      this.form = { templateType: 'TABLE', status: 'DRAFT', aiEnabled: 0, layoutConfig: '{}' }
      this.dialogVisible = true
    },
    openEdit(row) {
      if (!this.datasetOptions.length) {
        this.loadDatasetOptions()
      }
      this.form = { ...row }
      this.dialogVisible = true
    },
    async save() {
      if (!this.form.datasetCode || !this.form.datasetCode.trim()) {
        ElMessage.warning('请选择数据集编码')
        return
      }
      if (!this.form.permissionCode || !this.form.permissionCode.trim()) {
        ElMessage.warning('请填写权限编码')
        return
      }
      await saveTemplate(this.form)
      ElMessage.success('已保存')
      this.dialogVisible = false
      this.loadRows()
    },
    async publish(row) {
      await publishTemplate(row.templateCode)
      ElMessage.success('已发布并生成知识文档')
      this.loadRows()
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
    async removeTemplate(row) {
      await ElMessageBox.confirm(
        `确认删除报表模板「${row.templateName || row.templateCode}」吗？`,
        '删除确认',
        {
          confirmButtonText: '删除',
          cancelButtonText: '取消',
          type: 'warning',
          confirmButtonClass: 'el-button--danger'
        }
      )
      await deleteTemplate(row.id)
      ElMessage.success('已删除')
      this.loadRows()
    },
    openDesigner(row) {
      this.$router.push(`/designer/${row.templateCode}`)
    },
    previewReport(row) {
      if (!row?.templateCode) {
        return
      }
      if (!this.can('report:query:view')) {
        ElMessage.warning('暂无报表预览权限')
        return
      }
      if (row.status !== 'PUBLISHED') {
        ElMessage.warning('请先发布报表模板后再预览')
        return
      }
      this.previewTemplateCode = row.templateCode
      this.previewTemplateName = row.templateName || row.templateCode
      this.previewVisible = true
    },
    async openDesign(row) {
      const res = await getTemplateDesign(row.templateCode)
      this.design = res.data || { templateCode: row.templateCode, filters: [], dimensions: [], metrics: [], columns: [] }
      this.design.filters = (this.design.filters || []).map(filter => ({
        ...filter,
        operatorCode: filter.operatorCode || 'EQ',
        componentType: filter.componentType || 'INPUT',
        defaultValue: filter.defaultValue || '',
        optionsConfig: filter.optionsConfig || '{}',
        optionText: this.optionsConfigToText(filter.optionsConfig)
      }))
      this.designErrors = {}
      this.designVisible = true
    },
    async saveDesign() {
      if (!this.validateDesign()) {
        ElMessage.warning('请补全设计配置中的必填项')
        return
      }
      const payload = {
        ...this.design,
        filters: (this.design.filters || []).map(filter => {
          const { optionText, ...rest } = filter
          return {
            ...rest,
            defaultValue: this.normalizeFilterDefaultValue(filter),
            optionsConfig: filter.componentType === 'SELECT' ? this.optionTextToConfig(optionText) : '{}'
          }
        })
      }
      await saveTemplateDesign(this.design.templateCode, payload)
      ElMessage.success('设计配置已保存')
      this.designVisible = false
    },
    addFilter() {
      this.design.filters.push({ filterCode: '', filterLabel: '', operatorCode: 'EQ', componentType: 'INPUT', requiredFlag: 0, defaultValue: '', optionsConfig: '{}', optionText: '', sortNo: this.design.filters.length })
    },
    addDimension() {
      this.design.dimensions.push({ dimensionCode: '', dimensionLabel: '', dimensionType: 'FIELD', formatPattern: 'RAW', defaultFlag: 0, sortNo: this.design.dimensions.length })
    },
    addMetric() {
      this.design.metrics.push({ metricCode: '', metricLabel: '', metricType: 'COUNT', drillEnabled: 0, sortNo: this.design.metrics.length })
    },
    addColumn() {
      this.design.columns.push({ columnCode: '', columnLabel: '', columnType: 'FIELD', formatPattern: 'RAW', sensitiveFlag: 0, maskPattern: '', visibleFlag: 1, width: 140, sortNo: this.design.columns.length })
    },
    syncColumnMaskPattern(column) {
      if (!column) {
        return
      }
      if (Number(column.sensitiveFlag) === 1) {
        column.maskPattern = column.maskPattern || 'FULL'
      } else {
        column.maskPattern = ''
      }
    },
    parseDateRangeDefault(value) {
      if (!value) {
        return { start: '', end: '' }
      }
      try {
        const parsed = typeof value === 'string' ? JSON.parse(value) : value
        return { start: parsed?.start || '', end: parsed?.end || '' }
      } catch (e) {
        const parts = String(value).split(',').map(item => item.trim())
        return { start: parts[0] || '', end: parts[1] || '' }
      }
    },
    stringifyDateRangeDefault(value) {
      const start = value?.start || ''
      const end = value?.end || ''
      return start || end ? JSON.stringify({ start, end }) : ''
    },
    dateRangeDefaultPart(row, part) {
      return this.parseDateRangeDefault(row?.defaultValue)[part] || ''
    },
    setDateRangeDefaultPart(row, part, value) {
      const current = this.parseDateRangeDefault(row.defaultValue)
      current[part] = value || ''
      row.defaultValue = this.stringifyDateRangeDefault(current)
    },
    normalizeFilterDefaultValue(filter) {
      if (!['DATE', 'DATE_RANGE'].includes(filter?.componentType)) {
        return ''
      }
      if (filter.componentType === 'DATE_RANGE') {
        return this.stringifyDateRangeDefault(this.parseDateRangeDefault(filter.defaultValue))
      }
      return this.relativeDateOptions.some(option => option.value === filter.defaultValue) ? filter.defaultValue : ''
    },
    removeDesignRow(type, index) {
      this.design[type].splice(index, 1)
      this.designErrors = {}
      this.normalizeDesignSort(type)
    },
    canMoveDesignRow(type, index, offset) {
      const rows = this.design[type] || []
      const targetIndex = index + offset
      return index >= 0 && targetIndex >= 0 && targetIndex < rows.length
    },
    moveDesignRow(type, index, offset) {
      if (!this.canMoveDesignRow(type, index, offset)) {
        return
      }
      const rows = this.design[type]
      const targetIndex = index + offset
      const [moved] = rows.splice(index, 1)
      rows.splice(targetIndex, 0, moved)
      this.designErrors = {}
      this.normalizeDesignSort(type)
    },
    normalizeDesignSort(type) {
      ;(this.design[type] || []).forEach((item, itemIndex) => {
        item.sortNo = itemIndex
      })
    },
    getRowError(type, index, field) {
      return this.designErrors?.[type]?.[index]?.[field] || ''
    },
    optionsConfigToText(optionsConfig) {
      try {
        const config = typeof optionsConfig === 'string' ? JSON.parse(optionsConfig || '{}') : (optionsConfig || {})
        const options = Array.isArray(config.options) ? config.options : []
        return options.map(option => {
          if (typeof option === 'string') {
            return option
          }
          return option.label && option.value && option.label !== option.value ? `${option.value}=${option.label}` : (option.value || option.label || '')
        }).filter(Boolean).join('\n')
      } catch (e) {
        return ''
      }
    },
    optionTextToConfig(optionText) {
      const options = String(optionText || '')
        .split(/\r?\n/)
        .map(item => item.trim())
        .filter(Boolean)
        .map(item => {
          const index = item.indexOf('=')
          if (index > 0) {
            return { value: item.slice(0, index).trim(), label: item.slice(index + 1).trim() }
          }
          return { value: item, label: item }
        })
      return JSON.stringify({ options })
    },
    validateDesign() {
      const requiredFields = {
        filters: ['filterCode', 'filterLabel', 'fieldName', 'operatorCode', 'componentType'],
        dimensions: ['dimensionCode', 'dimensionLabel', 'fieldName'],
        metrics: ['metricCode', 'metricLabel', 'fieldName', 'metricType'],
        columns: ['columnCode', 'columnLabel', 'fieldName']
      }
      const labels = {
        filterCode: '请填写编码',
        filterLabel: '请填写名称',
        fieldName: '请填写字段',
        operatorCode: '请选择操作符',
        componentType: '请选择组件',
        dimensionCode: '请填写编码',
        dimensionLabel: '请填写名称',
        metricCode: '请填写编码',
        metricLabel: '请填写名称',
        metricType: '请选择函数',
        columnCode: '请填写编码',
        columnLabel: '请填写名称'
      }
      const errors = {}
      Object.keys(requiredFields).forEach(type => {
        errors[type] = []
        ;(this.design[type] || []).forEach((row, index) => {
          const rowErrors = {}
          requiredFields[type].forEach(field => {
            if (row[field] === undefined || row[field] === null || String(row[field]).trim() === '') {
              rowErrors[field] = labels[field] || '必填'
            }
          })
          errors[type][index] = rowErrors
        })
      })
      this.designErrors = errors
      return !Object.values(errors).some(group => group.some(row => Object.keys(row).length))
    }
  }
}
</script>

<style scoped>
.required-label::before {
  content: "*";
  margin-right: 4px;
  color: var(--el-color-danger);
}

.field-error {
  margin-top: 4px;
  color: var(--el-color-danger);
  font-size: 13px;
  line-height: 18px;
}

.option-meta {
  float: right;
  margin-left: 12px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.muted-text {
  color: var(--el-text-color-secondary);
}

.design-row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: center;
}

.template-name-link {
  color: var(--el-color-primary);
  cursor: pointer;
  user-select: none;
}

.template-name-link:hover {
  text-decoration: underline;
}

:global(.template-preview-dialog.el-dialog) {
  display: flex;
  max-height: calc(100vh - 6vh);
  height: calc(100vh - 6vh);
  flex-direction: column;
  overflow: hidden;
}

:global(.template-preview-dialog .el-dialog__body) {
  flex: 1 1 auto;
  min-height: 0;
  max-height: none;
  padding: 10px 14px 16px;
  overflow-x: hidden;
  overflow-y: auto;
  background: #f4f8fb;
}

:global(.template-preview-dialog .el-dialog__header) {
  flex: 0 0 auto;
}

:global(.template-preview-dialog .report-runtime-page) {
  min-height: 0;
  padding-bottom: 24px;
}

:global(.template-preview-dialog .panel) {
  border-radius: 8px;
}
</style>

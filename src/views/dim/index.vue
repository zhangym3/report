<template>
  <div class="dim-page">
    <section class="panel">
      <div class="panel-title">码表管理</div>
      <el-form :inline="true" class="toolbar">
        <el-form-item label="关键字">
          <el-input v-model="query.keyword" placeholder="名称/字段/ID" clearable />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="query.isValid" placeholder="全部" clearable>
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="loadRows">
            <el-icon><Search /></el-icon>
            <span>查询</span>
          </el-button>
          <el-button v-if="can('report:dim:add')" @click="openCreate">
            <el-icon><Plus /></el-icon>
            <span>新增码表</span>
          </el-button>
        </el-form-item>
      </el-form>

      <el-table v-loading="loading" :data="rows" border empty-text="暂无码表">
        <el-table-column prop="dimId" label="ID" width="86" />
        <el-table-column prop="dimName" label="码表名称" min-width="160" />
        <el-table-column label="数据源" min-width="150">
          <template #default="{ row }">
            {{ dataSourceName(row.sourceCode) }}
          </template>
        </el-table-column>
        <el-table-column label="类型" width="110">
          <template #default="{ row }">
            <el-tag :type="row.dimType === 'TREE' ? 'success' : 'info'">{{ row.dimType === 'TREE' ? '树形码表' : '普通码表' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="dimKeyCol" label="码值字段" min-width="130" />
        <el-table-column prop="dimValueCol" label="显示字段" min-width="130" />
        <el-table-column prop="relCol" label="父级关联字段" min-width="130" />
        <el-table-column prop="dimOrderCol" label="排序字段" min-width="120" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.isValid === 1 ? 'success' : 'info'">{{ row.isValid === 1 ? '启用' : '停用' }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="230" fixed="right">
          <template #default="{ row }">
            <el-button v-if="can('report:dim:query')" link type="primary" @click="preview(row)">预览</el-button>
            <el-button v-if="can('report:dim:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button v-if="can('report:dim:edit')" link :type="row.isValid === 1 ? 'warning' : 'success'" @click="toggleValid(row)">
              {{ row.isValid === 1 ? '停用' : '启用' }}
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <el-dialog v-model="dialogVisible" title="码表定义" width="980px">
      <el-form label-width="116px">
        <el-row :gutter="14">
          <el-col :span="12">
            <el-form-item label="码表名称">
              <el-input v-model.trim="form.dimName" placeholder="例如：归档状态" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="状态">
              <el-switch v-model="form.isValid" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="数据源">
          <el-select
            v-model="form.sourceCode"
            filterable
            clearable
            placeholder="默认报表库"
            style="width: 100%"
          >
            <el-option label="默认报表库" value="" />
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
        <el-form-item label="码表类型">
          <el-radio-group v-model="form.dimType">
            <el-radio-button label="FLAT">普通码表</el-radio-button>
            <el-radio-button label="TREE">树形码表</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-row :gutter="14">
          <el-col :span="8">
            <el-form-item label="码值字段">
              <el-input v-model.trim="form.dimKeyCol" placeholder="如 status_code" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="显示字段">
              <el-input v-model.trim="form.dimValueCol" placeholder="如 status_name" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="ID字段">
              <el-input v-model.trim="form.dimIdCol" placeholder="默认使用码值字段" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="14">
          <el-col :span="8">
            <el-form-item label="父级关联字段">
              <el-input v-model.trim="form.relCol" placeholder="如 parent_code" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="排序字段">
              <el-input v-model.trim="form.dimOrderCol" placeholder="如 sort_no" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="排序方向">
              <el-select v-model="form.dimSortDirection">
                <el-option label="升序 ASC" value="ASC" />
                <el-option label="降序 DESC" value="DESC" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="码表SQL">
          <el-input
            v-model="form.dimSql"
            type="textarea"
            :rows="10"
            placeholder="只允许 SELECT/WITH 查询；需要显式输出码值字段、显示字段、父级关联字段、排序字段"
          />
        </el-form-item>
        <div class="form-tip">
          SQL 示例：SELECT status_code, status_name, parent_code, sort_no FROM dim_archive_status WHERE enabled = 1；树形码表需要输出并配置父级关联字段。
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button :loading="previewing" @click="preview(form)">预览码值</el-button>
        <el-button v-if="can('report:dim:add') || can('report:dim:edit')" type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="previewVisible" title="码值预览" width="760px">
      <el-form :inline="true" class="toolbar">
        <el-form-item label="父级值">
          <el-input v-model="previewQuery.parentValue" placeholder="用于级联过滤，可为空" clearable />
        </el-form-item>
        <el-form-item>
          <el-button :loading="previewing" @click="preview(currentPreviewDim)">刷新</el-button>
        </el-form-item>
      </el-form>
      <el-table :data="previewRows" border empty-text="暂无码值">
        <el-table-column prop="id" label="ID" min-width="140" />
        <el-table-column prop="value" label="实际值" min-width="160" />
        <el-table-column prop="label" label="显示名" min-width="180" />
        <el-table-column prop="parentValue" label="父级值" min-width="160" />
      </el-table>
    </el-dialog>
  </div>
</template>

<script>
import { Plus, Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { listDataSources, listDimDefines, listDimOptions, saveDimDefine, updateDimDefineValid } from '@/api/report'
import { hasPermi } from '@/utils/permission'

export default {
  name: 'ReportDim',
  components: { Plus, Search },
  data() {
    return {
      loading: false,
      saving: false,
      previewing: false,
      dialogVisible: false,
      previewVisible: false,
      query: { keyword: '', isValid: undefined, pageNum: 1, pageSize: 200 },
      rows: [],
      datasourceOptions: [],
      form: this.emptyForm(),
      previewRows: [],
      previewQuery: { parentValue: '' },
      currentPreviewDim: null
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
    emptyForm() {
      return {
        dimName: '',
        dimType: 'FLAT',
        sourceCode: '',
        dimKeyCol: '',
        dimValueCol: '',
        dimOrderCol: '',
        dimSortDirection: 'ASC',
        relCol: '',
        dimSql: '',
        dimIdCol: '',
        isValid: 1
      }
    },
    dataSourceName(sourceCode) {
      if (!sourceCode) {
        return '默认报表库'
      }
      const item = this.datasourceOptions.find(source => source.sourceCode === sourceCode)
      return item ? `${item.sourceName || item.sourceCode}（${item.sourceCode}）` : sourceCode
    },
    async loadRows() {
      this.loading = true
      try {
        const res = await listDimDefines(this.query)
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
      this.form = this.emptyForm()
      this.dialogVisible = true
    },
    openEdit(row) {
      if (!this.datasourceOptions.length) {
        this.loadDatasourceOptions()
      }
      this.form = { ...this.emptyForm(), ...row }
      this.dialogVisible = true
    },
    async save() {
      this.saving = true
      try {
        await saveDimDefine(this.form)
        ElMessage.success('已保存')
        this.dialogVisible = false
        await this.loadRows()
      } finally {
        this.saving = false
      }
    },
    async toggleValid(row) {
      const next = row.isValid === 1 ? 0 : 1
      await updateDimDefineValid(row.dimId, next)
      ElMessage.success(next === 1 ? '已启用' : '已停用')
      await this.loadRows()
    },
    async preview(row) {
      if (!row?.dimId) {
        ElMessage.warning('请先保存码表定义后再预览')
        return
      }
      this.currentPreviewDim = row
      this.previewing = true
      try {
        const params = {
          parentValue: this.previewQuery.parentValue || undefined,
          limit: 200
        }
        const res = await listDimOptions(row.dimId, params)
        this.previewRows = res.data || []
        this.previewVisible = true
      } finally {
        this.previewing = false
      }
    }
  }
}
</script>

<style scoped>
.dim-page {
  min-width: 0;
}

.form-tip {
  margin: -8px 0 12px 116px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
  line-height: 1.6;
}

.option-meta {
  float: right;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}
</style>

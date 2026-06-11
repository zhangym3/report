<template>
  <div class="panel">
    <div class="panel-title">数据源管理</div>
    <el-form :inline="true" class="toolbar">
      <el-form-item label="关键字">
        <el-input v-model="query.keyword" placeholder="编码/名称" clearable />
      </el-form-item>
      <el-form-item label="状态">
        <el-select v-model="query.status" placeholder="全部" clearable>
          <el-option label="草稿" value="DRAFT" />
          <el-option label="启用" value="ENABLED" />
          <el-option label="停用" value="DISABLED" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadRows">
          <el-icon><Search /></el-icon>
          <span>查询</span>
        </el-button>
        <el-button v-if="can('report:datasource:add')" @click="openCreate">
          <el-icon><Plus /></el-icon>
          <span>新增数据源</span>
        </el-button>
      </el-form-item>
    </el-form>
    <el-table v-loading="loading" :data="rows" border empty-text="暂无数据源">
      <el-table-column prop="sourceCode" label="数据源编码" min-width="150" />
      <el-table-column prop="sourceName" label="数据源名称" min-width="160" />
      <el-table-column prop="dbType" label="类型" width="120" />
      <el-table-column prop="defaultSchema" label="Schema" width="140" />
      <el-table-column prop="rowLimit" label="行数上限" width="100" />
      <el-table-column prop="status" label="状态" width="100" />
      <el-table-column label="操作" width="210" fixed="right">
        <template #default="{ row }">
          <el-button v-if="can('report:datasource:edit')" link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button v-if="can('report:datasource:test')" link type="primary" @click="test(row)">测试</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" title="数据源配置" width="820px">
      <el-form label-width="120px">
        <el-form-item label="编码"><el-input v-model="form.sourceCode" /></el-form-item>
        <el-form-item label="名称"><el-input v-model="form.sourceName" /></el-form-item>
        <el-form-item label="数据库类型">
          <el-select v-model="form.dbType" placeholder="请选择数据库类型" style="width: 240px" @change="handleDbTypeChange">
            <el-option v-for="item in dbTypeOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
        </el-form-item>
        <el-row :gutter="12">
          <el-col :span="10">
            <el-form-item label="IP/主机">
              <el-input v-model.trim="form.host" placeholder="例如 127.0.0.1" @input="syncJdbcFromParts" />
            </el-form-item>
          </el-col>
          <el-col :span="6">
            <el-form-item label="端口">
              <el-input v-model.trim="form.port" placeholder="端口" @input="syncJdbcFromParts" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="数据库名">
              <el-input v-model.trim="form.databaseName" placeholder="数据库/服务名" @input="syncJdbcFromParts" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="JDBC URL">
          <el-input v-model="form.jdbcUrl" type="textarea" :rows="2" @input="jdbcManualEdited = true" />
          <div class="form-tip">
            默认根据数据库类型、IP、端口、数据库名自动生成；特殊参数可直接编辑 JDBC URL。
          </div>
        </el-form-item>
        <el-form-item label="用户名"><el-input v-model="form.username" /></el-form-item>
        <el-form-item label="密码"><el-input v-model="form.password" type="password" show-password /></el-form-item>
        <el-form-item label="Schema"><el-input v-model="form.defaultSchema" /></el-form-item>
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
        <el-button v-if="can('report:datasource:test')" @click="test(form)">测试连接</el-button>
        <el-button v-if="can('report:datasource:add') || can('report:datasource:edit')" type="primary" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import { Plus, Search } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { listDataSources, saveDataSource, testDataSource } from '@/api/report'
import { hasPermi } from '@/utils/permission'

export default {
  name: 'ReportDataSource',
  components: { Plus, Search },
  data() {
    return {
      loading: false,
      dialogVisible: false,
      query: { keyword: '', status: '' },
      rows: [],
      form: {},
      jdbcManualEdited: false,
      dbTypeOptions: [
        { label: 'PostgreSQL', value: 'POSTGRESQL', driver: 'org.postgresql.Driver', port: '5432', schema: 'public' },
        { label: 'MySQL', value: 'MYSQL', driver: 'com.mysql.cj.jdbc.Driver', port: '3306' }
      ]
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
        const res = await listDataSources(this.query)
        this.rows = res.data?.rows || []
      } finally {
        this.loading = false
      }
    },
    openCreate() {
      const postgres = this.dbTypeOptions[0]
      this.jdbcManualEdited = false
      this.form = {
        dbType: postgres.value,
        driverClassName: postgres.driver,
        host: '',
        port: postgres.port,
        databaseName: '',
        defaultSchema: postgres.schema,
        status: 'DRAFT',
        readonlyFlag: 1,
        rowLimit: 1000
      }
      this.syncJdbcFromParts()
      this.dialogVisible = true
    },
    openEdit(row) {
      this.jdbcManualEdited = false
      this.form = { ...row, password: '', ...this.parseJdbcUrl(row.dbType, row.jdbcUrl) }
      const option = this.findDbTypeOption(this.form.dbType)
      if (option && !this.form.driverClassName) {
        this.form.driverClassName = option.driver
      }
      this.dialogVisible = true
    },
    findDbTypeOption(dbType) {
      return this.dbTypeOptions.find(item => item.value === dbType)
    },
    handleDbTypeChange(value) {
      const option = this.findDbTypeOption(value)
      if (!option) return
      this.form.driverClassName = option.driver
      this.form.port = option.port
      if (!this.form.defaultSchema && option.schema) {
        this.form.defaultSchema = option.schema
      }
      this.jdbcManualEdited = false
      this.syncJdbcFromParts()
    },
    syncJdbcFromParts() {
      if (this.jdbcManualEdited) return
      this.form.jdbcUrl = this.buildJdbcUrl(this.form)
    },
    buildJdbcUrl(form) {
      const dbType = form.dbType
      const host = form.host || ''
      const port = form.port || ''
      const databaseName = form.databaseName || ''
      if (!dbType || !host || !port || !databaseName) return ''
      if (dbType === 'POSTGRESQL') {
        return `jdbc:postgresql://${host}:${port}/${databaseName}`
      }
      if (dbType === 'MYSQL') {
        return `jdbc:mysql://${host}:${port}/${databaseName}?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai&useSSL=false`
      }
      return ''
    },
    parseJdbcUrl(dbType, jdbcUrl) {
      const empty = { host: '', port: '', databaseName: '' }
      if (!jdbcUrl) return empty
      const patterns = {
        POSTGRESQL: /^jdbc:postgresql:\/\/([^:/?#]+):(\d+)\/([^?;]+)/i,
        MYSQL: /^jdbc:mysql:\/\/([^:/?#]+):(\d+)\/([^?;]+)/i
      }
      const match = jdbcUrl.match(patterns[dbType])
      if (!match) return empty
      return {
        host: match[1],
        port: match[2],
        databaseName: match[3]
      }
    },
    async save() {
      if (!this.form.jdbcUrl) {
        this.syncJdbcFromParts()
      }
      await saveDataSource(this.form)
      ElMessage.success('已保存')
      this.dialogVisible = false
      this.loadRows()
    },
    async test(row) {
      const res = await testDataSource(row)
      if (res.data?.success) {
        ElMessage.success(res.data.message || '连接成功')
      } else {
        ElMessage.error(res.data?.message || '连接失败')
      }
    }
  }
}
</script>

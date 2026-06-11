<template>
  <div class="panel">
    <div class="panel-title">查询审计</div>
    <el-form :inline="true" class="toolbar">
      <el-form-item label="模板编码">
        <el-input v-model="query.templateCode" placeholder="模板编码" clearable />
      </el-form-item>
      <el-form-item label="用户">
        <el-input v-model="query.username" placeholder="用户名" clearable />
      </el-form-item>
      <el-form-item label="渠道">
        <el-select v-model="query.queryChannel" placeholder="全部" clearable>
          <el-option label="WEB" value="WEB" />
          <el-option label="DRILLDOWN" value="DRILLDOWN" />
          <el-option label="AI_AGENT" value="AI_AGENT" />
        </el-select>
      </el-form-item>
      <el-form-item label="结果">
        <el-select v-model="query.successFlag" placeholder="全部" clearable>
          <el-option label="成功" :value="1" />
          <el-option label="失败" :value="0" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" @click="loadRows">
          <el-icon><Search /></el-icon>
          <span>查询</span>
        </el-button>
      </el-form-item>
    </el-form>
    <el-table v-loading="loading" :data="rows" border empty-text="暂无审计记录">
      <el-table-column prop="createTime" label="查询时间" width="170" />
      <el-table-column prop="templateCode" label="模板编码" min-width="170" />
      <el-table-column prop="queryChannel" label="渠道" width="120" />
      <el-table-column prop="username" label="用户" width="120" />
      <el-table-column prop="rowCount" label="行数" width="90" />
      <el-table-column prop="costMs" label="耗时ms" width="100" />
      <el-table-column prop="successFlag" label="结果" width="90">
        <template #default="{ row }">
          <el-tag :type="row.successFlag === 1 ? 'success' : 'danger'">{{ row.successFlag === 1 ? '成功' : '失败' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="errorMessage" label="错误信息" min-width="220" show-overflow-tooltip />
      <el-table-column prop="paramsJson" label="参数" min-width="240" show-overflow-tooltip />
    </el-table>
  </div>
</template>

<script>
import { Search } from '@element-plus/icons-vue'
import { listQueryAudits } from '@/api/report'

export default {
  name: 'ReportAudit',
  components: { Search },
  data() {
    return {
      loading: false,
      rows: [],
      query: { templateCode: '', username: '', queryChannel: '', successFlag: null, pageNum: 1, pageSize: 50 }
    }
  },
  mounted() {
    this.loadRows()
  },
  methods: {
    async loadRows() {
      this.loading = true
      try {
        const res = await listQueryAudits(this.query)
        this.rows = res.data?.rows || []
      } finally {
        this.loading = false
      }
    }
  }
}
</script>

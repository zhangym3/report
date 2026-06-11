<template>
  <div class="panel">
    <div class="panel-title">AI语义配置</div>
    <el-form :inline="true" class="match-bar">
      <el-form-item label="匹配测试">
        <el-input
          v-model="question"
          clearable
          placeholder="输入自然语言问题，例如：查询近30天归档超期情况"
          style="width: 420px"
        />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" :loading="matching" @click="matchTemplates">匹配报表</el-button>
      </el-form-item>
    </el-form>
    <el-table v-if="matches.length" :data="matches" border size="small" style="margin-bottom: 14px">
      <el-table-column prop="templateCode" label="候选编码" min-width="180" />
      <el-table-column prop="templateName" label="候选报表" min-width="180" />
      <el-table-column prop="score" label="分数" width="90" />
      <el-table-column label="匹配原因" min-width="260">
        <template #default="{ row }">{{ (row.reasons || []).join('；') }}</template>
      </el-table-column>
    </el-table>
    <el-table v-loading="loading" :data="rows" border empty-text="暂无AI可用报表">
      <el-table-column prop="templateCode" label="模板编码" min-width="180" />
      <el-table-column prop="templateName" label="模板名称" min-width="180" />
      <el-table-column prop="aiAliases" label="别名" min-width="180" show-overflow-tooltip />
      <el-table-column prop="aiKeywords" label="关键词" min-width="180" show-overflow-tooltip />
      <el-table-column prop="businessBoundary" label="业务边界" min-width="260" show-overflow-tooltip />
      <el-table-column prop="permissionCode" label="权限编码" min-width="220" />
      <el-table-column label="操作" width="170" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">配置</el-button>
          <el-button link type="primary" @click="loadSchema(row)">Schema</el-button>
        </template>
      </el-table-column>
    </el-table>
    <el-dialog v-model="editVisible" title="AI语义配置" width="720px">
      <el-form v-if="form" label-width="110px">
        <el-form-item label="模板编码">
          <el-input v-model="form.templateCode" disabled />
        </el-form-item>
        <el-form-item label="模板名称">
          <el-input v-model="form.templateName" disabled />
        </el-form-item>
        <el-form-item label="AI可用">
          <el-switch v-model="form.aiEnabled" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="别名">
          <el-input v-model="form.aiAliases" placeholder="多个别名用逗号分隔，例如：归档报表,归档统计" />
        </el-form-item>
        <el-form-item label="关键词">
          <el-input v-model="form.aiKeywords" placeholder="多个关键词用逗号分隔，例如：归档,超期,病案" />
        </el-form-item>
        <el-form-item label="示例问题">
          <el-input v-model="form.exampleQuestions" type="textarea" :rows="3" placeholder="一行一个自然语言问题" />
        </el-form-item>
        <el-form-item label="业务边界">
          <el-input v-model="form.businessBoundary" type="textarea" :rows="3" placeholder="说明这个报表适合回答哪些问题" />
        </el-form-item>
        <el-form-item label="反例说明">
          <el-input v-model="form.negativeExamples" type="textarea" :rows="2" placeholder="说明不应该命中这个报表的问题" />
        </el-form-item>
        <el-form-item label="澄清规则">
          <el-input v-model="form.clarificationRules" type="textarea" :rows="2" placeholder="说明缺少哪些条件时需要追问" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveAiConfig">保存</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="schemaVisible" title="AI调用Schema" width="720px">
      <pre class="json-preview">{{ schemaText }}</pre>
    </el-dialog>
  </div>
</template>

<script>
import { getAiTemplateSchema, listAiTemplates, matchAiTemplates, saveTemplate } from '@/api/report'
import { ElMessage } from 'element-plus'

export default {
  name: 'ReportAiMetadata',
  data() {
    return {
      loading: false,
      rows: [],
      schemaVisible: false,
      schemaText: '',
      editVisible: false,
      form: null,
      saving: false,
      question: '',
      matching: false,
      matches: []
    }
  },
  mounted() {
    this.loadRows()
  },
  methods: {
    async loadRows() {
      this.loading = true
      try {
        const res = await listAiTemplates()
        this.rows = res.data || []
      } finally {
        this.loading = false
      }
    },
    async loadSchema(row) {
      const res = await getAiTemplateSchema(row.templateCode)
      this.schemaText = JSON.stringify(res.data, null, 2)
      this.schemaVisible = true
    },
    async matchTemplates() {
      if (!this.question || !this.question.trim()) {
        ElMessage.warning('请输入自然语言问题')
        return
      }
      this.matching = true
      try {
        const res = await matchAiTemplates({ question: this.question, limit: 5 })
        this.matches = res.data || []
        if (!this.matches.length) {
          ElMessage.info('未匹配到候选报表，请补充报表别名、关键词或示例问题')
        }
      } finally {
        this.matching = false
      }
    },
    openEdit(row) {
      this.form = { ...row }
      this.editVisible = true
    },
    async saveAiConfig() {
      if (!this.form) {
        return
      }
      this.saving = true
      try {
        await saveTemplate(this.form)
        ElMessage.success('AI语义配置已保存')
        this.editVisible = false
        await this.loadRows()
      } finally {
        this.saving = false
      }
    }
  }
}
</script>

<style scoped>
.json-preview {
  max-height: 520px;
  overflow: auto;
  padding: 12px;
  border-radius: 8px;
  background: #0f172a;
  color: #dbeafe;
}

.match-bar {
  margin-bottom: 12px;
}
</style>

<template>
  <main class="report-view-page">
    <ReportQuery
      embedded
      :fixed-template-code="templateCode"
      :auto-run="autoRun"
    />
  </main>
</template>

<script>
import ReportQuery from '@/views/query/index.vue'

const DEFAULT_TEMPLATE_CODE = 'print_detail_statistics'

export default {
  name: 'ReportView',
  components: { ReportQuery },
  computed: {
    templateCode() {
      return String(this.$route.query.templateCode || DEFAULT_TEMPLATE_CODE)
    },
    autoRun() {
      return this.$route.query.autoRun !== '0'
    }
  }
}
</script>

<style scoped>
.report-view-page {
  min-height: 100vh;
  padding: 14px;
  box-sizing: border-box;
  background: #f4f8fb;
}

.report-view-page :deep(.panel) {
  border-radius: 8px;
}

.report-view-page :deep(.query-config-panel) {
  margin-bottom: 12px;
}
</style>

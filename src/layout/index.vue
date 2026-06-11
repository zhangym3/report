<template>
  <div class="report-shell">
    <aside class="report-sidebar">
      <div class="brand">
        <div class="brand__mark">R</div>
        <div>
          <div class="brand__title">动态报表平台</div>
          <div class="brand__sub">Dynamic Report</div>
        </div>
      </div>
      <el-menu :default-active="$route.path" router class="side-menu">
        <el-menu-item index="/dashboard">
          <el-icon><DataAnalysis /></el-icon>
          <template #title>报表工作台</template>
        </el-menu-item>
        <el-menu-item v-if="canShow(['report:datasource:list'])" index="/datasource">
          <el-icon><Connection /></el-icon>
          <template #title>数据源管理</template>
        </el-menu-item>
        <el-menu-item v-if="canShow(['report:dataset:list'])" index="/dataset">
          <el-icon><Coin /></el-icon>
          <template #title>数据集管理</template>
        </el-menu-item>
        <el-menu-item v-if="canShow(['report:dim:list'])" index="/dim">
          <el-icon><Collection /></el-icon>
          <template #title>码表管理</template>
        </el-menu-item>
        <el-menu-item v-if="canShow(['report:template:list'])" index="/template">
          <el-icon><Document /></el-icon>
          <template #title>报表模板</template>
        </el-menu-item>
        <el-menu-item v-if="canShow(['report:query:view'])" index="/query">
          <el-icon><Search /></el-icon>
          <template #title>报表查询</template>
        </el-menu-item>
        <el-menu-item v-if="canShowAll(['report:template:list', 'report:template:publish'])" index="/publish">
          <el-icon><Finished /></el-icon>
          <template #title>发布管理</template>
        </el-menu-item>
        <el-menu-item v-if="canShow(['report:knowledge:list'])" index="/knowledge">
          <el-icon><Reading /></el-icon>
          <template #title>知识库文档</template>
        </el-menu-item>
        <el-menu-item v-if="canShow(['report:audit:list'])" index="/audit">
          <el-icon><Tickets /></el-icon>
          <template #title>查询审计</template>
        </el-menu-item>
        <el-menu-item v-if="canShow(['report:query:view'])" index="/ai-metadata">
          <el-icon><Cpu /></el-icon>
          <template #title>AI语义配置</template>
        </el-menu-item>
      </el-menu>
    </aside>
    <main class="report-main">
      <header class="report-header">
        <div>
          <div class="page-title">{{ $route.meta.title }}</div>
          <div class="page-desc">配置、发布并查询病案业务动态报表。</div>
        </div>
        <div class="host-context">
          <el-tag size="small" type="info">{{ currentOrgName }}</el-tag>
          <el-avatar :size="32">{{ avatarText }}</el-avatar>
          <span>{{ currentUserName }}</span>
          <el-button text size="small" @click="handleLogout">退出</el-button>
        </div>
      </header>
      <section class="report-content">
        <el-alert
          v-if="authMessage"
          class="auth-alert"
          type="warning"
          :title="authMessage"
          show-icon
          :closable="false"
        />
        <router-view />
      </section>
    </main>
  </div>
</template>

<script>
import { Coin, Collection, Connection, Cpu, DataAnalysis, Document, Finished, Reading, Search, Tickets } from '@element-plus/icons-vue'
import { hasAnyPermi } from '@/utils/permission'

export default {
  name: 'ReportLayout',
  components: {
    Coin,
    Collection,
    Connection,
    Cpu,
    DataAnalysis,
    Document,
    Finished,
    Reading,
    Search,
    Tickets
  },
  methods: {
    canShow(permissions) {
      return hasAnyPermi(permissions)
    },
    canShowAll(permissions) {
      return Array.isArray(permissions) && permissions.every(item => hasAnyPermi([item]))
    },
    handleLogout() {
      this.$store.dispatch('logout').finally(() => {
        this.$router.replace('/login')
      })
    }
  },
  computed: {
    authMessage() {
      return this.$store.state.authMessage
    },
    currentUserName() {
      const user = this.$store.state.user || {}
      return user.nickName || user.userName || user.username || '未登录用户'
    },
    currentOrgName() {
      const org = this.$store.state.org || {}
      return org.orgName || org.name || '默认院区'
    },
    avatarText() {
      return this.currentUserName ? this.currentUserName.slice(0, 1) : 'U'
    }
  }
}
</script>

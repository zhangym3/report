import { createRouter, createWebHistory } from 'vue-router'
import Layout from '@/layout/index.vue'
import { hasPermi } from '@/utils/permission'
import store from '@/store'

function hasRoutePermission(permission) {
  if (Array.isArray(permission)) {
    return permission.every(item => hasPermi(item))
  }
  return !permission || hasPermi(permission)
}

function normalizeInnerLinkTarget(target) {
  const raw = Array.isArray(target) ? target.join('/') : String(target || '')
  let decoded = raw
  for (let index = 0; index < 2; index++) {
    try {
      const next = decodeURIComponent(decoded)
      if (next === decoded) {
        break
      }
      decoded = next
    } catch (e) {
      break
    }
  }
  if (/^https?:\/\//i.test(decoded)) {
    try {
      const url = new URL(decoded)
      decoded = url.origin === window.location.origin ? url.pathname + url.search + url.hash : '/dashboard'
    } catch (e) {
      decoded = '/dashboard'
    }
  }
  if (!decoded.startsWith('/')) {
    decoded = '/' + decoded
  }
  if (!decoded.startsWith('/report-view') && !decoded.startsWith('/query') && !decoded.startsWith('/dashboard')) {
    return '/dashboard'
  }
  return decoded
}

export const constantRoutes = [
  {
    path: '/login',
    name: 'ReportLogin',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '登录', public: true }
  },
  {
    path: '/sso/login',
    name: 'ReportSsoLogin',
    component: () => import('@/views/sso/Login.vue'),
    meta: { title: '单点登录', public: true }
  },
  {
    path: '/inner-link/:target(.*)*',
    name: 'ReportInnerLink',
    redirect: to => normalizeInnerLinkTarget(to.params.target),
    meta: { title: '报表查看' }
  },
  {
    path: '/report-view',
    name: 'ReportView',
    component: () => import('@/views/report-view/index.vue'),
    meta: { title: '报表查看', permission: 'report:query:view' }
  },
  {
    path: '/',
    component: Layout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '报表工作台', permission: 'report:platform:view' }
      },
      {
        path: 'datasource',
        name: 'ReportDataSource',
        component: () => import('@/views/datasource/index.vue'),
        meta: { title: '数据源管理', permission: 'report:datasource:list' }
      },
      {
        path: 'template',
        name: 'ReportTemplate',
        component: () => import('@/views/template/index.vue'),
        meta: { title: '报表模板', permission: 'report:template:list' }
      },
      {
        path: 'designer/:templateCode',
        name: 'ReportDesigner',
        component: () => import('@/views/designer/index.vue'),
        meta: { title: '报表设计器', permission: 'report:template:edit' }
      },
      {
        path: 'dataset',
        name: 'ReportDataset',
        component: () => import('@/views/dataset/index.vue'),
        meta: { title: '数据集管理', permission: 'report:dataset:list' }
      },
      {
        path: 'dim',
        name: 'ReportDim',
        component: () => import('@/views/dim/index.vue'),
        meta: { title: '码表管理', permission: 'report:dim:list' }
      },
      {
        path: 'query',
        name: 'ReportQuery',
        component: () => import('@/views/query/index.vue'),
        meta: { title: '报表查询', permission: 'report:query:view' }
      },
      {
        path: 'report-platform/:templateCode',
        name: 'ReportPlatformCompat',
        redirect: to => ({
          path: '/query',
          query: {
            ...to.query,
            templateCode: to.params.templateCode
          }
        }),
        meta: { title: '报表查询', permission: 'report:query:view' }
      },
      {
        path: 'knowledge',
        name: 'ReportKnowledge',
        component: () => import('@/views/knowledge/index.vue'),
        meta: { title: '知识库文档', permission: 'report:knowledge:list' }
      },
      {
        path: 'audit',
        name: 'ReportAudit',
        component: () => import('@/views/audit/index.vue'),
        meta: { title: '查询审计', permission: 'report:audit:list' }
      },
      {
        path: 'ai-metadata',
        name: 'ReportAiMetadata',
        component: () => import('@/views/ai-metadata/index.vue'),
        meta: { title: 'AI语义配置', permission: 'report:query:view' }
      },
      {
        path: 'publish',
        name: 'ReportPublish',
        component: () => import('@/views/publish/index.vue'),
        meta: { title: '发布管理', permission: ['report:template:list', 'report:template:publish'] }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL || '/'),
  scrollBehavior: () => ({ y: 0 }),
  routes: constantRoutes
})

router.beforeEach(async to => {
  if (to.meta?.public) {
    const token = store.state.token || localStorage.getItem('Admin-Token')
    if (to.path === '/login' && token) {
      return '/dashboard'
    }
    return true
  }
  let token = store.state.token || localStorage.getItem('Admin-Token')
  if (!token && !store.state.hostContextReady) {
    token = await store.dispatch('waitHostContext')
  }
  if (!token) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  if (!store.state.userLoaded) {
    try {
      await store.dispatch('loadUserInfo')
    } catch (e) {
      store.commit('CLEAR_AUTH')
      return { path: '/login', query: { redirect: to.fullPath } }
    }
  }
  const permission = to.meta?.permission
  if (!hasRoutePermission(permission)) {
    return to.path === '/dashboard' ? true : '/dashboard'
  }
  return true
})

export default router

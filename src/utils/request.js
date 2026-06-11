import axios from 'axios'
import store from '@/store'
import Cookies from 'js-cookie'
import { ElMessage } from 'element-plus'

const service = axios.create({
  baseURL: import.meta.env.VITE_APP_BASE_API,
  timeout: 30000
})

function normalizeToken(token) {
  if (!token) return ''
  return String(token).replace(/^Bearer\s+/i, '').trim()
}

function currentToken() {
  return normalizeToken(store.state?.token || store.state?.app?.token || Cookies.get('Admin-Token') || localStorage.getItem('Admin-Token') || '')
}

function basePath() {
  const base = import.meta.env.BASE_URL || '/'
  const normalized = base.replace(/\/$/, '')
  return normalized === '' ? '' : normalized
}

function routePathFromLocation() {
  const base = basePath()
  const path = window.location.pathname || '/'
  if (base && path.startsWith(base + '/')) {
    return path.slice(base.length) || '/'
  }
  return path
}

function redirectToLogin() {
  const base = basePath()
  const routePath = routePathFromLocation()
  const current = routePath + window.location.search
  const redirect = current && routePath !== '/login' ? `?redirect=${encodeURIComponent(current)}` : ''
  window.location.replace(`${base}/login${redirect}`)
}

service.interceptors.request.use(
  async config => {
    let token = currentToken()
    if (!token && config.waitHostContext !== false) {
      token = normalizeToken(await store.dispatch('waitHostContext'))
    }
    token = token || currentToken()
    if (!token && config.allowAnonymous !== true) {
      const message = '请先登录动态报表平台。'
      store.dispatch('setAuthMessage', message)
      redirectToLogin()
      return Promise.reject(new Error(message))
    }
    store.dispatch('setAuthMessage', '')
    if (token) {
      config.headers = config.headers || {}
      config.headers.Authorization = 'Bearer ' + token
    }
    const orgId = store.state?.org?.orgId || store.state?.org?.id || localStorage.getItem('currentOrgId')
    if (orgId) {
      config.headers = config.headers || {}
      config.headers['X-Org-Id'] = orgId
    }
    return config
  },
  error => Promise.reject(error)
)

service.interceptors.response.use(
  async response => {
    if (response.config?.responseType === 'blob') {
      const contentType = response.headers?.['content-type'] || ''
      if (contentType.includes('application/json')) {
        const text = await response.data.text()
        let payload = {}
        try {
          payload = JSON.parse(text || '{}')
        } catch (e) {
          payload = { message: text }
        }
        const message = payload.msg || payload.message || '请求失败'
        if (payload.code === 401) {
          store.commit('CLEAR_AUTH')
          redirectToLogin()
        }
        ElMessage.error(message)
        return Promise.reject(new Error(message))
      }
      return response.data
    }
    const data = response.data
    if (data && typeof data.code !== 'undefined' && data.code !== 200) {
      if (data.code === 401) {
        store.commit('CLEAR_AUTH')
        redirectToLogin()
      }
      ElMessage.error(data.msg || data.message || '请求失败')
      return Promise.reject(new Error(data.msg || data.message || '请求失败'))
    }
    return data
  },
  error => {
    ElMessage.error(error.message || '网络请求失败')
    return Promise.reject(error)
  }
)

export default service

import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import 'element-plus/dist/index.css'
import App from './App.vue'
import router from './router'
import store from './store'
import './styles/index.scss'

let instance = null

function normalizeToken(token) {
  if (!token) return ''
  return String(token).replace(/^Bearer\s+/i, '').trim()
}

function readUrlHostContext() {
  const params = new URLSearchParams(window.location.search || '')
  const token = normalizeToken(params.get('token') || params.get('access_token') || params.get('Authorization') || params.get('authorization') || '')
  const orgId = params.get('orgId') || params.get('org_id')
  const context = {}
  if (token) context.token = token
  if (token && orgId) context.org = { orgId }
  if (token && window.history && window.history.replaceState) {
    ;['token', 'access_token', 'Authorization', 'authorization'].forEach(key => params.delete(key))
    const query = params.toString()
    const nextUrl = window.location.pathname + (query ? `?${query}` : '') + window.location.hash
    window.history.replaceState(window.history.state, document.title, nextUrl)
  }
  return context
}

function hasHostContext(context = {}) {
  return Boolean(
    context.token ||
    context.user ||
    (Array.isArray(context.permissions) && context.permissions.length)
  )
}

function trustedHostOrigins() {
  const origins = [window.location.origin]
  const configured = import.meta.env.VITE_APP_TRUSTED_HOST_ORIGINS || ''
  configured.split(',').map(item => item.trim()).filter(Boolean).forEach(item => origins.push(item))
  if (document.referrer) {
    try {
      origins.push(new URL(document.referrer).origin)
    } catch (e) {
      // ignore invalid referrer
    }
  }
  return Array.from(new Set(origins))
}

function render(props = {}) {
  const { container, basePath, token, user, org, permissions } = props
  const propContext = { token: normalizeToken(token), user, org, permissions }
  const urlContext = readUrlHostContext()
  if (hasHostContext(propContext)) {
    store.dispatch('setHostContext', propContext)
  } else if (hasHostContext(urlContext)) {
    store.dispatch('setHostContext', urlContext)
  }
  if (basePath) {
    router.basePath = basePath
  }
  const app = createApp(App)
  app.use(store)
  app.use(router)
  app.use(ElementPlus, { size: 'small', locale: zhCn })
  instance = app
  app.mount(container ? container.querySelector('#app') : '#app')
}

function bindHostContextListener() {
  const trustedOrigins = trustedHostOrigins()
  window.addEventListener('message', event => {
    if (!trustedOrigins.includes(event.origin)) {
      return
    }
    const data = event.data || {}
    if (data.type !== 'REPORT_HOST_CONTEXT') {
      return
    }
    const payload = data.payload || {}
    store.dispatch('setHostContext', Object.assign({}, payload, { token: normalizeToken(payload.token) }))
  })
}

if (!window.__POWERED_BY_QIANKUN__) {
  bindHostContextListener()
  render()
}

export async function bootstrap() {}

export async function mount(props) {
  render(props)
}

export async function unmount() {
  if (instance) {
    instance.unmount()
    instance = null
  }
}

import { createStore } from 'vuex'

const hostContextResolvers = []

function cachedToken() {
  return localStorage.getItem('Admin-Token') || ''
}

function normalizeOrgId(orgId) {
  const value = Number(orgId)
  return Number.isFinite(value) && value > 0 ? value : undefined
}

function resolveCurrentOrgId(orgs, responseOrgId) {
  const list = orgs || []
  const storedOrgId = normalizeOrgId(localStorage.getItem('currentOrgId'))
  if (storedOrgId && list.some(item => normalizeOrgId(item.orgId || item.id) === storedOrgId)) {
    return storedOrgId
  }
  const currentOrgId = normalizeOrgId(responseOrgId)
  if (currentOrgId && list.some(item => normalizeOrgId(item.orgId || item.id) === currentOrgId)) {
    return currentOrgId
  }
  return list.length ? normalizeOrgId(list[0].orgId || list[0].id) : undefined
}

function resolveHostContext(token) {
  hostContextResolvers.splice(0).forEach(resolve => resolve(token || ''))
}

function resolveToken(payload = {}) {
  return payload.access_token || payload.accessToken || payload.token || payload.Authorization || payload.authorization || ''
}

function hasUserContext(payload = {}) {
  return Boolean(
    payload.user ||
    payload.org ||
    (Array.isArray(payload.orgs) && payload.orgs.length) ||
    (Array.isArray(payload.permissions) && payload.permissions.length) ||
    (Array.isArray(payload.roles) && payload.roles.length)
  )
}

export default createStore({
  state: {
    token: '',
    user: null,
    org: null,
    orgs: [],
    permissions: [],
    roles: [],
    hostContextReady: false,
    authMessage: '',
    userLoaded: false
  },
  mutations: {
    SET_HOST_CONTEXT(state, payload) {
      state.token = payload.token || state.token || ''
      state.user = payload.user || state.user
      state.org = payload.org || state.org
      state.orgs = Array.isArray(payload.orgs) ? payload.orgs : state.orgs
      state.permissions = Array.isArray(payload.permissions) ? payload.permissions : state.permissions
      state.roles = Array.isArray(payload.roles) ? payload.roles : state.roles
      state.hostContextReady = true
      if (payload.user) {
        state.userLoaded = true
      }
      if (state.token) {
        localStorage.setItem('Admin-Token', state.token)
      }
      const orgId = state.org && (state.org.orgId || state.org.id)
      if (orgId) {
        localStorage.setItem('currentOrgId', String(orgId))
      }
      resolveHostContext(state.token)
    },
    SET_AUTH_MESSAGE(state, message) {
      state.authMessage = message || ''
    },
    SET_TOKEN(state, token) {
      state.token = token || ''
      if (state.token) {
        localStorage.setItem('Admin-Token', state.token)
      } else {
        localStorage.removeItem('Admin-Token')
      }
      resolveHostContext(state.token)
    },
    SET_USER_PROFILE(state, payload) {
      state.user = payload.user || null
      state.permissions = Array.isArray(payload.permissions) ? payload.permissions : []
      state.roles = Array.isArray(payload.roles) ? payload.roles : []
      state.orgs = Array.isArray(payload.orgs) ? payload.orgs : []
      state.org = payload.org || null
      state.userLoaded = true
      const orgId = state.org && (state.org.orgId || state.org.id)
      if (orgId) {
        localStorage.setItem('currentOrgId', String(orgId))
      }
    },
    CLEAR_AUTH(state) {
      state.token = ''
      state.user = null
      state.org = null
      state.orgs = []
      state.permissions = []
      state.roles = []
      state.userLoaded = false
      state.hostContextReady = false
      state.authMessage = ''
      localStorage.removeItem('Admin-Token')
      localStorage.removeItem('currentOrgId')
    }
  },
  actions: {
    setHostContext({ commit }, payload) {
      commit('SET_HOST_CONTEXT', payload || {})
    },
    waitHostContext({ state }) {
      if (state.token || cachedToken()) {
        return Promise.resolve(state.token || cachedToken())
      }
      if (state.hostContextReady) {
        return Promise.resolve('')
      }
      return new Promise(resolve => {
        const timer = window.setTimeout(() => resolve(''), 1500)
        hostContextResolvers.push(token => {
          window.clearTimeout(timer)
          resolve(token || '')
        })
      })
    },
    setAuthMessage({ commit }, message) {
      commit('SET_AUTH_MESSAGE', message)
    },
    login({ commit }, form) {
      const payload = {
        username: (form.username || '').trim(),
        password: form.password || '',
        code: form.code || '',
        uuid: form.uuid || ''
      }
      return import('@/api/auth').then(({ login }) => login(payload)).then(res => {
        const data = res.data || res
        commit('SET_TOKEN', data.access_token || data.token || '')
        return data
      })
    },
    ssoLogin({ commit }, payload) {
      return import('@/api/auth').then(({ validateSsoTicket }) => validateSsoTicket(payload || {})).then(res => {
        const data = res.data || res
        const token = resolveToken(data)
        if (token || hasUserContext(data)) {
          commit('SET_HOST_CONTEXT', Object.assign({}, data, { token }))
        } else {
          commit('SET_TOKEN', '')
        }
        return data
      })
    },
    loadUserInfo({ commit, state }) {
      if (!state.token && !cachedToken()) {
        return Promise.reject(new Error('未登录'))
      }
      return import('@/api/auth').then(({ getInfo }) => getInfo()).then(res => {
        const user = res.user || {}
        const orgs = res.orgs || []
        const currentOrgId = resolveCurrentOrgId(orgs, res.currentOrgId)
        const org = orgs.find(item => normalizeOrgId(item.orgId || item.id) === currentOrgId) || null
        commit('SET_USER_PROFILE', {
          user: {
            id: user.userId,
            userId: user.userId,
            username: user.userName,
            userName: user.userName,
            nickName: user.nickName,
            avatar: user.avatar
          },
          roles: res.roles || [],
          permissions: res.permissions || [],
          orgs,
          org: org || (currentOrgId ? { orgId: currentOrgId } : null)
        })
        return res
      })
    },
    logout({ commit }) {
      return import('@/api/auth').then(({ logout }) => logout()).catch(() => {}).finally(() => {
        commit('CLEAR_AUTH')
      })
    }
  }
})

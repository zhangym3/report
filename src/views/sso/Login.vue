<template>
  <div class="sso-page">
    <section class="sso-panel">
      <div class="sso-mark">R</div>
      <div class="sso-title">正在接入统一登录</div>
      <div class="sso-desc">{{ message }}</div>
      <el-button v-if="failed" type="primary" @click="goLogin">返回账号登录</el-button>
    </section>
  </div>
</template>

<script>
const SSO_DEBUG_KEY = 'REPORT_SSO_DEBUG'

export default {
  name: 'ReportSsoLogin',
  data() {
    return {
      message: '正在校验 SSO ticket，请稍候...',
      failed: false
    }
  },
  mounted() {
    this.loginByTicket()
  },
  methods: {
    normalizeRedirect(value) {
      const text = String(value || '/dashboard')
      const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
      if (base && text.startsWith(base + '/')) {
        return text.slice(base.length) || '/dashboard'
      }
      if (/^https?:\/\//i.test(text)) {
        try {
          const url = new URL(text)
          if (url.origin === window.location.origin) {
            return url.pathname + url.search + url.hash
          }
        } catch (e) {
          return '/dashboard'
        }
        return '/dashboard'
      }
      return text.startsWith('/') ? text : '/dashboard'
    },
    buildPayload() {
      const query = this.$route.query || {}
      return {
        appKey: query.appKey || '',
        ticket: query.ticket || '',
        signature: query.signature || query.sign || '',
        timestamp: query.timestamp || '',
        nonce: query.nonce || ''
      }
    },
    cleanSsoUrl(responseRedirect) {
      return this.normalizeRedirect(responseRedirect || this.$route.query.redirect || '/dashboard')
    },
    shouldDebugSso() {
      return import.meta.env.DEV || window.localStorage.getItem(SSO_DEBUG_KEY) === '1'
    },
    debugSso(message, payload) {
      if (this.shouldDebugSso()) {
        console.info('[report-sso]', message, payload || {})
      }
    },
    warnSso(message, payload) {
      console.warn('[report-sso]', message, payload || {})
    },
    loginByTicket() {
      const payload = this.buildPayload()
      this.debugSso('start ticket login', {
        appKey: payload.appKey,
        hasTicket: Boolean(payload.ticket),
        queryRedirect: this.$route.query.redirect || ''
      })
      if (!payload.appKey || !payload.ticket) {
        this.message = 'SSO 参数不完整，请重新从统一入口进入。'
        this.failed = true
        this.warnSso('missing required params', {
          hasAppKey: Boolean(payload.appKey),
          hasTicket: Boolean(payload.ticket)
        })
        return
      }
      let loginResult = null
      this.$store.dispatch('ssoLogin', payload)
        .then(data => {
          loginResult = data || {}
          this.debugSso('ticket validated', {
            appKey: loginResult.appKey,
            menuId: loginResult.menuId,
            hasAccessToken: Boolean(loginResult.access_token || loginResult.token),
            responseRedirect: loginResult.redirect || ''
          })
          if (this.$store.state.userLoaded) {
            return null
          }
          return this.$store.dispatch('loadUserInfo')
        })
        .then(() => {
          const redirect = this.cleanSsoUrl(loginResult.redirect)
          this.debugSso('redirect after login', { redirect })
          this.$router.replace(redirect)
        })
        .catch(error => {
          this.message = error.message || 'SSO 登录失败，请重新登录。'
          this.failed = true
          this.warnSso('ticket login failed', {
            message: error.message || ''
          })
        })
    },
    goLogin() {
      const redirect = this.normalizeRedirect(this.$route.query.redirect || '/dashboard')
      this.$router.replace({ path: '/login', query: { redirect } })
    }
  }
}
</script>

<style scoped>
.sso-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  box-sizing: border-box;
  background: #eef6f8;
}

.sso-panel {
  width: min(360px, 100%);
  padding: 30px;
  border: 1px solid #dcebed;
  border-radius: 8px;
  background: #fff;
  box-shadow: 0 18px 48px rgba(23, 50, 77, 0.12);
  text-align: center;
}

.sso-mark {
  width: 46px;
  height: 46px;
  margin: 0 auto 16px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #2676b9;
  color: #fff;
  font-size: 22px;
  font-weight: 800;
}

.sso-title {
  font-size: 20px;
  font-weight: 800;
  color: #17324d;
}

.sso-desc {
  min-height: 22px;
  margin: 12px 0 20px;
  color: #6f8192;
  line-height: 1.6;
}
</style>

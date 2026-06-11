<template>
  <div class="login-page">
    <section class="login-hero">
      <div class="login-hero__brand">
        <div class="login-hero__mark">R</div>
        <div>
          <div class="login-hero__title">动态报表平台</div>
          <div class="login-hero__sub">统计分析 · 动态配置 · AI Agent 报表底座</div>
        </div>
      </div>
      <div class="login-hero__copy">
        <h1>用统一账号访问报表配置、查询与发布</h1>
        <p>登录后使用同一套 system 用户、角色、菜单权限和组织上下文，报表查询继续按当前用户权限执行。</p>
      </div>
    </section>
    <section class="login-panel">
      <div class="login-panel__title">账号登录</div>
      <div class="login-panel__desc">使用统一账号登录</div>
      <el-form ref="loginFormRef" :model="form" :rules="rules" class="login-form" @keyup.enter="submit">
        <el-form-item prop="username">
          <el-input v-model.trim="form.username" size="large" placeholder="请输入账号" clearable>
            <template #prefix><el-icon><User /></el-icon></template>
          </el-input>
        </el-form-item>
        <el-form-item prop="password">
          <el-input v-model="form.password" size="large" type="password" placeholder="请输入密码" show-password>
            <template #prefix><el-icon><Lock /></el-icon></template>
          </el-input>
        </el-form-item>
        <el-form-item v-if="captchaEnabled" prop="code">
          <div class="captcha-row">
            <el-input v-model.trim="form.code" size="large" placeholder="请输入验证码" clearable>
              <template #prefix><el-icon><Key /></el-icon></template>
            </el-input>
            <button class="captcha-button" type="button" @click="loadCaptcha">
              <img v-if="codeUrl" :src="codeUrl" alt="验证码" />
              <span v-else>刷新</span>
            </button>
          </div>
        </el-form-item>
        <el-button class="login-submit" type="primary" size="large" :loading="loading" @click="submit">
          登录
        </el-button>
      </el-form>
    </section>
  </div>
</template>

<script>
import { Key, Lock, User } from '@element-plus/icons-vue'
import { getCodeImg } from '@/api/auth'

export default {
  name: 'ReportLogin',
  components: {
    Key,
    Lock,
    User
  },
  data() {
    return {
      loading: false,
      captchaEnabled: true,
      codeUrl: '',
      form: {
        username: '',
        password: '',
        code: '',
        uuid: ''
      },
      rules: {
        username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
        password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
        code: [{ required: true, message: '请输入验证码', trigger: 'blur' }]
      }
    }
  },
  created() {
    this.loadCaptcha()
  },
  methods: {
    loadCaptcha() {
      getCodeImg().then(res => {
        this.captchaEnabled = res.captchaEnabled === undefined ? true : res.captchaEnabled
        if (this.captchaEnabled) {
          this.codeUrl = 'data:image/gif;base64,' + res.img
          this.form.uuid = res.uuid
        }
      })
    },
    normalizeRedirect(value) {
      const text = String(value || '/dashboard')
      const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
      if (base && text.startsWith(base + '/')) {
        return text.slice(base.length) || '/dashboard'
      }
      return text
    },
    submit() {
      this.$refs.loginFormRef.validate(valid => {
        if (!valid) return
        this.loading = true
        this.$store.dispatch('login', this.form)
          .then(() => this.$store.dispatch('loadUserInfo'))
          .then(() => {
            const redirect = this.normalizeRedirect(this.$route.query.redirect || '/dashboard')
            this.$router.replace(redirect)
          })
          .catch(() => {
            if (this.captchaEnabled) {
              this.form.code = ''
              this.loadCaptcha()
            }
          })
          .finally(() => {
            this.loading = false
          })
      })
    }
  }
}
</script>

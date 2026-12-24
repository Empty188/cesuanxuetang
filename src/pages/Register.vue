<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { registerUser } from '../auth/userRegistry'
import { REGISTER_FROM_LABEL, normalizeRegisterFrom } from '../auth/registerFrom'
import { DEFAULT_SCHOOL_ID, SCHOOL_OPTIONS } from '../data/schools'

const route = useRoute()
const router = useRouter()
const fromPortal = computed(() => normalizeRegisterFrom(route.query.from))
const sourceLine = computed(
  () => `当前注册将记为从「${REGISTER_FROM_LABEL[fromPortal.value]}」入口提交，管理端「注册统计」按该来源单独汇总。`,
)

const loginTo = computed(() => ({ path: '/login', query: { from: fromPortal.value } }))

const registerTitle = computed(() => {
  if (fromPortal.value === 'teacher') return '注册教师账号'
  if (fromPortal.value === 'admin') return '注册管理员账号'
  return '注册学生账号'
})
const schoolId = ref(DEFAULT_SCHOOL_ID)
const username = ref('')
const password = ref('')
const password2 = ref('')
const error = ref('')
const busy = ref(false)

async function onSubmit() {
  error.value = ''
  if (password.value !== password2.value) {
    error.value = '两次输入的密码不一致。'
    return
  }
  busy.value = true
  try {
    const res = registerUser(username.value, password.value, schoolId.value, fromPortal.value)
    if (!res.ok) {
      error.value = res.message
      return
    }
    router.replace({
      path: '/login',
      query: { registered: '1', from: fromPortal.value },
    })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="reg-page">
    <div class="reg-card">
      <div class="reg-brand">
        <span class="mark">策</span>
        <div>
          <h1 class="title">{{ registerTitle }}</h1>
          <p class="sub">
            注册后请在登录页选择对应的「{{ REGISTER_FROM_LABEL[fromPortal] }}」入口，使用本账号登录。教师端 / 管理端与学生端一样，均为自助注册、本入口登录。
            {{ sourceLine }}
          </p>
        </div>
      </div>

      <form class="reg-form" @submit.prevent="onSubmit">
        <label class="field">
          <span class="lbl">学校</span>
          <select v-model="schoolId" class="field-select" required>
            <option v-for="s in SCHOOL_OPTIONS" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </label>
        <label class="field">
          <span class="lbl">账号</span>
          <input v-model.trim="username" type="text" autocomplete="username" required minlength="2" maxlength="32" placeholder="2～32 个字符，勿与 student / teacher / admin 重名" />
        </label>
        <label class="field">
          <span class="lbl">密码</span>
          <input
            v-model="password"
            type="password"
            autocomplete="new-password"
            required
            minlength="6"
            placeholder="至少 6 位"
          />
        </label>
        <label class="field">
          <span class="lbl">确认密码</span>
          <input
            v-model="password2"
            type="password"
            autocomplete="new-password"
            required
            minlength="6"
            placeholder="再次输入密码"
          />
        </label>
        <p v-if="error" class="err" role="alert">{{ error }}</p>
        <button type="submit" class="btn-submit" :disabled="busy">
          {{ busy ? '提交中…' : '注册' }}
        </button>
      </form>

      <p class="muted small warn">
        演示说明：账号与密码保存在本机浏览器，清除本站数据或更换浏览器/设备前不会丢失；管理端「注册统计」按注册来源分栏展示。正式系统请勿明文存储密码。
      </p>

      <div class="auth-links">
        <router-link :to="loginTo">已有账号？去登录</router-link>
      </div>
    </div>
  </div>
</template>

<style scoped>
.reg-page {
  min-height: 100svh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px 40px;
  background:
    radial-gradient(1200px 600px at 10% -10%, rgba(245, 166, 35, 0.18), transparent 55%),
    radial-gradient(900px 500px at 100% 20%, rgba(26, 47, 90, 0.12), transparent 50%),
    var(--bg);
}

.reg-card {
  width: min(440px, 100%);
  padding: 28px 26px 22px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border-strong);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-lg);
}

.reg-brand {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  margin-bottom: 22px;
}

.mark {
  flex-shrink: 0;
  font-weight: 900;
  font-size: 1.35rem;
  color: var(--gold);
  border: 1px solid rgba(245, 166, 35, 0.4);
  border-radius: 14px;
  padding: 10px 12px;
  line-height: 1;
  background: rgba(245, 166, 35, 0.12);
}

.title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 900;
  color: var(--text-h);
  letter-spacing: 0.02em;
}

.sub {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--text-muted);
  line-height: 1.55;
}

.reg-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lbl {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-h);
}

.field input {
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font: inherit;
}

.field input:focus {
  outline: none;
  border-color: rgba(245, 166, 35, 0.55);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.15);
}

.field-select {
  height: 44px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font: inherit;
  cursor: pointer;
}

.field-select:focus {
  outline: none;
  border-color: rgba(245, 166, 35, 0.55);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.15);
}

.err {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #b91c1c;
}

.btn-submit {
  margin-top: 4px;
  height: 46px;
  border: none;
  border-radius: 999px;
  font-weight: 800;
  font-size: 15px;
  cursor: pointer;
  color: #fff;
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%);
  box-shadow: 0 4px 14px rgba(26, 47, 90, 0.28);
}

.btn-submit:hover:not(:disabled) {
  filter: brightness(1.05);
}

.btn-submit:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.warn {
  margin: 16px 0 0;
  line-height: 1.5;
}

.auth-links {
  margin-top: 18px;
  text-align: center;
}

.auth-links a {
  font-weight: 700;
  font-size: 14px;
  color: var(--brand);
  text-decoration: none;
}

.auth-links a:hover {
  text-decoration: underline;
}
</style>

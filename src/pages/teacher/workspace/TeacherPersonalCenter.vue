<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import TeacherWorkbenchTopBar from '../../../components/teacher/TeacherWorkbenchTopBar.vue'
import { useAuth } from '../../../composables/useAuth'
import { schoolLabelById } from '../../../data/schools'

const router = useRouter()
const { username, schoolId, logout } = useAuth()

const schoolLabel = computed(() => (schoolId.value ? schoolLabelById(schoolId.value) : '未填写学校'))

function doLogout() {
  logout()
  router.push({ path: '/login' })
}
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <header class="hero">
      <h1>个人中心</h1>
      <p class="lead muted">当前登录账号信息与常用操作。</p>
    </header>
    <section class="panel">
      <dl class="kv">
        <div class="row">
          <dt>用户名</dt>
          <dd>{{ username || '—' }}</dd>
        </div>
        <div class="row">
          <dt>学校</dt>
          <dd>{{ schoolLabel }}</dd>
        </div>
        <div class="row">
          <dt>角色</dt>
          <dd>教师</dd>
        </div>
      </dl>
      <div class="actions">
        <router-link class="btn ghost" :to="{ path: '/register', query: { from: 'teacher' } }">
          代他人注册
        </router-link>
        <button type="button" class="btn danger" @click="doLogout">退出登录</button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(560px, calc(100% - 40px));
  margin: 0 auto;
  padding: 20px 0 48px;
}

.hero h1 {
  margin: 0 0 8px;
  font-size: 1.45rem;
  color: var(--text-h);
}

.lead {
  margin: 0 0 22px;
  line-height: 1.6;
}

.panel {
  padding: 22px 24px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
}

.kv {
  margin: 0 0 20px;
}

.row {
  display: grid;
  grid-template-columns: 88px 1fr;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--border);
}

.row:last-of-type {
  border-bottom: 0;
}

dt {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-muted);
}

dd {
  margin: 0;
  font-weight: 600;
  color: var(--text-h);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 42px;
  padding: 0 18px;
  border-radius: 999px;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  text-decoration: none;
  border: 1px solid var(--border);
  background: var(--bg);
  color: var(--text-h);
}

.btn.ghost:hover {
  border-color: var(--gold);
}

.btn.danger {
  border-color: rgba(220, 38, 38, 0.35);
  color: #b91c1c;
  background: rgba(254, 226, 226, 0.35);
}

.btn.danger:hover {
  background: rgba(254, 202, 202, 0.55);
}
</style>

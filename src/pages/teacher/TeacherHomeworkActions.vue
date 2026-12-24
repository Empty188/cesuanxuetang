<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import TeacherWorkbenchTopBar from '../../components/teacher/TeacherWorkbenchTopBar.vue'

const route = useRoute()
const room = computed(() => (typeof route.query.room === 'string' ? route.query.room : '未选择班级'))
const scope = computed(() => (typeof route.query.scope === 'string' ? route.query.scope : 'classroom'))
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <nav class="breadcrumb muted small">
      <router-link to="/teacher">教师工作台</router-link>
      <span aria-hidden="true"> / </span>
      <router-link to="/teacher/homework">作业</router-link>
      <span aria-hidden="true"> / </span>
      <span>选择操作</span>
    </nav>

    <header class="hero">
      <h1>选择作业操作</h1>
      <p class="lead muted">当前班级：{{ room }}</p>
    </header>

    <div class="grid">
      <router-link class="card" :to="{ path: '/teacher/assign-work', query: { scope, room } }">
        <h2>布置作业</h2>
        <p>进入发布页，编辑题目说明与作答区。</p>
        <span class="go">进入 →</span>
      </router-link>
      <router-link class="card" :to="{ path: '/teacher/check-work', query: { scope, room } }">
        <h2>检查作业</h2>
        <p>查看该班级学生作业并进行批改。</p>
        <span class="go">进入 →</span>
      </router-link>
    </div>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(800px, calc(100% - 40px));
  margin: 0 auto;
  padding: 24px 0 48px;
}
.breadcrumb {
  margin-bottom: 16px;
}
.breadcrumb a {
  color: var(--brand);
  font-weight: 700;
  text-decoration: none;
}
.hero h1 {
  margin: 0 0 8px;
  font-size: 1.5rem;
  color: var(--text-h);
}
.lead {
  margin: 0 0 24px;
  line-height: 1.6;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 16px;
}
.card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px;
  border-radius: var(--radius-md);
  border: 1px solid rgba(245, 166, 35, 0.45);
  background: rgba(245, 166, 35, 0.08);
  text-decoration: none;
  color: inherit;
  transition: transform 0.15s, box-shadow 0.2s;
}
.card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}
.card h2 {
  margin: 0;
  font-size: 1.1rem;
  color: var(--text-h);
}
.card p {
  margin: 0;
  font-size: 14px;
  color: var(--text-muted);
  line-height: 1.55;
}
.go {
  margin-top: 4px;
  font-weight: 800;
  font-size: 13px;
  color: var(--brand);
}
</style>

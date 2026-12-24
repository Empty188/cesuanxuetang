<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const roomName = computed(() => String(route.query.roomName || '未命名课堂'))
const roomCode = computed(() => String(route.query.roomCode || '—'))
const roomSize = computed(() => String(route.query.size || '—'))

function goBack() {
  router.push('/teacher/classroom')
}

function startClass() {
  router.push({
    path: '/teacher/classroom/live',
    query: {
      roomName: roomName.value,
      roomCode: roomCode.value,
      size: roomSize.value,
    },
  })
}
</script>

<template>
  <div class="sub-page">
    <button type="button" class="back-btn" @click="goBack">← 返回</button>
    <nav class="breadcrumb muted small">
      <router-link to="/teacher">教师工作台</router-link>
      <span aria-hidden="true"> / </span>
      <router-link to="/teacher/classroom">我的课堂</router-link>
      <span aria-hidden="true"> / </span>
      <span>上课准备</span>
    </nav>

    <header class="hero">
      <h1>上课准备</h1>
      <p class="lead muted">{{ roomName }} · 课堂编号 {{ roomCode }} · 学生 {{ roomSize }} 人</p>
    </header>

    <section class="panel">
      <div class="resource-row">
        <div>
          <p class="resource-name">教学课件.pptx</p>
          <p class="muted small">D:\2026计算机\微课\代码\microcourse-site 3.0\教学课件.pptx</p>
        </div>
        <button type="button" class="btn-primary" @click="startClass">上课</button>
      </div>
      <div class="resource-row">
        <div>
          <p class="resource-name">教学文档.docx</p>
          <p class="muted small">D:\2026计算机\微课\代码\microcourse-site 3.0\教学文档.docx</p>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(760px, calc(100% - 40px));
  margin: 0 auto;
  padding: 24px 0 48px;
}

.back-btn {
  height: 34px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
  margin-bottom: 12px;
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
  font-size: 1.45rem;
  color: var(--text-h);
}

.lead {
  margin: 0 0 20px;
  line-height: 1.65;
}

.panel {
  padding: 20px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
}

.resource-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: center;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px 12px;
  margin-bottom: 10px;
}

.resource-name {
  margin: 0 0 4px;
  font-weight: 700;
  color: var(--text-h);
}

.btn-primary {
  height: 42px;
  padding: 0 18px;
  border-radius: 999px;
  border: none;
  font-weight: 800;
  cursor: pointer;
  color: #fff;
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%);
}
</style>

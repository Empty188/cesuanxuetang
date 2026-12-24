<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TeacherWorkbenchTopBar from '../../../components/teacher/TeacherWorkbenchTopBar.vue'
import { getNoticeById } from '../../../data/teacherNotifications'

const route = useRoute()
const router = useRouter()

const notice = computed(() => getNoticeById(String(route.params.id ?? '')))

const bodyParagraphs = computed(() => {
  const text = notice.value?.body ?? ''
  return text.split('\n\n').filter(Boolean)
})
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <nav class="breadcrumb muted small">
      <router-link to="/teacher">工作台</router-link>
      <span aria-hidden="true"> / </span>
      <router-link to="/teacher/workspace/notifications">校内通知</router-link>
      <span aria-hidden="true"> / </span>
      <span>通知详情</span>
    </nav>

    <template v-if="notice">
      <header class="hero">
        <p class="eyebrow">{{ notice.publisher }}</p>
        <h1>{{ notice.title }}</h1>
        <p class="meta muted small">发布日期：{{ notice.date }}</p>
      </header>

      <article class="detail-card">
        <p class="summary">{{ notice.summary }}</p>
        <div class="body">
          <p v-for="(para, i) in bodyParagraphs" :key="i">{{ para }}</p>
        </div>
      </article>

      <button type="button" class="btn-back" @click="router.push('/teacher/workspace/notifications')">
        返回通知列表
      </button>
    </template>

    <div v-else class="empty">
      <p class="muted">未找到该通知。</p>
      <button type="button" class="btn-back" @click="router.push('/teacher/workspace/notifications')">
        返回通知列表
      </button>
    </div>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(720px, calc(100% - 40px));
  margin: 0 auto;
  padding: 20px 0 48px;
}

.breadcrumb {
  margin-bottom: 16px;
}

.breadcrumb a {
  color: var(--brand);
  font-weight: 700;
  text-decoration: none;
}

.eyebrow {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 800;
  color: var(--gold);
}

.hero h1 {
  margin: 0 0 8px;
  font-size: 1.35rem;
  line-height: 1.4;
  color: var(--text-h);
}

.meta {
  margin: 0 0 20px;
}

.detail-card {
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  padding: 20px 22px;
  box-shadow: var(--shadow-sm);
}

.summary {
  margin: 0 0 16px;
  padding-bottom: 14px;
  border-bottom: 1px dashed var(--border);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.65;
  color: var(--text-h);
}

.body p {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--text);
  white-space: pre-wrap;
}

.btn-back {
  margin-top: 18px;
  height: 40px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font-weight: 700;
  cursor: pointer;
}

.empty {
  padding: 24px 0;
}
</style>

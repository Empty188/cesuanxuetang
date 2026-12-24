<script setup>
import TeacherWorkbenchTopBar from '../../../components/teacher/TeacherWorkbenchTopBar.vue'
import { TEACHER_NOTICES } from '../../../data/teacherNotifications'

const notices = TEACHER_NOTICES
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <header class="hero">
      <h1>校内通知</h1>
      <p class="lead muted">教务处、学院与相关部门发布的通知摘要（演示）。点击条目查看全文。</p>
    </header>
    <ul class="list">
      <li v-for="n in notices" :key="n.id">
        <router-link class="row" :to="`/teacher/workspace/notifications/${n.id}`">
          <span v-if="n.unread" class="dot" aria-label="未读" />
          <span v-else class="dot placeholder" aria-hidden="true" />
          <div class="body">
            <div class="title">{{ n.title }}</div>
            <p class="snippet muted small">{{ n.summary }}</p>
            <time class="date muted small">{{ n.date }}</time>
          </div>
          <span class="chev" aria-hidden="true">›</span>
        </router-link>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(720px, calc(100% - 40px));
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

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  overflow: hidden;
}

.row {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 14px 16px;
  border-bottom: 1px solid var(--border);
  text-decoration: none;
  color: inherit;
  transition: background 0.15s;
}

.row:hover {
  background: rgba(26, 47, 90, 0.04);
}

.list li:last-child .row {
  border-bottom: 0;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #2563eb;
  margin-top: 6px;
  flex-shrink: 0;
}

.dot.placeholder {
  background: transparent;
}

.title {
  font-weight: 700;
  color: var(--text-h);
  margin-bottom: 4px;
}

.snippet {
  margin: 0 0 6px;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.date {
  display: block;
}

.chev {
  flex-shrink: 0;
  margin-left: auto;
  font-size: 20px;
  color: var(--text-muted);
  line-height: 1;
  padding-top: 2px;
}
</style>

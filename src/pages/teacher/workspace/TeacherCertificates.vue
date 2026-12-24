<script setup>
import TeacherWorkbenchTopBar from '../../../components/teacher/TeacherWorkbenchTopBar.vue'

const items = [
  { title: '青年教师教学竞赛 · 优秀奖', date: '2025-11-02', org: '校教务处' },
  { title: '信息化教学能力提升研修 · 结业', date: '2025-08-18', org: '教师发展中心' },
]
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <header class="hero">
      <h1>我的证书</h1>
      <p class="lead muted">培训、竞赛与继续教育学时证明（演示条目）。</p>
    </header>
    <ul class="list">
      <li v-for="(it, i) in items" :key="i" class="card">
        <div class="card-title">{{ it.title }}</div>
        <p class="meta muted small">{{ it.org }} · {{ it.date }}</p>
        <button type="button" class="linkish">查看电子版（演示）</button>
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
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.card {
  padding: 16px 18px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
}

.card-title {
  font-weight: 800;
  color: var(--text-h);
  margin-bottom: 6px;
}

.meta {
  margin: 0 0 10px;
}

.linkish {
  border: 0;
  background: none;
  padding: 0;
  font: inherit;
  font-weight: 700;
  color: var(--brand);
  cursor: pointer;
  text-decoration: underline;
}
</style>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  COLLABORATION_EVENT,
  listAssignmentsForRoom,
  listClassrooms,
  listEnrollments,
  listSubmissions,
  summarizeCollaboration,
} from '../data/collaborationStore'
import { DEMO_CLASSROOM_CODE } from '../data/teacherDemoCodes'

const summary = ref(summarizeCollaboration())
const classrooms = ref(listClassrooms())
const submissions = ref(listSubmissions())
const enrollments = ref(listEnrollments())

function refresh() {
  summary.value = summarizeCollaboration()
  classrooms.value = listClassrooms()
  submissions.value = listSubmissions()
  enrollments.value = listEnrollments()
}

const recentSubmissions = computed(() =>
  [...submissions.value]
    .sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt)))
    .slice(0, 12),
)

const classroomRows = computed(() =>
  classrooms.value.map((c) => {
    const assignments = listAssignmentsForRoom(c.code)
    const subs = submissions.value.filter((s) => s.roomCode === c.code)
    return {
      ...c,
      assignmentCount: assignments.length,
      submissionCount: subs.length,
      latestTitle: assignments[0]?.title ?? '—',
    }
  }),
)

onMounted(() => {
  refresh()
  window.addEventListener(COLLABORATION_EVENT, refresh)
})

onBeforeUnmount(() => {
  window.removeEventListener(COLLABORATION_EVENT, refresh)
})
</script>

<template>
  <div class="portal-page">
    <nav class="breadcrumb muted small">
      <router-link to="/admin">管理首页</router-link>
      <span aria-hidden="true"> / </span>
      <span>三端协同看板</span>
    </nav>

    <header class="hero">
      <p class="eyebrow">学生 · 教师 · 管理</p>
      <h1>课堂与作业协同</h1>
      <p class="lead muted">
        汇总本机 localStorage 中的课堂、作业发布、学生提交与批改状态。答辩演示：教师发布 → 学生加入
        <code class="mono">{{ DEMO_CLASSROOM_CODE }}</code> → 提交 → 教师批改 → 本页刷新可见。
      </p>
    </header>

    <section class="kpi-grid">
      <article class="kpi"><span>课堂数</span><strong>{{ summary.classroomCount }}</strong></article>
      <article class="kpi"><span>已发布作业</span><strong>{{ summary.assignmentCount }}</strong></article>
      <article class="kpi"><span>学生提交</span><strong>{{ summary.submissionCount }}</strong></article>
      <article class="kpi"><span>加入记录</span><strong>{{ summary.enrollmentCount }}</strong></article>
      <article class="kpi warn"><span>待批改（估）</span><strong>{{ summary.pendingGradeCount }}</strong></article>
    </section>

    <section class="panel">
      <h2>课堂一览</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>课堂名称</th>
              <th>编号</th>
              <th>作业数</th>
              <th>提交数</th>
              <th>最近作业</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in classroomRows" :key="row.id">
              <td>{{ row.name }}</td>
              <td class="mono">{{ row.code }}</td>
              <td>{{ row.assignmentCount }}</td>
              <td>{{ row.submissionCount }}</td>
              <td>{{ row.latestTitle }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <h2>最近提交</h2>
      <p v-if="!recentSubmissions.length" class="muted small">暂无提交记录。请让学生加入课堂并提交作业。</p>
      <ul v-else class="sub-list">
        <li v-for="s in recentSubmissions" :key="s.id">
          <div class="sub-head">
            <strong>{{ s.studentName }}</strong>
            <span class="muted small mono">{{ s.roomCode }}</span>
          </div>
          <p class="preview">{{ s.preview }}</p>
          <p class="muted tiny">{{ s.submittedAt }}</p>
        </li>
      </ul>
    </section>

    <section class="flow panel muted-box">
      <h2>演示流程</h2>
      <ol>
        <li>教师登录 → 作业 → 选择「田忌赛马演示课堂」→ 布置作业</li>
        <li>学生登录 → 微课 → 加入课堂 → 填入 <code>{{ DEMO_CLASSROOM_CODE }}</code> → 提交作业</li>
        <li>教师 → 检查作业 → 批改打分</li>
        <li>管理员打开本页查看 KPI 与提交列表（同一浏览器本机数据）</li>
      </ol>
    </section>
  </div>
</template>

<style scoped>
.portal-page {
  width: min(960px, calc(100% - 40px));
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
.eyebrow {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: var(--gold);
}
.hero h1 {
  margin: 0 0 10px;
  color: var(--text-h);
}
.lead {
  margin: 0 0 20px;
  line-height: 1.65;
  max-width: 44rem;
}
.mono {
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 13px;
}
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 16px;
}
.kpi {
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  padding: 10px 12px;
}
.kpi span {
  display: block;
  font-size: 12px;
  color: var(--text-muted);
}
.kpi strong {
  display: block;
  margin-top: 4px;
  font-size: 22px;
  color: var(--text-h);
}
.kpi.warn strong {
  color: #c62828;
}
.panel {
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  padding: 16px;
  margin-bottom: 16px;
}
.panel h2 {
  margin: 0 0 12px;
  font-size: 1.05rem;
  color: var(--text-h);
}
.table-wrap {
  overflow-x: auto;
}
.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
.data-table th,
.data-table td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
  text-align: left;
}
.sub-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.sub-head {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.preview {
  margin: 4px 0;
  font-size: 14px;
  line-height: 1.55;
}
.tiny {
  margin: 0;
  font-size: 12px;
}
.muted-box {
  background: rgba(26, 47, 90, 0.04);
}
.flow ol {
  margin: 0;
  padding-left: 1.2rem;
  line-height: 1.75;
}
@media (max-width: 720px) {
  .kpi-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>

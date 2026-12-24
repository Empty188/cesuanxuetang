<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import TeacherWorkbenchTopBar from '../../components/teacher/TeacherWorkbenchTopBar.vue'
import {
  COLLABORATION_EVENT,
  getLatestAssignmentForRoom,
  resolveRoomCode,
} from '../../data/collaborationStore'
import {
  getTeacherWorkspaceEventName,
  listSubmissionRowsWithReview,
  upsertStudentReview,
} from '../../data/teacherWorkspaceStore'

const route = useRoute()
const EVENT_NAME = getTeacherWorkspaceEventName()

const roomCode = computed(() => resolveRoomCode(route.query.room))
const assignmentId = computed(() => {
  const q = route.query.assignmentId
  if (typeof q === 'string' && q.trim()) return q.trim()
  return getLatestAssignmentForRoom(roomCode.value)?.id ?? ''
})
const roomHint = computed(() => {
  const r = typeof route.query.room === 'string' ? route.query.room : ''
  return r || roomCode.value || '演示课堂'
})
const assignmentTitle = computed(() => getLatestAssignmentForRoom(roomCode.value)?.title ?? '')

const students = ref([])
const statusFilter = ref('all')
const keyword = ref('')
const expandedStudentId = ref('')
const formScore = ref(80)
const formComment = ref('')
const saveMsg = ref('')

function refresh() {
  students.value = listSubmissionRowsWithReview({
    roomCode: roomCode.value,
    assignmentId: assignmentId.value,
  })
}

const filteredStudents = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return students.value.filter((s) => {
    if (statusFilter.value === 'pending' && s.status !== '待批改') return false
    if (statusFilter.value === 'graded' && s.status !== '已批改') return false
    if (!kw) return true
    return (
      s.name.toLowerCase().includes(kw) ||
      s.studentId.toLowerCase().includes(kw) ||
      s.preview.toLowerCase().includes(kw)
    )
  })
})

const stats = computed(() => {
  const submitted = students.value.filter((s) => Boolean(s.submittedAt))
  const pending = submitted.filter((s) => s.status === '待批改').length
  const graded = submitted.filter((s) => s.status === '已批改').length
  return { submitted: submitted.length, pending, graded }
})

function toggleExpand(row) {
  if (expandedStudentId.value === row.studentId) {
    expandedStudentId.value = ''
    return
  }
  expandedStudentId.value = row.studentId
  formScore.value = Number.isFinite(row.score) ? row.score : 80
  formComment.value = row.comment || ''
  saveMsg.value = ''
}

function saveReview(row) {
  if (!row.submittedAt) return
  const score = Math.max(0, Math.min(100, Number(formScore.value) || 0))
  upsertStudentReview(row.studentId, {
    status: 'graded',
    score,
    comment: formComment.value.trim(),
  })
  refresh()
  const updated = students.value.find((x) => x.studentId === row.studentId)
  if (updated) {
    formScore.value = Number.isFinite(updated.score) ? updated.score : score
    formComment.value = updated.comment || formComment.value
  }
  saveMsg.value = `已保存：${row.name} ${score} 分`
}

function markPending(row) {
  if (!row.submittedAt) return
  upsertStudentReview(row.studentId, {
    status: 'pending',
    score: Number(formScore.value) || 0,
    comment: formComment.value.trim(),
  })
  refresh()
  saveMsg.value = `已标记为待批改：${row.name}`
}

onMounted(() => {
  refresh()
  window.addEventListener(EVENT_NAME, refresh)
  window.addEventListener(COLLABORATION_EVENT, refresh)
})

onBeforeUnmount(() => {
  window.removeEventListener(EVENT_NAME, refresh)
  window.removeEventListener(COLLABORATION_EVENT, refresh)
})
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <nav class="breadcrumb muted small">
      <router-link to="/teacher">教师工作台</router-link>
      <span aria-hidden="true"> / </span>
      <router-link to="/teacher/homework">作业</router-link>
      <span aria-hidden="true"> / </span>
      <span>检查作业</span>
    </nav>

    <header class="hero">
      <h1>学生作业列表</h1>
      <p class="lead muted">
        课堂 <strong>{{ roomHint }}</strong>
        <span v-if="assignmentTitle"> · 作业「{{ assignmentTitle }}」</span>
        · 提交 {{ stats.submitted }} 人，待批改 {{ stats.pending }} 人，已批改 {{ stats.graded }} 人（与学生端、管理端本机同步）。
      </p>
    </header>

    <section class="tools">
      <label class="tool-item">
        <span class="muted small">状态</span>
        <select v-model="statusFilter" class="tool-select">
          <option value="all">全部</option>
          <option value="pending">待批改</option>
          <option value="graded">已批改</option>
        </select>
      </label>
      <label class="tool-item grow">
        <span class="muted small">搜索</span>
        <input v-model.trim="keyword" class="tool-input" type="text" placeholder="姓名 / 学号 / 关键词" />
      </label>
    </section>

    <ul class="list">
      <li v-for="s in filteredStudents" :key="s.studentId" class="card">
        <div class="card-head">
          <div>
            <h2 class="name">{{ s.name }}</h2>
            <p class="meta muted small">学号 {{ s.studentId }} · 提交时间 {{ s.submittedAt || '—' }}</p>
          </div>
          <span class="pill" :class="s.statusClass">{{ s.status }}</span>
        </div>
        <p class="preview">{{ s.preview }}</p>
        <div class="card-actions">
          <button type="button" class="btn-ghost" @click="toggleExpand(s)">
            {{ expandedStudentId === s.studentId ? '收起详情' : '查看并批改' }}
          </button>
          <span v-if="s.status === '已批改'" class="score-pill">得分 {{ s.score ?? '—' }}</span>
        </div>
        <div v-if="expandedStudentId === s.studentId" class="detail">
          <p class="full-text">{{ s.body || '该同学尚未提交正文。' }}</p>
          <div class="review-grid">
            <label class="review-field">
              <span class="muted small">评分（0-100）</span>
              <input v-model.number="formScore" class="review-input" type="number" min="0" max="100" />
            </label>
            <label class="review-field grow">
              <span class="muted small">评语</span>
              <textarea
                v-model="formComment"
                class="review-text"
                rows="3"
                :placeholder="s.submittedAt ? '输入本次批改评语' : '该同学未提交，暂无法批改'"
              />
            </label>
          </div>
          <div class="card-actions">
            <button type="button" class="btn-ghost primary" :disabled="!s.submittedAt" @click="saveReview(s)">保存批改</button>
            <button type="button" class="btn-ghost" :disabled="!s.submittedAt" @click="markPending(s)">标记待批改</button>
            <span v-if="saveMsg" class="muted small">{{ saveMsg }}</span>
          </div>
        </div>
      </li>
    </ul>
    <p v-if="!filteredStudents.length" class="muted small empty">当前筛选下暂无记录。</p>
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
  margin: 0 0 10px;
  font-size: 1.45rem;
  color: var(--text-h);
}

.lead {
  margin: 0 0 22px;
  line-height: 1.6;
}

.tools {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.tool-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 150px;
}

.tool-item.grow {
  flex: 1;
  min-width: 220px;
}

.tool-select,
.tool-input {
  height: 36px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text-h);
  padding: 0 10px;
  font: inherit;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.card {
  padding: 18px 18px 14px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
}

.card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
}

.name {
  margin: 0 0 4px;
  font-size: 1.1rem;
  color: var(--text-h);
}

.meta {
  margin: 0;
}

.pill {
  flex-shrink: 0;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
}

.pill.ok {
  background: rgba(46, 125, 50, 0.12);
  color: #2e7d32;
  border: 1px solid rgba(46, 125, 50, 0.35);
}

.pill.pending {
  background: rgba(245, 166, 35, 0.15);
  color: #e65100;
  border: 1px solid rgba(245, 166, 35, 0.4);
}

.preview {
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.65;
  color: var(--text);
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-actions {
  display: flex;
  gap: 10px;
}

.btn-ghost {
  height: 34px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font-weight: 700;
  font-size: 13px;
  cursor: pointer;
}

.btn-ghost:hover {
  border-color: rgba(245, 166, 35, 0.45);
  color: var(--brand);
}

.btn-ghost.primary {
  border-color: rgba(46, 125, 50, 0.45);
  color: #2e7d32;
}

.score-pill {
  height: 34px;
  display: inline-flex;
  align-items: center;
  padding: 0 10px;
  border-radius: 999px;
  background: rgba(46, 125, 50, 0.12);
  color: #2e7d32;
  border: 1px solid rgba(46, 125, 50, 0.35);
  font-size: 12px;
  font-weight: 800;
}

.detail {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--border);
}

.full-text {
  margin: 0 0 10px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--text);
  white-space: pre-wrap;
}

.review-grid {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.review-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 140px;
}

.review-field.grow {
  flex: 1;
  min-width: 220px;
}

.review-input,
.review-text {
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text-h);
  padding: 8px 10px;
  font: inherit;
}

.review-text {
  resize: vertical;
}

.empty {
  margin-top: 12px;
}
</style>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TeacherWorkbenchTopBar from '../../../components/teacher/TeacherWorkbenchTopBar.vue'
import { findTeacherLeaveById, reviewTeacherLeave } from '../../../data/teacherLeaveStore'

const route = useRoute()
const router = useRouter()

const row = computed(() => {
  const id = typeof route.query.id === 'string' ? route.query.id : ''
  return findTeacherLeaveById(id)
})

function backToList() {
  router.push('/teacher/workspace/student-leave')
}

function doReview(passed) {
  if (!row.value) return
  reviewTeacherLeave(row.value.id, passed)
  backToList()
}
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <header class="hero">
      <h1>请假审批</h1>
      <p class="lead muted">查看请假详细信息和时间，并完成审批。</p>
    </header>

    <section v-if="row" class="panel">
      <h2>{{ row.name }} · {{ row.cls }}</h2>
      <p><strong>请假时间：</strong>{{ row.range }}</p>
      <p><strong>请假类型：</strong>{{ row.reason }}</p>
      <p><strong>详细信息：</strong>{{ row.detail }}</p>
      <div class="actions">
        <button type="button" class="btn pass" @click="doReview(true)">通过</button>
        <button type="button" class="btn reject" @click="doReview(false)">驳回</button>
      </div>
    </section>
    <section v-else class="panel">
      <p class="muted">未找到该请假记录。</p>
    </section>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(760px, calc(100% - 40px));
  margin: 0 auto;
  padding: 20px 0 48px;
}

.hero h1 {
  margin: 0 0 8px;
  font-size: 1.45rem;
  color: var(--text-h);
}

.lead {
  margin: 0 0 20px;
}

.panel {
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
  padding: 18px;
}

.panel h2 {
  margin: 0 0 12px;
  color: var(--text-h);
  font-size: 1.1rem;
}

.panel p {
  margin: 0 0 10px;
  line-height: 1.6;
}

.actions {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}

.btn {
  height: 38px;
  padding: 0 16px;
  border-radius: 999px;
  border: none;
  font-weight: 800;
  cursor: pointer;
}

.btn.pass {
  background: #16a34a;
  color: #fff;
}

.btn.reject {
  background: #dc2626;
  color: #fff;
}
</style>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import TeacherWorkbenchTopBar from '../../components/teacher/TeacherWorkbenchTopBar.vue'
import { listClassrooms } from '../../data/collaborationStore'
import { DEMO_CLASSROOM_CODE } from '../../data/teacherDemoCodes'

const router = useRouter()
const classrooms = listClassrooms()
const selectedClassId = ref(
  classrooms.find((c) => c.code === DEMO_CLASSROOM_CODE)?.id ?? classrooms[0]?.id ?? '',
)

function goNext() {
  const room = classrooms.find((c) => c.id === selectedClassId.value)
  if (!room) return
  router.push({
    path: '/teacher/homework/actions',
    query: { room: room.code, scope: 'classroom' },
  })
}
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <nav class="breadcrumb muted small">
      <router-link to="/teacher">教师工作台</router-link>
      <span aria-hidden="true"> / </span>
      <span>作业</span>
    </nav>
    <header class="hero">
      <h1>作业</h1>
      <p class="lead muted">选择课堂后布置或批改；课堂编号与学生加入、管理端协同看板一致。</p>
    </header>

    <section class="panel">
      <label class="field">
        <span class="lbl">选择课堂</span>
        <select v-model="selectedClassId" class="sel">
          <option v-for="c in classrooms" :key="c.id" :value="c.id">
            {{ c.name }}（{{ c.code }}）
          </option>
        </select>
      </label>
      <button type="button" class="btn-next" @click="goNext">下一步</button>
    </section>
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

.panel {
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
  padding: 18px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
}

.lbl {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-h);
}

.sel {
  height: 44px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  padding: 0 12px;
  background: var(--bg);
  color: var(--text-h);
  font: inherit;
}

.btn-next {
  height: 42px;
  padding: 0 18px;
  border: none;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%);
  color: #fff;
  font-weight: 800;
  cursor: pointer;
}
</style>

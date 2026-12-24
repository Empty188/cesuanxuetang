<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import TeacherWorkbenchTopBar from '../../../components/teacher/TeacherWorkbenchTopBar.vue'
import { getTeacherLeaveEventName, listTeacherLeaveRows } from '../../../data/teacherLeaveStore'

const router = useRouter()
const activeTab = ref('pending')
const leaveRows = ref([])
const EVENT_NAME = getTeacherLeaveEventName()

function refreshRows() {
  leaveRows.value = listTeacherLeaveRows()
}

const filteredRows = computed(() => {
  if (activeTab.value === 'approved') return leaveRows.value.filter((r) => r.status === '已通过')
  return leaveRows.value.filter((r) => r.status === '待审批')
})

onMounted(() => {
  refreshRows()
  window.addEventListener(EVENT_NAME, refreshRows)
})

onUnmounted(() => {
  window.removeEventListener(EVENT_NAME, refreshRows)
})
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <header class="hero">
      <h1>学生请假</h1>
      <p class="lead muted">查看学生提交的请假申请与审批状态（演示数据）。</p>
    </header>
    <nav class="status-nav" aria-label="审批状态">
      <button type="button" class="tab-btn" :class="{ active: activeTab === 'pending' }" @click="activeTab = 'pending'">
        待审批
      </button>
      <button
        type="button"
        class="tab-btn"
        :class="{ active: activeTab === 'approved' }"
        @click="activeTab = 'approved'"
      >
        已通过
      </button>
    </nav>
    <section class="panel">
      <table class="tbl">
        <thead>
          <tr>
            <th>学生</th>
            <th>班级</th>
            <th>时间</th>
            <th>类型</th>
            <th>状态</th>
            <th v-if="activeTab === 'pending'">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in filteredRows" :key="`${r.id}-${i}`">
            <td>{{ r.name }}</td>
            <td>{{ r.cls }}</td>
            <td>{{ r.range }}</td>
            <td>{{ r.reason }}</td>
            <td>
              <span :class="['pill', r.status === '待审批' ? 'pending' : 'ok']">{{ r.status }}</span>
            </td>
            <td v-if="activeTab === 'pending'">
              <button
                type="button"
                class="enter-btn"
                @click="router.push({ path: '/teacher/workspace/student-leave/review', query: { id: r.id } })"
              >
                进入审批
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(880px, calc(100% - 40px));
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

.status-nav {
  display: flex;
  gap: 10px;
  margin-bottom: 12px;
}

.tab-btn {
  height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font-weight: 700;
  cursor: pointer;
}

.tab-btn.active {
  border-color: rgba(245, 166, 35, 0.55);
  background: rgba(245, 166, 35, 0.14);
}

.panel {
  padding: 16px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  overflow: auto;
}

.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.tbl th,
.tbl td {
  text-align: left;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
}

.tbl th {
  font-weight: 800;
  color: var(--text-h);
  background: var(--brand-bg-subtle);
}

.pill {
  display: inline-block;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.pill.pending {
  background: rgba(245, 166, 35, 0.2);
  color: #b45309;
}

.pill.ok {
  background: rgba(34, 197, 94, 0.15);
  color: #15803d;
}

.enter-btn {
  height: 30px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
</style>

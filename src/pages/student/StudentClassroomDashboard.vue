<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../../composables/useAuth'
import { DEMO_CLASSROOM_CODE } from '../../data/teacherDemoCodes'
import {
  COLLABORATION_EVENT,
  getClassroomByCode,
  resolveRoomCode,
  summarizeRoomForStudent,
} from '../../data/collaborationStore'

const route = useRoute()
const router = useRouter()
const { username } = useAuth()

const code = computed(() => {
  const q = route.query.code
  if (typeof q === 'string' && q.trim()) return q.trim()
  try {
    return sessionStorage.getItem('stratalgo_student_classroom_v1') || ''
  } catch {
    return ''
  }
})

const roomCode = computed(() => resolveRoomCode(code.value))

const courseId = computed(() => {
  const q = route.query.courseId
  if (typeof q === 'string' && q.trim()) return q.trim()
  try {
    return sessionStorage.getItem('stratalgo_student_course_id_v1') || ''
  } catch {
    return ''
  }
})

const classroom = computed(() => getClassroomByCode(roomCode.value))

const studentId = computed(() => {
  const u = String(username.value ?? '').trim()
  return u ? `stu-${u}` : 'stu-guest'
})

const stats = ref({ total: 1, pending: 1, graded: 0 })

function refreshStats() {
  stats.value = summarizeRoomForStudent(roomCode.value, studentId.value)
}

watch(
  code,
  (c) => {
    if (!String(c ?? '').trim()) {
      router.replace({ path: '/courses' })
    }
  },
  { immediate: true },
)

watch([roomCode, studentId], refreshStats, { immediate: true })

function goSubmit() {
  router.push({
    path: '/student/homework/submit',
    query: { code: roomCode.value || DEMO_CLASSROOM_CODE, courseId: courseId.value || undefined },
  })
}

function goBack() {
  if (courseId.value) {
    router.push(`/course/${courseId.value}/classroom-join`)
    return
  }
  router.push('/courses')
}

onMounted(() => {
  window.addEventListener(COLLABORATION_EVENT, refreshStats)
})

onBeforeUnmount(() => {
  window.removeEventListener(COLLABORATION_EVENT, refreshStats)
})
</script>

<template>
  <div class="dash-page">
    <button type="button" class="back-btn" @click="goBack">← 返回</button>
    <nav class="breadcrumb muted small">
      <router-link to="/courses">微课列表</router-link>
      <span aria-hidden="true"> / </span>
      <span>我的课堂</span>
    </nav>

    <p class="section-hint">以下课堂有尚未完成的作业（与教师端、管理端本机数据同步）</p>

    <article class="room-card" @click="goSubmit">
      <div class="thumb" aria-hidden="true" />
      <div class="body">
        <h1 class="room-title">
          《{{ classroom?.courseTitle || '田忌赛马的算法密码' }}》（{{ roomCode || DEMO_CLASSROOM_CODE }}）
        </h1>
        <p class="teacher muted">授课教师：{{ classroom?.teacherName || '演示教师' }}</p>
        <p class="status-line">
          共 <strong>{{ stats.total }}</strong> 次作业，<strong class="warn">{{ stats.pending }}</strong> 次待处理，
          <strong>{{ stats.graded }}</strong> 份已批改
        </p>
        <p class="cta muted small">点击本卡片进入作业作答页；教师发布作业后此处数字会自动更新。</p>
      </div>
    </article>
  </div>
</template>

<style scoped>
.dash-page {
  width: min(720px, calc(100% - 40px));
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
.back-btn:hover {
  border-color: rgba(245, 166, 35, 0.45);
  color: var(--brand);
}
.breadcrumb {
  margin-bottom: 20px;
}
.breadcrumb a {
  color: var(--brand);
  font-weight: 700;
  text-decoration: none;
}
.section-hint {
  text-align: center;
  margin: 0 0 18px;
  font-size: 15px;
  color: var(--text-muted);
  font-weight: 600;
}
.room-card {
  display: flex;
  gap: 16px;
  padding: 18px 18px 16px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
  cursor: pointer;
  transition: box-shadow 0.2s, transform 0.15s;
}
.room-card:hover {
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}
.thumb {
  flex-shrink: 0;
  width: 88px;
  height: 88px;
  border-radius: 8px;
  background: linear-gradient(135deg, #1a2f5a 0%, #3d5a9e 45%, #1565c0 100%);
  border: 1px solid rgba(255, 255, 255, 0.15);
}
.body {
  min-width: 0;
}
.room-title {
  margin: 0 0 6px;
  font-size: 1.1rem;
  font-weight: 800;
  color: var(--text-h);
  line-height: 1.35;
}
.teacher {
  margin: 0 0 10px;
  font-size: 14px;
}
.status-line {
  margin: 0 0 8px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text);
}
.warn {
  color: #c62828;
  font-weight: 900;
}
.cta {
  margin: 0;
}
</style>

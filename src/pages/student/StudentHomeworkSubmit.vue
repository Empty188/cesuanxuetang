<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '../../composables/useAuth'
import { DEMO_CLASSROOM_CODE } from '../../data/teacherDemoCodes'
import {
  COLLABORATION_EVENT,
  getLatestAssignmentForRoom,
  getSubmissionForStudent,
  resolveRoomCode,
  submitHomework,
} from '../../data/collaborationStore'

const route = useRoute()
const router = useRouter()
const { username } = useAuth()

const roomCode = computed(() => resolveRoomCode(route.query.code))
const courseId = computed(() => {
  const q = route.query.courseId
  if (typeof q === 'string' && q.trim()) return q.trim()
  try {
    return sessionStorage.getItem('stratalgo_student_course_id_v1') || ''
  } catch {
    return ''
  }
})

const assignment = ref(null)
const editorBody = ref('')
const submitMsg = ref('')

const studentId = computed(() => {
  const u = String(username.value ?? '').trim()
  return u ? `stu-${u}` : 'stu-guest'
})

function loadAssignment() {
  assignment.value = getLatestAssignmentForRoom(roomCode.value)
  const sub = assignment.value
    ? getSubmissionForStudent(assignment.value.id, studentId.value)
    : null
  if (sub?.body) editorBody.value = sub.body
}

function submit() {
  const body = editorBody.value.trim()
  if (!body) {
    submitMsg.value = '请先填写作答内容'
    return
  }
  if (!assignment.value) {
    submitMsg.value = '教师尚未发布作业，请稍后再试'
    return
  }
  submitHomework({
    assignmentId: assignment.value.id,
    roomCode: roomCode.value,
    studentId: studentId.value,
    studentName: username.value || '学生',
    body,
  })
  submitMsg.value = '已提交，教师端「检查作业」可查看并批改'
}

function backClassroom() {
  router.push({ path: '/student/classroom', query: { code: roomCode.value, courseId: courseId.value || undefined } })
}

onMounted(() => {
  loadAssignment()
  window.addEventListener(COLLABORATION_EVENT, loadAssignment)
})

onBeforeUnmount(() => {
  window.removeEventListener(COLLABORATION_EVENT, loadAssignment)
})

const assignmentParagraphs = computed(() => {
  const c =
    assignment.value?.content ??
    '教师尚未发布本课堂作业。请提醒教师在「作业 → 布置作业」中发布，课堂编号与教师端一致（如 KT-DEMO-2026）。'
  return c.split('\n\n').filter(Boolean)
})
</script>

<template>
  <div class="assign-page">
    <nav class="breadcrumb muted small">
      <router-link to="/courses">微课列表</router-link>
      <span aria-hidden="true"> / </span>
      <router-link :to="{ path: '/student/classroom', query: { code: roomCode, courseId: courseId || undefined } }"
        >我的课堂</router-link
      >
      <span aria-hidden="true"> / </span>
      <span>提交作业</span>
    </nav>

    <div class="assign-card">
      <div class="assign-top">
        <span class="status-pill">{{ assignment ? '开启中' : '待发布' }}</span>
        <span v-if="assignment" class="deadline">提交截止于：{{ assignment.deadline || '—' }}</span>
      </div>

      <h1 class="assign-title">{{ assignment?.title || '《田忌赛马的算法密码》' }}</h1>
      <p class="assign-sub">课堂 {{ roomCode || DEMO_CLASSROOM_CODE }} · 三端协同演示</p>

      <div class="assign-body muted">
        <p v-for="(para, i) in assignmentParagraphs" :key="i">{{ para }}</p>
      </div>
      <p class="attach muted small">暂无附件</p>

      <div class="notice">
        <div class="notice-label">说明</div>
        <p>
          提交后将同步至<strong>教师端批改</strong>与<strong>管理端协同看板</strong>。可多次提交，以<strong>最后一次</strong>为准。
        </p>
      </div>

      <div v-if="submitMsg" class="ok-banner" role="status">{{ submitMsg }}</div>

      <div class="editor-wrap">
        <textarea v-model="editorBody" class="editor" rows="10" placeholder="在此输入作答内容" />
      </div>

      <button type="button" class="btn-submit" @click="submit">提交</button>

      <p class="muted small foot-hint">若手机上不方便上传附件，你也可以在 PC 上提交本次作业。</p>
      <button type="button" class="btn-secondary-full" @click="backClassroom">返回课堂</button>
    </div>
  </div>
</template>

<style scoped>
.assign-page {
  min-height: calc(100vh - 80px);
  background: #eceff1;
  padding: 16px 16px 40px;
}
.breadcrumb {
  max-width: 640px;
  margin: 0 auto 12px;
  font-size: 13px;
}
.breadcrumb a {
  color: #00897b;
  font-weight: 700;
  text-decoration: none;
}
.assign-card {
  max-width: 640px;
  margin: 0 auto;
  background: #fff;
  border-radius: 4px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  padding: 20px 22px 24px;
  color: #333;
}
.assign-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}
.status-pill {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  background: #43a047;
}
.deadline {
  font-size: 13px;
  color: #546e7a;
}
.assign-title {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;
  color: #263238;
}
.assign-sub {
  margin: 0 0 16px;
  font-size: 14px;
  color: #78909c;
}
.assign-body {
  font-size: 14px;
  line-height: 1.75;
  margin-bottom: 12px;
}
.assign-body p {
  margin: 0 0 10px;
}
.attach {
  margin: 0 0 18px;
}
.notice {
  border: 1px solid #ffe082;
  background: #fffde7;
  border-radius: 4px;
  padding: 12px 14px;
  margin-bottom: 18px;
  font-size: 14px;
  line-height: 1.65;
  color: #5d4037;
}
.notice-label {
  font-weight: 800;
  margin-bottom: 6px;
  color: #f57f17;
}
.ok-banner {
  margin-bottom: 14px;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 700;
  color: #2e7d32;
  background: #e8f5e9;
  border: 1px solid #a5d6a7;
}
.editor-wrap {
  border: 1px solid #cfd8dc;
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 12px;
}
.editor {
  width: 100%;
  border: none;
  padding: 14px;
  font-size: 14px;
  line-height: 1.6;
  resize: vertical;
  min-height: 200px;
  font-family: inherit;
  background: #fff;
  color: #333;
}
.btn-submit {
  width: 100%;
  height: 46px;
  border: none;
  border-radius: 4px;
  font-size: 16px;
  font-weight: 800;
  color: #fff;
  background: #26a69a;
  cursor: pointer;
  margin-bottom: 12px;
}
.foot-hint {
  margin: 0 0 12px;
  text-align: center;
  line-height: 1.5;
}
.btn-secondary-full {
  width: 100%;
  height: 44px;
  border-radius: 4px;
  border: 1px solid #1e88e5;
  background: #fff;
  color: #1565c0;
  font-weight: 800;
  font-size: 15px;
  cursor: pointer;
}
</style>

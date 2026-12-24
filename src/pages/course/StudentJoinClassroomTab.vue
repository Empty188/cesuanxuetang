<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../../composables/useAuth'
import { useCourse } from '../../composables/useCourse'
import { DEMO_CLASSROOM_CODE } from '../../data/teacherDemoCodes'
import {
  enrollStudent,
  getClassroomByCode,
  listRosterForRoom,
  resolveRoomCode,
} from '../../data/collaborationStore'

const router = useRouter()
const { courseId } = useCourse()
const { username } = useAuth()

const codeInput = ref('')
const joinedCode = ref('')
const headcount = ref(0)
const roomTitle = ref('')

function join() {
  const c = resolveRoomCode(codeInput.value.trim())
  if (!c) return
  joinedCode.value = c
  const room = getClassroomByCode(c)
  roomTitle.value = room?.name ?? c
  headcount.value = listRosterForRoom(c).length
}

function useDemoCode() {
  codeInput.value = DEMO_CLASSROOM_CODE
  join()
}

function enterClassroom() {
  if (!joinedCode.value) return
  const sid = String(username.value ?? '').trim()
  const studentId = sid ? `stu-${sid}` : 'stu-guest'
  enrollStudent({
    roomCode: joinedCode.value,
    studentId,
    studentName: username.value || '学生',
  })
  try {
    sessionStorage.setItem('stratalgo_student_classroom_v1', joinedCode.value)
    sessionStorage.setItem('stratalgo_student_course_id_v1', String(courseId.value || ''))
  } catch {
    /* ignore */
  }
  router.push({ path: '/student/classroom', query: { code: joinedCode.value, courseId: courseId.value } })
}
</script>

<template>
  <section class="tab-section">
    <div class="tab-section-inner">
      <nav class="breadcrumb muted small">
        <router-link :to="`/course/${courseId}/video`">返回微课</router-link>
        <span aria-hidden="true"> / </span>
        <span>加入课堂</span>
      </nav>
      <h2 class="tab-title">加入课堂</h2>
      <p class="lead muted">
        输入课堂编号后加入；与教师端布置作业使用同一编号（演示推荐
        <code class="mono">{{ DEMO_CLASSROOM_CODE }}</code>）。加入后可提交作业，教师端与管理端可查看。
      </p>

      <div class="panel">
        <label class="field">
          <span class="lbl">课堂编号</span>
          <input
            v-model.trim="codeInput"
            type="text"
            class="inp"
            :placeholder="`示例：${DEMO_CLASSROOM_CODE}`"
            autocomplete="off"
            @keydown.enter.prevent="join"
          />
        </label>
        <div class="btn-row">
          <button type="button" class="btn-primary" @click="join">验证课堂</button>
          <button type="button" class="btn-demo" @click="useDemoCode">填入示例编号</button>
        </div>
      </div>

      <div v-if="joinedCode" class="panel joined">
        <p>已加入：<strong class="mono">{{ joinedCode }}</strong> · {{ roomTitle }}</p>
        <p class="muted small">课堂人数（含演示名单与本次加入）：<strong>{{ headcount }}</strong> 人</p>
        <button type="button" class="btn-primary wide" @click="enterClassroom">查看课堂与作业</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tab-section {
  padding-top: 8px;
}
.tab-section-inner {
  padding-bottom: 8px;
}
.breadcrumb {
  margin-bottom: 12px;
}
.breadcrumb a {
  color: var(--brand);
  font-weight: 700;
  text-decoration: none;
}
.tab-title {
  margin: 0 0 8px;
  color: var(--text-h);
  font-size: 20px;
}
.lead {
  margin: 0 0 16px;
  line-height: 1.65;
  max-width: 40rem;
}
.mono {
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 14px;
}
.panel {
  padding: 18px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  margin-bottom: 12px;
}
.joined p {
  margin: 0 0 8px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
}
.lbl {
  font-weight: 700;
  font-size: 13px;
}
.inp {
  height: 44px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font: inherit;
}
.btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.btn-primary {
  height: 42px;
  padding: 0 18px;
  border-radius: 999px;
  border: none;
  font-weight: 800;
  color: #fff;
  cursor: pointer;
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%);
}
.btn-demo {
  height: 42px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px dashed rgba(245, 166, 35, 0.55);
  background: rgba(245, 166, 35, 0.1);
  font-weight: 800;
  cursor: pointer;
}
.wide {
  width: 100%;
  margin-top: 8px;
}
</style>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { listClassrooms, listRosterForRoom } from '../../data/collaborationStore'
import { DEMO_CLASSROOM_CODE } from '../../data/teacherDemoCodes'
import { demoHeadcountFromCode } from '../../utils/teacherDemo'

const router = useRouter()
const courseTitle = '田忌赛马的算法密码：从古代兵法到贪心策略'
const classroomList = computed(() =>
  listClassrooms().map((c) => ({
    id: c.id,
    roomName: c.name,
    roomCode: c.code,
    students: listRosterForRoom(c.code).map((s) => s.name),
  })),
)

const codeInput = ref('')
const joinedCode = ref('')
const headcount = ref(0)
const manageClassId = ref('')

function isManaging(roomId) {
  return manageClassId.value === roomId
}

function join() {
  const c = codeInput.value.trim()
  if (!c) return
  joinedCode.value = c
  headcount.value = demoHeadcountFromCode(c)
}

function useDemoCode() {
  codeInput.value = DEMO_CLASSROOM_CODE
  join()
}

function openManage(roomId) {
  manageClassId.value = manageClassId.value === roomId ? '' : roomId
}

function openPreClass(room) {
  manageClassId.value = ''
  router.push({
    path: '/teacher/classroom/prep',
    query: {
      roomId: room.id,
      roomName: room.roomName,
      roomCode: room.roomCode,
      size: String(room.students.length),
    },
  })
}
</script>

<template>
  <div class="sub-page">
    <button type="button" class="back-btn" @click="router.push('/teacher')">← 返回</button>
    <nav class="breadcrumb muted small"><router-link to="/teacher">教师工作台</router-link><span aria-hidden="true"> / </span><span>我的课堂</span></nav>

    <header class="hero">
      <p class="eyebrow">课堂</p>
      <h1>我的课堂</h1>
      <p class="lead muted">
        下方为已配置课堂（含演示课堂 <code class="mono">{{ DEMO_CLASSROOM_CODE }}</code>）。名单与学生加入记录本机同步，可进入上课或前往「作业布置」发布/批改。
      </p>
    </header>

    <section class="panel">
      <h2 class="panel-title">已进入课堂</h2>
      <article v-for="room in classroomList" :key="room.id" class="room-block">
        <div class="room-card">
          <div class="room-main">
            <h3>{{ courseTitle }}</h3>
            <p class="muted">{{ room.roomName }} · 课堂编号 {{ room.roomCode }}</p>
            <p class="student-count">学生人数：<strong>{{ room.students.length }}</strong> 人</p>
          </div>
          <div class="room-actions">
            <button
              type="button"
              class="btn-secondary"
              :class="{ active: isManaging(room.id) }"
              @click="openManage(room.id)"
            >
              {{ isManaging(room.id) ? '收起名单' : '管理学生' }}
            </button>
            <button type="button" class="btn-primary" @click="openPreClass(room)">上课</button>
          </div>
        </div>

        <div v-if="isManaging(room.id)" class="roster-panel">
          <p class="roster-title">课堂名单</p>
          <p class="muted small roster-meta">
            当前人数：{{ room.students.length }} 人（含学生端加入记录；演示环境为只读名单）
          </p>
          <ul class="student-list">
            <li v-for="(name, idx) in room.students" :key="`${name}-${idx}`">
              <span>{{ idx + 1 }}. {{ name }}</span>
            </li>
          </ul>
        </div>
      </article>
    </section>

    <section class="panel">
      <label class="field">
        <span class="lbl">课堂编号（手动加入）</span>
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
        <button type="button" class="btn-primary" @click="join">进入课堂</button>
        <button type="button" class="btn-demo" @click="useDemoCode">填入示例编号</button>
      </div>
    </section>

    <section v-if="joinedCode" class="panel joined">
      <p class="room-line">
        已加入：<strong class="mono">{{ joinedCode }}</strong>
      </p>
      <p class="count-line">
        当前课堂人数（演示数据）：<strong>{{ headcount }}</strong> 人
      </p>
    </section>
  </div>
</template>

<style scoped>
.sub-page {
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
  font-size: clamp(1.35rem, 2.5vw, 1.65rem);
  color: var(--text-h);
}

.eyebrow {
  margin: 0 0 6px;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--gold);
}

.lead {
  margin: 0 0 20px;
  line-height: 1.65;
  max-width: 40rem;
}

.mono {
  font-family: var(--mono, ui-monospace, monospace);
  font-size: 14px;
}

.panel {
  padding: 20px 20px 18px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
  margin-bottom: 16px;
}

.panel-title {
  margin: 0 0 12px;
  font-size: 1.05rem;
  color: var(--text-h);
}

.room-block {
  margin-bottom: 10px;
}

.room-block:last-child {
  margin-bottom: 0;
}

.room-card {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px;
}

.roster-panel {
  margin-top: 0;
  padding: 12px 14px 10px;
  border: 1px solid var(--border);
  border-top: none;
  border-radius: 0 0 12px 12px;
  background: rgba(26, 47, 90, 0.04);
}

.room-block:has(.roster-panel) .room-card {
  border-radius: 12px 12px 0 0;
  margin-bottom: 0;
}

.roster-title {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 800;
  color: var(--text-h);
}

.roster-meta {
  margin: 0 0 8px;
}

.room-card h3 {
  margin: 0 0 6px;
  color: var(--text-h);
  font-size: 15px;
}

.room-card p {
  margin: 0 0 4px;
}

.student-count {
  color: var(--text-h);
}

.room-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.manage-add {
  display: flex;
  gap: 10px;
  margin-bottom: 12px;
}

.student-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 260px;
  overflow: auto;
}

.student-list li {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 10px;
  border-bottom: 1px solid var(--border);
}

.btn-danger {
  height: 30px;
  border: 1px solid rgba(220, 38, 38, 0.4);
  border-radius: 8px;
  background: rgba(220, 38, 38, 0.08);
  color: #b91c1c;
  padding: 0 10px;
  font-weight: 700;
  cursor: pointer;
}

.joined .room-line,
.joined .count-line {
  margin: 0 0 10px;
  font-size: 15px;
  color: var(--text-h);
}

.count-line {
  margin-bottom: 18px !important;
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

.inp {
  height: 46px;
  padding: 0 14px;
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font: inherit;
}

.inp:focus {
  outline: none;
  border-color: rgba(245, 166, 35, 0.55);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.15);
}

.btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.btn-primary {
  height: 44px;
  padding: 0 20px;
  border-radius: 999px;
  border: none;
  font-weight: 800;
  cursor: pointer;
  color: #fff;
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%);
}

.btn-demo {
  height: 44px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px dashed rgba(245, 166, 35, 0.65);
  background: rgba(245, 166, 35, 0.1);
  color: var(--text-h);
  font-weight: 800;
  font-size: 14px;
  cursor: pointer;
}

.btn-demo:hover {
  background: rgba(245, 166, 35, 0.18);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.btn-secondary {
  height: 42px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font-weight: 800;
  cursor: pointer;
}

.btn-secondary:hover {
  border-color: rgba(245, 166, 35, 0.45);
  color: var(--brand);
}

.btn-secondary.active {
  border-color: rgba(26, 47, 90, 0.45);
  background: rgba(26, 47, 90, 0.08);
  color: var(--brand);
}

@media (max-width: 760px) {
  .room-card,
  .manage-add {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>

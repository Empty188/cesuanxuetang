<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute()
const router = useRouter()

const roomName = computed(() => String(route.query.roomName || '未命名课堂'))
const roomCode = computed(() => String(route.query.roomCode || '—'))
const roomSize = computed(() => String(route.query.size || '—'))
const activeTool = ref('attendance')

const rosterByRoomCode = {
  'TJSM-23CS12': ['林浩然', '周雨桐', '陈思远', '黄嘉怡', '吴泽宇', '李欣然', '宋明轩', '郑可心', '许博文', '彭语涵', '谢天朗', '何婉宁'],
  'TJSM-24CS34': ['方子墨', '邓舒雅', '罗俊熙', '郭诗琪', '唐一鸣', '潘若溪', '贺承宇', '姚芷晴', '魏星辰', '曹知夏', '姜慕白', '段可歆'],
}

const baseStudents = computed(() => {
  const known = rosterByRoomCode[roomCode.value]
  if (Array.isArray(known) && known.length) return known
  const size = Math.max(1, Number.parseInt(roomSize.value, 10) || 1)
  return Array.from({ length: size }, (_, i) => `学生${String(i + 1).padStart(2, '0')}`)
})

const signInSet = ref(new Set(baseStudents.value.slice(0, Math.max(1, Math.floor(baseStudents.value.length * 0.5)))))
const pickedName = ref('')
const qaQuestion = ref('')
const qaPublishedQuestion = ref('')
const qaAnswers = ref([])
const examFileName = ref('')
const examStart = ref('2026-04-23T15:00')
const examEnd = ref('2026-04-23T17:00')
const examDuration = ref(120)

const signedStudents = computed(() => baseStudents.value.filter((n) => signInSet.value.has(n)))
const unsignedStudents = computed(() => baseStudents.value.filter((n) => !signInSet.value.has(n)))
const attendanceCode = computed(() => `ATT-${roomCode.value}-${Date.now().toString().slice(-6)}`)
const qrUrl = computed(
  () =>
    `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
      `${roomName.value}|${roomCode.value}|${attendanceCode.value}`,
    )}`,
)

function goBack() {
  router.push({
    path: '/teacher/classroom/prep',
    query: {
      roomName: roomName.value,
      roomCode: roomCode.value,
      size: roomSize.value,
    },
  })
}

function toggleSign(name) {
  const next = new Set(signInSet.value)
  if (next.has(name)) next.delete(name)
  else next.add(name)
  signInSet.value = next
}

function drawStudent() {
  if (!baseStudents.value.length) return
  const idx = Math.floor(Math.random() * baseStudents.value.length)
  pickedName.value = baseStudents.value[idx]
}

function publishQuestion() {
  const q = qaQuestion.value.trim()
  if (!q) return
  qaPublishedQuestion.value = q
  qaAnswers.value = baseStudents.value.map((name, i) => ({
    name,
    answer: `这是 ${name} 对问题「${q.slice(0, 16)}${q.length > 16 ? '...' : ''}」的回答（演示）。`,
    ts: `${8 + (i % 4)}:${String(10 + (i % 50)).padStart(2, '0')}`,
  }))
}

function onExamFileChange(e) {
  const file = e?.target?.files?.[0]
  examFileName.value = file ? file.name : ''
}
</script>

<template>
  <div class="sub-page">
    <button type="button" class="back-btn" @click="goBack">← 返回</button>
    <nav class="breadcrumb muted small">
      <router-link to="/teacher">教师工作台</router-link>
      <span aria-hidden="true"> / </span>
      <router-link to="/teacher/classroom">我的课堂</router-link>
      <span aria-hidden="true"> / </span>
      <router-link :to="{ path: '/teacher/classroom/prep', query: { roomName, roomCode, size: roomSize } }"
        >上课准备</router-link
      >
      <span aria-hidden="true"> / </span>
      <span>课堂进行中</span>
    </nav>

    <header class="hero">
      <h1>课堂进行中</h1>
      <p class="lead muted">{{ roomName }} · 课堂编号 {{ roomCode }} · 学生 {{ roomSize }} 人</p>
    </header>

    <section class="panel">
      <div class="tool-grid">
        <button type="button" class="tool-btn" :class="{ active: activeTool === 'attendance' }" @click="activeTool = 'attendance'">考勤</button>
        <button type="button" class="tool-btn" :class="{ active: activeTool === 'pick' }" @click="activeTool = 'pick'">抽人</button>
        <button type="button" class="tool-btn" :class="{ active: activeTool === 'qa' }" @click="activeTool = 'qa'">问答</button>
        <button type="button" class="tool-btn" :class="{ active: activeTool === 'exam' }" @click="activeTool = 'exam'">考试</button>
      </div>
    </section>

    <section v-if="activeTool === 'attendance'" class="panel">
      <h2 class="section-title">动态码考勤</h2>
      <div class="attendance-grid">
        <div class="qr-wrap">
          <img class="qr" :src="qrUrl" alt="动态码考勤二维码" />
          <p class="muted small">动态码：{{ attendanceCode }}</p>
        </div>
        <div class="sign-lists">
          <div class="sign-box">
            <h3>已签到（{{ signedStudents.length }}）</h3>
            <ul>
              <li v-for="n in signedStudents" :key="`in-${n}`">
                <span>{{ n }}</span>
                <button type="button" class="tiny-btn" @click="toggleSign(n)">取消</button>
              </li>
            </ul>
          </div>
          <div class="sign-box">
            <h3>未签到（{{ unsignedStudents.length }}）</h3>
            <ul>
              <li v-for="n in unsignedStudents" :key="`out-${n}`">
                <span>{{ n }}</span>
                <button type="button" class="tiny-btn" @click="toggleSign(n)">签到</button>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>

    <section v-if="activeTool === 'pick'" class="panel">
      <h2 class="section-title">随机抽人</h2>
      <p class="muted small">当前课堂学生名单（{{ baseStudents.length }} 人）</p>
      <div class="name-cloud">
        <span v-for="n in baseStudents" :key="n" class="name-pill">{{ n }}</span>
      </div>
      <div class="pick-row">
        <button type="button" class="main-btn" @click="drawStudent">抽取</button>
        <p v-if="pickedName" class="picked">本次点到：<strong>{{ pickedName }}</strong></p>
      </div>
    </section>

    <section v-if="activeTool === 'qa'" class="panel">
      <h2 class="section-title">课堂问答</h2>
      <div class="qa-compose">
        <textarea v-model.trim="qaQuestion" rows="3" class="qa-input" placeholder="输入课堂问题，例如：请说明田忌赛马中贪心策略为何成立？" />
        <button type="button" class="main-btn" @click="publishQuestion">发布问题</button>
      </div>
      <div v-if="qaPublishedQuestion" class="qa-box">
        <p class="qa-q"><strong>当前问题：</strong>{{ qaPublishedQuestion }}</p>
        <h3>已回收学生答案（{{ qaAnswers.length }}）</h3>
        <ul class="qa-list">
          <li v-for="item in qaAnswers" :key="item.name">
            <p class="qa-meta">{{ item.name }} · {{ item.ts }}</p>
            <p>{{ item.answer }}</p>
          </li>
        </ul>
      </div>
    </section>

    <section v-if="activeTool === 'exam'" class="panel">
      <h2 class="section-title">课堂考试</h2>
      <p class="muted">请先上传教师已出好的卷子，并设置考试时间与时间区间。</p>
      <div class="exam-grid">
        <label class="exam-field">
          <span>上传试卷</span>
          <input type="file" @change="onExamFileChange" />
          <small class="muted">{{ examFileName ? `已选择：${examFileName}` : '未选择文件' }}</small>
        </label>
        <label class="exam-field">
          <span>开始时间</span>
          <input v-model="examStart" type="datetime-local" />
        </label>
        <label class="exam-field">
          <span>结束时间</span>
          <input v-model="examEnd" type="datetime-local" />
        </label>
        <label class="exam-field">
          <span>考试时长（分钟）</span>
          <input v-model.number="examDuration" type="number" min="10" max="240" />
        </label>
      </div>
    </section>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(760px, calc(100% - 40px));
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
  margin: 0 0 8px;
  font-size: 1.45rem;
  color: var(--text-h);
}

.lead {
  margin: 0 0 20px;
  line-height: 1.65;
}

.panel {
  padding: 20px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
}

.tool-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.tool-btn {
  height: 42px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  background: var(--bg);
  color: var(--text-h);
  font-weight: 800;
  cursor: pointer;
}

.tool-btn.active {
  border-color: rgba(245, 166, 35, 0.6);
  background: rgba(245, 166, 35, 0.14);
}

.section-title {
  margin: 0 0 12px;
  color: var(--text-h);
  font-size: 1.08rem;
}

.attendance-grid {
  display: grid;
  grid-template-columns: 230px 1fr;
  gap: 14px;
}

.qr-wrap {
  text-align: center;
}

.qr {
  width: 220px;
  height: 220px;
  border-radius: 10px;
  border: 1px solid var(--border);
}

.sign-lists {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.sign-box {
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px;
}

.sign-box h3 {
  margin: 0 0 8px;
  font-size: 14px;
}

.sign-box ul {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 220px;
  overflow: auto;
}

.sign-box li {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  border-bottom: 1px solid var(--border);
  padding: 6px 0;
}

.tiny-btn {
  height: 26px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg);
  font-size: 12px;
  cursor: pointer;
}

.name-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 8px 0 12px;
}

.name-pill {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  font-size: 12px;
}

.pick-row {
  display: flex;
  align-items: center;
  gap: 14px;
}

.main-btn {
  height: 40px;
  padding: 0 18px;
  border: none;
  border-radius: 999px;
  color: #fff;
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%);
  font-weight: 800;
  cursor: pointer;
}

.picked {
  margin: 0;
  color: var(--text-h);
}

.qa-compose {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.qa-input {
  width: 100%;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  padding: 10px;
  font: inherit;
  background: var(--bg);
  color: var(--text-h);
}

.qa-box {
  margin-top: 14px;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 12px;
}

.qa-q {
  margin: 0 0 10px;
}

.qa-box h3 {
  margin: 0 0 8px;
  font-size: 14px;
}

.qa-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.qa-list li {
  border-bottom: 1px solid var(--border);
  padding: 8px 0;
}

.qa-list p {
  margin: 0;
}

.qa-meta {
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 4px !important;
}

.exam-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.exam-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  color: var(--text-h);
}

.exam-field input {
  height: 38px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--bg);
  color: var(--text-h);
  padding: 0 10px;
  font: inherit;
}

@media (max-width: 900px) {
  .attendance-grid {
    grid-template-columns: 1fr;
  }
  .sign-lists {
    grid-template-columns: 1fr;
  }
  .exam-grid {
    grid-template-columns: 1fr;
  }
}
</style>

<script setup>
import { computed, onMounted, ref } from 'vue'
import TeacherWorkbenchTopBar from '../../components/teacher/TeacherWorkbenchTopBar.vue'
import courses from '../../data/courses.json'
import { useAuth } from '../../composables/useAuth'

const STORAGE_KEY = 'stratalgo_teacher_reviews_v1'

const { username } = useAuth()

const courseId = ref(courses[0]?.id ?? '')
const body = ref('')
const items = ref([])

const selectedCourse = computed(() => courses.find((x) => x.id === courseId.value) ?? null)

const courseTitle = computed(() => {
  const c = selectedCourse.value
  return c?.title ?? courseId.value
})

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      items.value = []
      return
    }
    const arr = JSON.parse(raw)
    items.value = Array.isArray(arr) ? arr : []
  } catch {
    items.value = []
  }
}

function save(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  items.value = list
  try {
    window.dispatchEvent(new CustomEvent('stratalgo-teacher-reviews-changed'))
  } catch {
    /* ignore */
  }
}

function publish() {
  const text = body.value.trim()
  if (!text) return
  const row = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    courseId: courseId.value,
    courseTitle: courseTitle.value,
    body: text,
    ts: new Date().toISOString(),
    author: username.value || '教师',
  }
  save([row, ...items.value])
  body.value = ''
}

function formatTs(iso) {
  try {
    return new Date(iso).toLocaleString('zh-CN')
  } catch {
    return iso
  }
}

onMounted(load)
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <nav class="breadcrumb muted small">
      <router-link to="/teacher">教师工作台</router-link>
      <span aria-hidden="true"> / </span>
      <span>教师点评</span>
    </nav>

    <header class="hero">
      <p class="eyebrow">教学互动</p>
      <h1>教师点评</h1>
      <p class="lead muted">
        「发布点评」将内容保存在本机浏览器，便于答辩演示。正式系统应写入服务端并与学生账号关联。
      </p>
    </header>

    <section class="panel">
      <h2 class="panel-title">微课观看</h2>
      <p class="panel-desc muted small">
        在点评前可先回看当前关联微课的视频内容，便于对照课堂讲解再撰写评语。
      </p>
      <label class="field">
        <span class="lbl">选择微课</span>
        <select v-model="courseId" class="sel">
          <option v-for="c in courses" :key="c.id" :value="c.id">{{ c.title }}</option>
        </select>
      </label>
      <div v-if="selectedCourse?.videoUrl" class="video-wrap">
        <video
          :key="selectedCourse.id"
          class="course-video"
          :src="selectedCourse.videoUrl"
          controls
          preload="metadata"
          playsinline
        />
      </div>
      <p v-else class="muted small">该微课暂无视频资源。</p>
      <div v-if="selectedCourse?.videoChapters?.length" class="chapters">
        <div class="chapters-title muted small">章节速览：</div>
        <div class="chapter-list">
          <span v-for="(ch, i) in selectedCourse.videoChapters" :key="`${selectedCourse.id}-${i}`" class="chapter-pill">
            {{ ch.t }} · {{ ch.label }}
          </span>
        </div>
      </div>
    </section>

    <section class="panel">
      <h2 class="panel-title">发布点评</h2>
      <p class="muted small bind-tip">当前关联微课：{{ selectedCourse?.title || '—' }}</p>
      <label class="field">
        <span class="lbl">点评正文</span>
        <textarea
          v-model="body"
          class="ta"
          rows="5"
          placeholder="撰写对学生作业、仿真记录或反思的评语…"
        />
      </label>
      <button type="button" class="btn-primary" :disabled="!body.trim()" @click="publish">发布点评</button>
    </section>

    <section v-if="items.length" class="panel">
      <h2 class="panel-title">已发布（本机）</h2>
      <ul class="list">
        <li v-for="r in items" :key="r.id" class="list-item">
          <div class="list-meta muted small">
            <span>{{ formatTs(r.ts) }}</span>
            <span>·</span>
            <span>{{ r.author }}</span>
            <span>·</span>
            <span class="clip">{{ r.courseTitle }}</span>
          </div>
          <p class="list-body">{{ r.body }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(900px, calc(100% - 40px));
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
  margin: 0 0 22px;
  line-height: 1.65;
  max-width: 48rem;
}

.panel {
  padding: 20px 20px 18px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
  margin-bottom: 18px;
}

.panel-title {
  margin: 0 0 8px;
  font-size: 1.1rem;
  color: var(--text-h);
}

.panel-desc {
  margin: 0 0 16px;
  line-height: 1.55;
}

.video-wrap {
  margin-top: 4px;
}

.course-video {
  width: 100%;
  max-height: min(56vw, 420px);
  border-radius: 12px;
  border: 1px solid var(--border);
  background: #000;
  object-fit: contain;
}

.chapters {
  margin-top: 10px;
}

.chapters-title {
  margin-bottom: 6px;
}

.chapter-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.chapter-pill {
  font-size: 12px;
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 3px 9px;
  background: rgba(26, 47, 90, 0.05);
  color: var(--text-h);
}

:global(.dark) .chapter-pill {
  background: rgba(255, 255, 255, 0.05);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 14px;
}

.bind-tip {
  margin: 0 0 10px;
}

.lbl {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-h);
}

.sel,
.ta {
  border-radius: 12px;
  border: 1px solid var(--border-strong);
  background: var(--bg);
  color: var(--text-h);
  font: inherit;
  padding: 10px 12px;
}

.sel {
  height: 44px;
}

.ta {
  resize: vertical;
  min-height: 120px;
  line-height: 1.55;
}

.sel:focus,
.ta:focus {
  outline: none;
  border-color: rgba(245, 166, 35, 0.55);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.12);
}

.btn-primary {
  height: 44px;
  padding: 0 22px;
  border-radius: 999px;
  border: none;
  font-weight: 800;
  cursor: pointer;
  color: #fff;
  background: linear-gradient(135deg, var(--brand) 0%, var(--brand-soft) 100%);
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.list-item {
  padding: 14px 0;
  border-bottom: 1px solid var(--border);
}

.list-item:last-child {
  border-bottom: none;
}

.list-meta {
  margin-bottom: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: baseline;
}

.clip {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.list-body {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: var(--text);
  white-space: pre-wrap;
}
</style>

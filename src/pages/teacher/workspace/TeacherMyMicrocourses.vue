<script setup>
import { computed, ref } from 'vue'
import TeacherWorkbenchTopBar from '../../../components/teacher/TeacherWorkbenchTopBar.vue'
import CourseCard from '../../../components/CourseCard.vue'
import courses from '../../../data/courses.json'

const UPLOAD_KEY = 'stratalgo_teacher_uploaded_videos_v1'

const searchQuery = ref('')
const isDragOver = ref(false)
const uploadMsg = ref('')

const filtered = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return courses
  return courses.filter(
    (c) =>
      c.title.toLowerCase().includes(q) ||
      c.summary.toLowerCase().includes(q) ||
      (c.knowledgeTags ?? []).some((t) => t.toLowerCase().includes(q)),
  )
})

const placeholders = computed(() => {
  const n = filtered.value.length
  const want = 2
  return n >= want ? 0 : want - n
})

function loadVideos() {
  try {
    const raw = localStorage.getItem(UPLOAD_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

const uploadedVideos = ref(loadVideos())

function saveVideos(list) {
  localStorage.setItem(UPLOAD_KEY, JSON.stringify(list))
  uploadedVideos.value = list
}

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function addFiles(files) {
  const list = [...uploadedVideos.value]
  let count = 0
  for (const f of files) {
    if (!f.type.startsWith('video/')) continue
    list.unshift({
      id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: f.name,
      size: formatSize(f.size),
      uploadedAt: new Date().toLocaleString('zh-CN'),
      status: '已上传',
    })
    count++
  }
  if (count === 0) {
    uploadMsg.value = '请选择视频文件（MP4 / MOV / AVI 等）'
    return
  }
  saveVideos(list.slice(0, 20))
  uploadMsg.value = `成功添加 ${count} 个视频`
  setTimeout(() => { uploadMsg.value = '' }, 3000)
}

function handleFileSelect(e) {
  addFiles(e.target.files)
  e.target.value = ''
}

function handleDrop(e) {
  isDragOver.value = false
  addFiles(e.dataTransfer.files)
}

function removeVideo(id) {
  saveVideos(uploadedVideos.value.filter((v) => v.id !== id))
}
</script>

<template>
  <div class="page">
    <TeacherWorkbenchTopBar />
    <header class="page-hero">
      <div class="page-hero-inner">
        <h1 class="page-title">我的微课</h1>
        <p class="page-lead">浏览站内微课资源，可进入视频与仿真等模块（与学生端课程页一致）。</p>
      </div>
    </header>

    <section class="panel upload-panel">
      <h2 class="section-title">上传讲解视频</h2>
      <p class="section-desc">上传你的微课讲解视频，添加后将显示在下方列表中。</p>

      <label
        class="upload-zone"
        :class="{ 'drag-over': isDragOver }"
        @dragover.prevent="isDragOver = true"
        @dragleave.prevent="isDragOver = false"
        @drop.prevent="handleDrop"
      >
        <input class="file-input" type="file" accept="video/*" multiple @change="handleFileSelect" />
        <span class="upload-icon">↑</span>
        <p class="upload-hint">点击选择 或 拖拽视频到此处</p>
        <p class="upload-hint-sub">支持 MP4、MOV、AVI、WebM 等格式</p>
      </label>

      <p v-if="uploadMsg" class="upload-msg">{{ uploadMsg }}</p>

      <ul v-if="uploadedVideos.length" class="video-list">
        <li v-for="v in uploadedVideos" :key="v.id" class="video-item">
          <span class="video-icon" aria-hidden="true">▶</span>
          <div class="video-info">
            <span class="video-name">{{ v.name }}</span>
            <span class="video-meta muted">{{ v.size }} · {{ v.uploadedAt }}</span>
          </div>
          <span class="video-status">{{ v.status }}</span>
          <button type="button" class="video-del" @click="removeVideo(v.id)" aria-label="删除">✕</button>
        </li>
      </ul>
      <p v-else class="no-video muted">暂无上传记录，上传后将在此显示。</p>
    </section>

    <section class="panel">
      <label class="sr-only" for="mc-search">搜索微课</label>
      <input
        id="mc-search"
        v-model="searchQuery"
        class="input"
        type="search"
        placeholder="搜索标题或知识点…"
      />

      <div v-if="filtered.length === 0" class="empty">
        <div class="empty-title">未找到匹配微课</div>
        <p class="empty-desc">试试更换关键词。</p>
      </div>

      <div v-else class="grid">
        <CourseCard v-for="c in filtered" :key="c.id" :course="c" />
        <article v-for="i in placeholders" :key="'ph-' + i" class="placeholder-card">
          <div class="placeholder-inner">
            <span class="placeholder-icon">◇</span>
            <div class="placeholder-title">更多微课即将上线</div>
            <p class="placeholder-desc">列表与数据驱动结构与学生端微课列表一致。</p>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<style scoped>
.upload-panel {
  margin-bottom: 20px;
  padding: 22px 24px;
  border-radius: var(--radius-xl);
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-md);
}

.section-title {
  margin: 0 0 6px;
  font-size: 1.05rem;
  font-weight: 900;
  color: var(--text-h);
}

.section-desc {
  margin: 0 0 16px;
  font-size: 14px;
  color: var(--text);
  line-height: 1.55;
}

.upload-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 130px;
  border: 2px dashed var(--border-strong);
  border-radius: var(--radius-lg);
  background: var(--bg);
  cursor: pointer;
  transition: border-color 0.18s, background 0.18s;
  padding: 24px 16px;
  margin-bottom: 14px;
}

.upload-zone:hover,
.upload-zone.drag-over {
  border-color: var(--gold, #f5a623);
  background: rgba(245, 166, 35, 0.05);
}

.file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.upload-icon {
  font-size: 1.8rem;
  color: var(--gold, #f5a623);
  line-height: 1;
}

.upload-hint {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--text-h);
}

.upload-hint-sub {
  margin: 0;
  font-size: 13px;
  color: var(--text-muted, var(--text));
}

.upload-msg {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 700;
  color: var(--gold, #f5a623);
}

.video-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.video-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg);
}

.video-icon {
  font-size: 1.1rem;
  color: var(--gold, #f5a623);
  flex-shrink: 0;
}

.video-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.video-name {
  font-weight: 700;
  color: var(--text-h);
  font-size: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.video-meta {
  font-size: 12px;
}

.video-status {
  font-size: 12px;
  font-weight: 700;
  color: #2e7d32;
  background: rgba(46, 125, 50, 0.1);
  border: 1px solid rgba(46, 125, 50, 0.25);
  border-radius: 999px;
  padding: 2px 10px;
  white-space: nowrap;
  flex-shrink: 0;
}

.video-del {
  border: none;
  background: none;
  color: var(--text-muted, #999);
  cursor: pointer;
  font-size: 14px;
  padding: 4px 6px;
  border-radius: 6px;
  flex-shrink: 0;
  transition: color 0.15s;
}

.video-del:hover {
  color: #b91c1c;
}

.no-video {
  font-size: 13px;
  margin: 0;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.page {
  width: min(1180px, calc(100% - 40px));
  margin: 0 auto;
  padding: 20px 0 64px;
}

.page-hero {
  margin-bottom: 18px;
}

.page-hero-inner {
  padding: 22px 24px;
  border-radius: var(--radius-xl);
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-md);
}

.page-title {
  margin: 0 0 8px;
  font-size: clamp(1.4rem, 2.5vw, 1.85rem);
  font-weight: 900;
  color: var(--text-h);
}

.page-lead {
  margin: 0;
  max-width: 44rem;
  color: var(--text);
  line-height: 1.65;
}

.input {
  width: 100%;
  max-width: 420px;
  height: 46px;
  border-radius: 999px;
  border: 1px solid var(--border);
  padding: 0 18px;
  margin-bottom: 20px;
  background: var(--bg-elevated);
  color: var(--text-h);
  font-family: inherit;
  font-size: 15px;
  box-shadow: var(--shadow-sm);
}

.input:focus {
  outline: none;
  border-color: rgba(245, 166, 35, 0.5);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.15);
}

.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 900px) {
  .grid {
    grid-template-columns: 1fr;
  }
}

.empty {
  text-align: center;
  padding: 40px 20px;
  border-radius: var(--radius-lg);
  border: 1px dashed var(--border-strong);
  background: var(--brand-bg-subtle);
}

.empty-title {
  font-weight: 900;
  color: var(--text-h);
  margin-bottom: 8px;
}

.empty-desc {
  margin: 0;
  color: var(--text);
}

.placeholder-card {
  border-radius: var(--radius-lg);
  border: 1px dashed var(--border-strong);
  background: var(--brand-bg-subtle);
  min-height: 160px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.placeholder-inner {
  text-align: center;
  max-width: 22rem;
}

.placeholder-icon {
  display: block;
  font-size: 1.5rem;
  color: var(--gold);
  margin-bottom: 10px;
  opacity: 0.85;
}

.placeholder-title {
  font-weight: 900;
  color: var(--text-h);
  margin-bottom: 8px;
}

.placeholder-desc {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: var(--text);
}
</style>

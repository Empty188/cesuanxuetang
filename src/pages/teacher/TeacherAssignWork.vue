<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TeacherWorkbenchTopBar from '../../components/teacher/TeacherWorkbenchTopBar.vue'
import { useAuth } from '../../composables/useAuth'
import { resolveRoomCode } from '../../data/collaborationStore'
import { publishAssignment } from '../../data/teacherWorkspaceStore'

const route = useRoute()
const router = useRouter()
const { username } = useAuth()

const scopeLabel = computed(() => {
  const s = route.query.scope
  if (s === 'class') return '班级'
  if (s === 'classroom') return '课堂'
  return '班级/课堂'
})

const roomCode = computed(() => resolveRoomCode(route.query.room))

const TEMPLATE_KEY = 'stratalgo_teacher_assignment_templates_v1'
const editorBody = ref('')
const assignmentTitle = ref('《田忌赛马的算法密码》· 随堂作业')
const deadline = ref('2026-06-30 23:59:59')
const submitted = ref(false)
const submitMsg = ref('')
const selectedTemplateId = ref('classic')
const attachedFiles = ref([])

const defaultTemplates = [
  {
    id: 'classic',
    name: '经典巩固题',
    content: `一、简答题（20 分）
请用自己的话说明「田忌赛马」问题中，在齐王出场顺序固定时，田忌一方采用贪心策略的基本步骤。

二、应用题（30 分）
给定两组已排序的马匹战力数组，写出双指针决策过程，并说明时间复杂度。

三、实验（50 分）
在站内「虚拟仿真实验」中完成至少 3 组不同参数对战，将最优出场顺序与总收益截图粘贴到作答区（本题为演示文案）。`,
  },
  {
    id: 'tiered',
    name: '分层作业模板',
    content: `【基础层】
1. 写出排序 + 双指针贪心的核心伪代码。
2. 给出时间复杂度并说明理由。

【提高层】
1. 设计 2 组边界数据（含平局、全败或全胜）并分析结果。
2. 结合仿真实验截图解释“局部最优为何可导向全局最优”。`,
  },
  {
    id: 'reflection',
    name: '反思讲评模板',
    content: `请同学完成一次完整仿真后回答：
1）你最初的排阵策略是什么？结果如何？
2）你在哪一轮发现自己的策略与最优存在偏差？
3）结合讲评说明，写出下一次你会如何改进。`,
  },
]

const customTemplates = ref(loadCustomTemplates())
const templates = computed(() => [...defaultTemplates, ...customTemplates.value])

function loadCustomTemplates() {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(TEMPLATE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveCustomTemplates(list) {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(TEMPLATE_KEY, JSON.stringify(list))
  customTemplates.value = list
}

function applyTemplate() {
  const picked = templates.value.find((x) => x.id === selectedTemplateId.value)
  if (!picked) return
  editorBody.value = picked.content
  submitMsg.value = `已套用模板：${picked.name}`
}

function saveAsTemplate() {
  const text = editorBody.value.trim()
  if (!text) {
    submitMsg.value = '模板内容不能为空'
    return
  }
  const item = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: `我的模板 ${customTemplates.value.length + 1}`,
    content: text,
  }
  const next = [item, ...customTemplates.value].slice(0, 8)
  saveCustomTemplates(next)
  selectedTemplateId.value = item.id
  submitMsg.value = `已保存为模板：${item.name}`
}

function publish() {
  const body = editorBody.value.trim()
  if (!body) {
    submitMsg.value = '请先填写作业内容'
    return
  }
  const picked = templates.value.find((x) => x.id === selectedTemplateId.value)
  publishAssignment({
    title: assignmentTitle.value.trim() || '未命名作业',
    scopeLabel: scopeLabel.value,
    roomCode: roomCode.value,
    content: body,
    templateName: picked?.name ?? '自定义',
    deadline: deadline.value.trim(),
    author: username.value || '教师',
  })
  submitted.value = true
  submitMsg.value = `已发布至课堂 ${roomCode.value}，学生端可提交，管理端协同看板将更新`
}

function handleAttach(e) {
  const files = Array.from(e.target.files)
  for (const f of files) {
    attachedFiles.value.push({
      name: f.name,
      size: f.size < 1024 * 1024 ? `${(f.size / 1024).toFixed(1)} KB` : `${(f.size / (1024 * 1024)).toFixed(1)} MB`,
    })
  }
  e.target.value = ''
}

function removeAttach(idx) {
  attachedFiles.value.splice(idx, 1)
}

function back() {
  router.push('/teacher/homework')
}

applyTemplate()
</script>

<template>
  <div class="assign-page">
    <TeacherWorkbenchTopBar />
    <nav class="breadcrumb muted small">
      <router-link to="/teacher">工作台</router-link>
      <span aria-hidden="true"> / </span>
      <router-link to="/teacher/homework">作业</router-link>
      <span aria-hidden="true"> / </span>
      <span>布置作业</span>
    </nav>
    <div class="assign-card">
      <div class="assign-top">
        <span class="status-pill">开启中</span>
        <span class="deadline">提交截止于：{{ deadline }}</span>
      </div>

      <h1 class="assign-title">{{ assignmentTitle }}</h1>
      <p class="assign-sub">作业 5 · {{ scopeLabel }} {{ roomCode }}</p>

      <div class="notice template-notice">
        <div class="notice-label">模板库</div>
        <div class="template-row">
          <select v-model="selectedTemplateId" class="template-sel">
            <option v-for="tpl in templates" :key="tpl.id" :value="tpl.id">{{ tpl.name }}</option>
          </select>
          <button type="button" class="btn-mini" @click="applyTemplate">套用模板</button>
          <button type="button" class="btn-mini ghost" @click="saveAsTemplate">另存为模板</button>
        </div>
      </div>

      <div class="notice">
        <div class="notice-label">说明</div>
        <p>
          本作业当前处于<strong>发布阶段</strong>（教师端演示）。学生可多次提交，系统以最后一次为准。下方为教师编辑「作业要求」的作答区样式参考，发布后学生端将看到类似布局。
        </p>
      </div>

      <div class="meta-grid">
        <label class="field-lite">
          <span class="muted small">作业标题</span>
          <input v-model.trim="assignmentTitle" class="meta-input" type="text" />
        </label>
        <label class="field-lite">
          <span class="muted small">截止时间</span>
          <input v-model.trim="deadline" class="meta-input" type="text" />
        </label>
      </div>

      <div v-if="submitted" class="ok-banner" role="status">{{ submitMsg }}</div>

      <div class="editor-wrap">
        <div class="toolbar" aria-hidden="true">
          <span class="tb-btn">B</span>
          <span class="tb-btn">I</span>
          <span class="tb-btn">U</span>
          <span class="tb-sep" />
          <span class="tb-btn">↶</span>
          <span class="tb-btn">↷</span>
          <span class="tb-sep" />
          <span class="tb-btn">≡</span>
          <span class="tb-btn">•</span>
        </div>
        <textarea
          v-model="editorBody"
          class="editor"
          rows="10"
          placeholder="在此输入内容（教师可编写面向学生的作业说明与补充要求）"
        />
      </div>

      <div class="row-tools">
        <label class="attach-label">
          <input class="attach-input" type="file" multiple @change="handleAttach" />
          <span class="linkish">上传文件</span>
        </label>
        <div class="rec-hint">
          <button type="button" class="linkish">开始录音</button>
          <p class="muted tiny">超过 1 分钟请录制多个录音文件</p>
        </div>
      </div>
      <ul v-if="attachedFiles.length" class="attach-list">
        <li v-for="(f, i) in attachedFiles" :key="i" class="attach-item">
          <span class="attach-name">📎 {{ f.name }}</span>
          <span class="attach-size muted">{{ f.size }}</span>
          <button type="button" class="attach-del" @click="removeAttach(i)">✕</button>
        </li>
      </ul>

      <button type="button" class="btn-submit" @click="publish">发布作业</button>
      <p v-if="submitMsg && !submitted" class="muted small inline-msg">{{ submitMsg }}</p>

      <p class="muted small foot-hint">若手机上不方便上传附件，也可提醒学生在 PC 端提交本次作业。</p>
      <button type="button" class="btn-secondary-full" @click="back">返回作业中心</button>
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

.breadcrumb a:hover {
  text-decoration: underline;
}

:global(.dark) .assign-page {
  background: #1a1d24;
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

:global(.dark) .assign-card {
  background: #252830;
  color: #e8e8ea;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.35);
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

:global(.dark) .deadline {
  color: #b0bec5;
}

.assign-title {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.35;
  color: #263238;
}

:global(.dark) .assign-title {
  color: #eceff1;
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

.template-notice {
  margin-bottom: 14px;
}

.template-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}

.template-sel {
  flex: 1 1 240px;
  min-width: 200px;
  height: 38px;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  padding: 0 10px;
  background: #fff;
  color: #263238;
}

:global(.dark) .template-sel {
  background: #2a2f38;
  color: #eceff1;
  border-color: #4f5b62;
}

.btn-mini {
  height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: 6px;
  background: #2f80ed;
  color: #fff;
  font-weight: 700;
  cursor: pointer;
}

.btn-mini.ghost {
  background: #eef2f7;
  color: #34495e;
  border: 1px solid #c9d2dd;
}

:global(.dark) .btn-mini.ghost {
  background: #2e3642;
  color: #dbe4ef;
  border-color: #53616f;
}

.meta-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 12px;
}

@media (max-width: 640px) {
  .meta-grid {
    grid-template-columns: 1fr;
  }
}

.field-lite {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.meta-input {
  height: 38px;
  border: 1px solid #cfd8dc;
  border-radius: 6px;
  padding: 0 10px;
  font: inherit;
  color: inherit;
  background: #fff;
}

:global(.dark) .meta-input {
  background: #252830;
  border-color: #455a64;
  color: #eceff1;
}

.inline-msg {
  margin: 0 0 12px;
  text-align: center;
}

:global(.dark) .notice {
  border-color: rgba(245, 166, 35, 0.35);
  background: rgba(245, 166, 35, 0.1);
  color: #e0e0e0;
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

:global(.dark) .editor-wrap {
  border-color: #455a64;
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 10px;
  background: #fafafa;
  border-bottom: 1px solid #eceff1;
}

:global(.dark) .toolbar {
  background: #2d323c;
  border-bottom-color: #455a64;
}

.tb-btn {
  min-width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: #546e7a;
  border: 1px solid #e0e0e0;
  border-radius: 3px;
  background: #fff;
  cursor: default;
}

:global(.dark) .tb-btn {
  background: #37474f;
  border-color: #546e7a;
  color: #cfd8dc;
}

.tb-sep {
  width: 1px;
  height: 20px;
  background: #e0e0e0;
  margin: 0 4px;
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

:global(.dark) .editor {
  background: #252830;
  color: #eceff1;
}

.row-tools {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.attach-label {
  cursor: pointer;
}

.attach-input {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}

.attach-list {
  list-style: none;
  margin: 0 0 14px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.attach-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border: 1px solid #cfd8dc;
  border-radius: 4px;
  background: #f9fafb;
  font-size: 13px;
}

:global(.dark) .attach-item {
  background: #2a2f38;
  border-color: #455a64;
}

.attach-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #263238;
}

:global(.dark) .attach-name {
  color: #eceff1;
}

.attach-size {
  font-size: 12px;
  white-space: nowrap;
}

.attach-del {
  border: none;
  background: none;
  color: #90a4ae;
  cursor: pointer;
  font-size: 12px;
  padding: 2px 4px;
  border-radius: 4px;
  flex-shrink: 0;
}

.attach-del:hover {
  color: #b91c1c;
}

.linkish {
  border: none;
  background: none;
  color: #00897b;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  text-decoration: underline;
  padding: 0;
}

.rec-hint {
  text-align: right;
}

.tiny {
  margin: 4px 0 0;
  font-size: 11px;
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

.btn-submit:hover {
  filter: brightness(1.05);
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

:global(.dark) .btn-secondary-full {
  background: transparent;
  color: #64b5f6;
  border-color: #64b5f6;
}
</style>

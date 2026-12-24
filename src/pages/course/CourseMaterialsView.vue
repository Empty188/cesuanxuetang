<script setup>
import { computed, nextTick, onMounted } from 'vue'
import Prism from 'prismjs'
import 'prismjs/components/prism-c'
import { recordPageView } from '../../analytics/siteAnalytics'
import { useCourse } from '../../composables/useCourse'

const { course, courseId } = useCourse()

const materials = computed(() => course.value?.materials ?? {})
const primaryAlgorithm = computed(() => course.value?.knowledgeTags?.[0] ?? '算法')
const hasDownloads = computed(() => Boolean(materials.value.teachingDocDownload || materials.value.slidesDownload))
const checklist = computed(() => {
  if (courseId.value === 'dynamic-programming-intro') {
    return [
      '先用曹冲称象故事理解“等价替换”：大象重量可以转化为石块总重量。',
      '手动填写一行 dp[w] 可达性表，观察加入新石块后哪些重量变为可达。',
      '回到练习测试，解释为什么 0/1 石块问题更新 w 时通常要从大到小遍历。',
    ]
  }
  return [
    '先理解“局部选择”为什么能导向整体最优。',
    '手动推演 3 组数据，核对每一轮胜负与累计收益。',
    '把代码提交到练习测试，验证边界输入和典型输入。',
  ]
})

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.focus()
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  }
}

onMounted(() => {
  recordPageView({ courseId: courseId.value, page: 'materials' })
  nextTick(() => {
    try {
      Prism.highlightAll()
    } catch {
      /* ignore */
    }
  })
})
</script>

<template>
  <section class="tab-section">
    <div class="tab-section-inner">
      <h2 class="tab-title">课件资料</h2>
      <div class="tab-placeholder">
        <div class="materials-hero">
          <div class="hero-kicker">课程资源中心</div>
          <h3 class="hero-title">{{ course.title }}</h3>
          <p class="hero-desc">{{ course.summary }}</p>
        </div>

        <div class="materials-layout">
          <div class="materials-left">
            <div class="block">
              <div class="block-title">资源下载</div>
              <div v-if="hasDownloads" class="download-grid">
                <a
                  v-if="materials.teachingDocDownload"
                  class="download-card"
                  :href="materials.teachingDocDownload"
                  download
                  target="_blank"
                  rel="noreferrer"
                >
                  <span>教学文档</span>
                  <strong>下载资料</strong>
                </a>
                <a
                  v-if="materials.slidesDownload"
                  class="download-card"
                  :href="materials.slidesDownload"
                  target="_blank"
                  rel="noreferrer"
                >
                  <span>教学课件</span>
                  <strong>下载资料</strong>
                </a>
              </div>
              <p v-else class="empty-note">当前课程暂未绑定可下载文件，可先使用下方伪代码、示例代码和参考资料学习。</p>
            </div>

            <div v-if="materials.teachingDocPreview" class="block doc-preview-block">
              <div class="block-title">教学文档预览</div>
              <iframe class="doc-frame" title="教学文档预览" :src="materials.teachingDocPreview" />
            </div>

            <div class="block">
              <div class="block-title">伪代码说明</div>
              <ol class="pc">
                <li v-for="(p, idx) in materials.pseudocode" :key="idx">{{ p }}</li>
              </ol>
            </div>

            <div class="block">
              <div class="block-title">学习清单</div>
              <ul class="checklist">
                <li v-for="item in checklist" :key="item">{{ item }}</li>
              </ul>
            </div>

            <div class="block">
              <div class="block-title">参考资料链接</div>
              <ul class="refs">
                <li v-for="refItem in materials.referenceLinks" :key="refItem.url">
                  <a class="ref-a" :href="refItem.url" target="_blank" rel="noreferrer">{{ refItem.label }}</a>
                </li>
              </ul>
            </div>
          </div>

          <div class="materials-right">
            <div class="block code-block">
              <div class="block-title">C 语言示例代码</div>
              <div class="code-meta">
                <span class="meta-chip">语言：C</span>
                <span class="meta-chip">算法：{{ primaryAlgorithm }}</span>
              </div>

              <div class="code-wrap">
                <pre class="code-pre"><code class="language-c">{{ materials.codeExample }}</code></pre>
                <button type="button" class="copy-btn" @click="copyText(materials.codeExample)">复制</button>
              </div>

              <div class="code-note">
                建议先对照伪代码理解变量含义，再进入“练习测试”模块运行内置测试。
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tab-section {
  padding-top: 8px;
  margin-top: 4px;
}

.tab-section-inner {
  padding-bottom: 8px;
}

.tab-title {
  margin: 0 0 10px;
  color: var(--text-h);
  font-size: 20px;
}

.tab-placeholder {
  background: var(--brand-bg-subtle);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 20px;
  color: var(--text);
  line-height: 1.8;
  box-shadow: var(--shadow-sm);
}

.materials-hero {
  margin-bottom: 14px;
  padding: 16px 18px;
  border-radius: 16px;
  border: 1px solid rgba(245, 166, 35, 0.32);
  background: linear-gradient(135deg, rgba(245, 166, 35, 0.12), rgba(26, 47, 90, 0.06));
}

.hero-kicker {
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: var(--brand-soft);
}

.hero-title {
  margin: 4px 0 6px;
  color: var(--text-h);
  font-size: 18px;
  line-height: 1.45;
}

.hero-desc {
  margin: 0;
  color: var(--text);
  font-size: 14px;
  line-height: 1.7;
}

.materials-layout {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(360px, 1.05fr);
  gap: 14px;
  align-items: start;
}

.materials-left,
.materials-right {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.block {
  border-radius: 16px;
  border: 1px solid rgba(229, 228, 231, 0.95);
  background: rgba(255, 255, 255, 0.42);
  padding: 14px;
  min-width: 0;
}

:global(.dark) .block {
  background: rgba(22, 23, 29, 0.6);
  border-color: rgba(46, 48, 58, 0.95);
}

.block-title {
  font-weight: 900;
  color: var(--text-h);
  margin-bottom: 10px;
}

.download-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.download-card {
  text-decoration: none;
  border-radius: 14px;
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  padding: 12px;
  color: var(--text-h);
}

.download-card span {
  display: block;
  font-size: 13px;
  color: var(--text);
}

.download-card strong {
  display: block;
  margin-top: 4px;
}

.empty-note,
.code-note {
  margin: 0;
  color: var(--text);
  font-size: 13px;
  line-height: 1.7;
}

.doc-frame {
  width: 100%;
  min-height: 520px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg-elevated);
}

.pc,
.checklist,
.refs {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: var(--text);
}

.ref-a {
  color: var(--text-h);
  text-decoration: none;
  font-weight: 800;
  overflow-wrap: anywhere;
}

.code-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.meta-chip {
  font-size: 12px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  color: var(--text-h);
}

.code-wrap {
  position: relative;
  min-width: 0;
}

.code-pre {
  margin: 0;
  padding: 14px;
  border-radius: 14px;
  border: 1px solid rgba(26, 47, 90, 0.12);
  background: rgba(26, 47, 90, 0.04);
  overflow: auto;
  max-height: 560px;
  box-sizing: border-box;
}

.code-pre code {
  white-space: pre;
  font-family: var(--mono);
  font-size: 13px;
  line-height: 1.55;
}

.copy-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  height: 34px;
  border-radius: 12px;
  border: 1px solid rgba(229, 228, 231, 1);
  background: rgba(255, 255, 255, 0.9);
  cursor: pointer;
  font-weight: 900;
  padding: 0 12px;
}

:global(.dark) .copy-btn {
  background: rgba(22, 23, 29, 0.9);
  border-color: rgba(46, 48, 58, 0.95);
}

.code-note {
  margin-top: 10px;
}

@media (max-width: 980px) {
  .materials-layout,
  .download-grid {
    grid-template-columns: 1fr;
  }
}
</style>

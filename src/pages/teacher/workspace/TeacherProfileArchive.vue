<script setup>
import TeacherWorkbenchTopBar from '../../../components/teacher/TeacherWorkbenchTopBar.vue'
import { useAuth } from '../../../composables/useAuth'

const { username } = useAuth()
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <header class="hero">
      <h1>教师档案</h1>
      <p class="lead muted">维护个人教学档案信息（演示页，未接服务端保存）。</p>
    </header>
    <section class="panel">
      <div class="grid-form">
        <label class="field">
          <span class="lbl">姓名</span>
          <input class="inp" type="text" :value="username || '—'" readonly />
        </label>
        <label class="field">
          <span class="lbl">主讲学科</span>
          <input class="inp" type="text" value="田忌赛马的算法密码：从古代兵法到贪心策略" readonly />
        </label>
        <label class="field">
          <span class="lbl">职称</span>
          <input class="inp" type="text" value="讲师" readonly />
        </label>
        <label class="field">
          <span class="lbl">教龄</span>
          <input class="inp" type="text" value="七年" readonly />
        </label>
        <label class="field full">
          <span class="lbl">个人简介</span>
          <textarea
            class="inp ta"
            rows="5"
            readonly
          >主要研究方向为算法可视化教学、贪心策略与程序设计思维训练。近七年持续承担《算法基础》《程序设计导论》等课程教学，围绕“田忌赛马”案例建设微课与课堂实验，注重将古代策略思想转化为可操作的算法建模过程，帮助学生形成“问题抽象—策略选择—代码实现”的完整能力链。</textarea>
        </label>
      </div>
      <p class="hint muted small">正式环境可将以上内容绑定账号并同步至人事或教务系统。</p>
    </section>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(720px, calc(100% - 40px));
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

.panel {
  padding: 20px 22px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
}

.grid-form {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field.full {
  grid-column: 1 / -1;
}

.lbl {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-h);
}

.inp {
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 10px 12px;
  font: inherit;
  background: var(--bg);
  color: var(--text-h);
}

.inp:focus {
  outline: none;
  border-color: rgba(245, 166, 35, 0.55);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.12);
}

.ta {
  resize: vertical;
  min-height: 100px;
}

.hint {
  margin: 16px 0 0;
}

@media (max-width: 640px) {
  .grid-form {
    grid-template-columns: 1fr;
  }
}
</style>

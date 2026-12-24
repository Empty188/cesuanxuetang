<script setup>
import TeacherWorkbenchTopBar from '../../../components/teacher/TeacherWorkbenchTopBar.vue'

const demoRows = [
  { course: '田忌赛马与贪心策略', avg: 4.6, n: 128, term: '2026 春' },
  { course: '双指针与滑动窗口', avg: 4.3, n: 86, term: '2026 春' },
]
</script>

<template>
  <div class="sub-page">
    <TeacherWorkbenchTopBar />
    <header class="hero">
      <h1>学生评价</h1>
      <p class="lead muted">汇总学生对课程与教学的匿名评价（演示数据）。</p>
    </header>
    <section class="panel">
      <table class="tbl">
        <thead>
          <tr>
            <th>微课 / 模块</th>
            <th>学期</th>
            <th>参评人数</th>
            <th>均分（5 分制）</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in demoRows" :key="i">
            <td>{{ r.course }}</td>
            <td>{{ r.term }}</td>
            <td>{{ r.n }}</td>
            <td><strong>{{ r.avg }}</strong></td>
          </tr>
        </tbody>
      </table>
      <p class="hint muted small">接入后端后，可在此下钻到问卷明细与词云分析。</p>
    </section>
  </div>
</template>

<style scoped>
.sub-page {
  width: min(800px, calc(100% - 40px));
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
  padding: 18px 20px;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
  overflow: auto;
}

.tbl {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.tbl th,
.tbl td {
  text-align: left;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
}

.tbl th {
  font-weight: 800;
  color: var(--text-h);
  background: var(--brand-bg-subtle);
}

.hint {
  margin: 14px 0 0;
}
</style>

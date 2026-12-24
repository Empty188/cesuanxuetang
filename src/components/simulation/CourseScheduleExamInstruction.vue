<script setup>
defineProps({
  instruction: { type: Object, required: true },
  compact: { type: Boolean, default: false },
})
</script>

<template>
  <div class="cs-exam-instr" :class="{ 'cs-exam-instr--compact': compact }">
    <p class="cs-exam-goal">{{ instruction.background }}</p>

    <h4 class="cs-exam-sub">各班课单</h4>
    <table class="cs-exam-table">
      <thead>
        <tr>
          <th>班级</th>
          <th>待排课时</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in instruction.classRows" :key="row.name">
          <td>{{ row.name }}</td>
          <td>{{ row.items }}</td>
        </tr>
        <tr class="cs-exam-table-total">
          <td>合计</td>
          <td>{{ instruction.grandTotal }} 节</td>
        </tr>
      </tbody>
    </table>

    <h4 class="cs-exam-sub">师资</h4>
    <ul class="cs-exam-teacher-list">
      <li v-for="t in instruction.teachers" :key="t.name">{{ t.label }}</li>
    </ul>

    <h4 class="cs-exam-sub">任务</h4>
    <p class="cs-exam-goal">{{ instruction.mission }}</p>

    <h4 class="cs-exam-sub">规则</h4>
    <ul class="cs-fixed-list">
      <li v-for="(line, i) in instruction.rules" :key="i">{{ line }}</li>
    </ul>

    <h4 class="cs-exam-sub">完成标准</h4>
    <p class="cs-exam-goal">{{ instruction.passCriteria }}</p>
  </div>
</template>

<style scoped>
.cs-exam-instr--compact .cs-exam-table {
  font-size: 11px;
}

.cs-exam-goal {
  margin: 0 0 8px;
  font-size: 12px;
  line-height: 1.65;
  color: #37474f;
}

.cs-exam-sub {
  margin: 10px 0 6px;
  font-size: 12px;
  font-weight: 800;
  color: #263238;
}

.cs-exam-sub:first-of-type {
  margin-top: 0;
}

.cs-exam-table {
  width: 100%;
  border-collapse: collapse;
  margin: 0 0 8px;
  font-size: 11px;
}

.cs-exam-table th,
.cs-exam-table td {
  border: 1px solid #eceff1;
  padding: 5px 6px;
  text-align: left;
}

.cs-exam-table thead th {
  background: #e3f2fd;
  font-weight: 800;
}

.cs-exam-table-total td {
  font-weight: 800;
  background: #fafafa;
}

.cs-exam-teacher-list {
  margin: 0 0 8px;
  padding-left: 18px;
  font-size: 11px;
  line-height: 1.6;
  color: #455a64;
}

.cs-fixed-list {
  margin: 0 0 8px;
  padding-left: 18px;
  font-size: 11px;
  line-height: 1.6;
  color: #455a64;
}
</style>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import RaceSimulator from '../../components/simulation/RaceSimulator.vue'
import ChildrenDaySimulator from '../../components/simulation/ChildrenDaySimulator.vue'
import ShopChangeSimulator from '../../components/simulation/ShopChangeSimulator.vue'
import CourseScheduleSimulator from '../../components/simulation/CourseScheduleSimulator.vue'
import { findSimulation } from '../../data/simulationCatalog'

const route = useRoute()
const router = useRouter()

const simSlug = computed(() => String(route.params.simSlug ?? ''))
const item = computed(() => findSimulation(simSlug.value))
const courseId = computed(() => String(route.params.id ?? ''))

function goBack() {
  router.push(`/course/${courseId.value}/simulation`)
}
</script>

<template>
  <div class="sim-detail">
    <button type="button" class="back-btn" @click="goBack">← 返回实验列表</button>

    <template v-if="item?.available && item.id === 'tianji-greedy'">
      <h3 class="sim-detail-title">{{ item.title }}</h3>
      <RaceSimulator :course-id-override="item.courseId" />
    </template>

    <template v-else-if="item?.available && item.id === 'children-day'">
      <ChildrenDaySimulator />
    </template>

    <template v-else-if="item?.available && item.id === 'snack-shop'">
      <ShopChangeSimulator />
    </template>

    <template v-else-if="item?.available && item.id === 'course-schedule'">
      <CourseScheduleSimulator />
    </template>

    <template v-else-if="item">
      <div class="coming-soon">
        <span class="coming-soon-icon" aria-hidden="true">{{ item.icon }}</span>
        <h3 class="coming-soon-title">{{ item.title }}</h3>
        <p class="coming-soon-sub">{{ item.subtitle }}</p>
        <p class="coming-soon-note">该仿真实验正在开发中，敬请期待。</p>
        <button type="button" class="back-btn secondary" @click="goBack">返回实验列表</button>
      </div>
    </template>

    <div v-else class="coming-soon">
      <p class="coming-soon-note">未找到该仿真实验。</p>
      <button type="button" class="back-btn secondary" @click="goBack">返回实验列表</button>
    </div>
  </div>
</template>

<style scoped>
.sim-detail {
  padding-top: 4px;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  overflow-x: hidden;
  box-sizing: border-box;
}

.back-btn {
  margin-bottom: 14px;
  padding: 8px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s;
}

.back-btn:hover {
  background: var(--brand-bg-subtle);
}

.back-btn.secondary {
  margin-top: 16px;
  margin-bottom: 0;
}

.sim-detail-title {
  margin: 0 0 14px;
  font-size: 18px;
  font-weight: 800;
  color: var(--text-h);
}

.coming-soon {
  text-align: center;
  padding: 36px 20px 28px;
}

.coming-soon-icon {
  font-size: 48px;
  display: block;
  margin-bottom: 12px;
}

.coming-soon-title {
  margin: 0 0 10px;
  font-size: 18px;
  font-weight: 800;
  color: var(--text-h);
}

.coming-soon-sub {
  margin: 0 0 8px;
  color: var(--text-muted, var(--text));
  line-height: 1.7;
}

.coming-soon-note {
  margin: 0;
  font-size: 14px;
  color: var(--text-muted, #888);
}
</style>

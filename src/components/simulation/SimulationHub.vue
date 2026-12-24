<script setup>
import { useRoute, useRouter } from 'vue-router'
import { simulationCatalog } from '../../data/simulationCatalog'

const route = useRoute()
const router = useRouter()
const courseId = () => String(route.params.id ?? '')

function openSimulation(item) {
  if (!item.available) return
  router.push(`/course/${courseId()}/simulation/${item.id}`)
}
</script>

<template>
  <div class="sim-hub">
    <p class="sim-hub-lead">
      请选择一项仿真实验进入交互环境。各实验均围绕贪心策略设计，可在参数可调的场景中观察决策过程。
    </p>

    <ul class="sim-hub-list" role="list">
      <li v-for="item in simulationCatalog" :key="item.id">
        <button
          type="button"
          class="sim-card"
          :class="{ 'sim-card--disabled': !item.available }"
          :disabled="!item.available"
          @click="openSimulation(item)"
        >
          <span class="sim-card-icon" aria-hidden="true">{{ item.icon }}</span>
          <div class="sim-card-body">
            <div class="sim-card-head">
              <h3 class="sim-card-title">{{ item.title }}</h3>
              <span class="sim-card-tag">{{ item.tag }}</span>
            </div>
            <p class="sim-card-sub">{{ item.subtitle }}</p>
            <span v-if="item.available" class="sim-card-action">进入实验 →</span>
            <span v-else class="sim-card-soon">即将开放</span>
          </div>
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.sim-hub-lead {
  margin: 0 0 18px;
  color: var(--text-muted, var(--text));
  font-size: 14px;
  line-height: 1.75;
}

.sim-hub-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sim-card {
  width: 100%;
  display: flex;
  align-items: stretch;
  gap: 18px;
  text-align: left;
  padding: 20px 22px;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--bg-elevated);
  box-shadow: var(--shadow-sm);
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s,
    border-color 0.2s;
}

.sim-card:not(.sim-card--disabled):hover {
  transform: translateY(-2px);
  border-color: rgba(245, 166, 35, 0.45);
  box-shadow: var(--shadow-md);
}

.sim-card--disabled {
  opacity: 0.72;
  cursor: not-allowed;
}

.sim-card-icon {
  flex-shrink: 0;
  width: 56px;
  height: 56px;
  display: grid;
  place-items: center;
  font-size: 28px;
  border-radius: var(--radius-md);
  background: linear-gradient(145deg, var(--brand-deep), var(--brand-soft));
}

.sim-card-body {
  flex: 1;
  min-width: 0;
}

.sim-card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}

.sim-card-title {
  margin: 0;
  font-size: 17px;
  font-weight: 800;
  color: var(--text-h);
  letter-spacing: 0.02em;
}

.sim-card-tag {
  font-size: 11px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--brand-bg-subtle);
  color: var(--brand);
  border: 1px solid rgba(245, 166, 35, 0.28);
}

.sim-card-sub {
  margin: 0 0 10px;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-muted, var(--text));
}

.sim-card-action {
  font-size: 13px;
  font-weight: 700;
  color: var(--brand);
}

.sim-card-soon {
  font-size: 12px;
  font-weight: 700;
  color: var(--text-muted, #888);
}

@media (max-width: 640px) {
  .sim-card {
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }
}
</style>

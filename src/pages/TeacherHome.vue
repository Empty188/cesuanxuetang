<script setup>
import { useAuth } from '../composables/useAuth'

const { username } = useAuth()

const apps = [
  {
    to: '/teacher/workspace/profile',
    label: '教师档案',
    bg: '#2563eb',
    icon: 'profile',
  },
  {
    to: '/teacher/workspace/student-evaluation',
    label: '学生评价',
    bg: '#6366f1',
    icon: 'eval',
  },
  {
    to: '/teacher/reviews',
    label: '教师点评',
    bg: '#0d9488',
    icon: 'review',
  },
  {
    to: '/teacher/workspace/my-microcourses',
    label: '我的微课',
    bg: '#0ea5e9',
    icon: 'course',
  },
  {
    to: '/teacher/classroom',
    label: '我的课堂',
    bg: '#ea580c',
    icon: 'classroom',
  },
  {
    to: '/teacher/homework',
    label: '作业布置',
    bg: '#15803d',
    icon: 'homework',
  },
  {
    to: '/teacher/workspace/certificates',
    label: '我的证书',
    bg: '#7c3aed',
    icon: 'cert',
  },
  {
    to: '/teacher/workspace/notifications',
    label: '校内通知',
    bg: '#ef4444',
    icon: 'bell',
  },
  {
    to: '/teacher/workspace/student-leave',
    label: '学生请假',
    bg: '#4f46e5',
    icon: 'leave',
  },
  {
    to: '/teacher/workspace/personal',
    label: '个人中心',
    bg: '#16a34a',
    icon: 'user',
  },
]
</script>

<template>
  <div class="workbench-page">
    <p class="welcome muted small">你好，{{ username || '老师' }}</p>

    <p class="collab-hint muted small">
      三端协同：在「作业布置」选择课堂并发布后，学生加入同一课堂编号即可提交；管理端「三端协同看板」可查看提交与待批改。
    </p>

    <section class="workbench-card" aria-labelledby="workbench-title">
      <div class="workbench-head">
        <h2 id="workbench-title" class="workbench-title">工作台</h2>
      </div>

      <div class="app-grid" role="list">
        <router-link
          v-for="app in apps"
          :key="app.to"
          class="app-tile"
          :to="app.to"
          role="listitem"
        >
          <div class="app-icon" :style="{ background: app.bg }" aria-hidden="true">
            <!-- 教师档案：文档 -->
            <svg v-if="app.icon === 'profile'" class="glyph" viewBox="0 0 24 24" fill="none">
              <path
                d="M8 4h8v16H8V4zm2 2v10h4V6h-4zm-4 4h2M6 14h2"
                stroke="currentColor"
                stroke-width="1.6"
                stroke-linecap="round"
              />
            </svg>
            <!-- 学生评价：星 -->
            <svg v-else-if="app.icon === 'eval'" class="glyph" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 4l2.2 5h5.2l-4.2 3 1.6 5.2L12 16.2 7.2 17.2 8.8 12 4.6 9h5.2L12 4z"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linejoin="round"
              />
            </svg>
            <!-- 教师点评：笔与纸 -->
            <svg v-else-if="app.icon === 'review'" class="glyph" viewBox="0 0 24 24" fill="none">
              <path
                d="M7 4h10v14H7V4zm2 2v10h6V6H9zm2.5 3h3M9.5 11h5M9.5 13h4"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
              <path
                d="M15 18l3-3 1 3-3-1z"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linejoin="round"
              />
            </svg>
            <!-- 我的微课：播放 -->
            <svg v-else-if="app.icon === 'course'" class="glyph" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" stroke-width="1.6" />
              <path d="M10 9.5v5l4-2.5-4-2.5z" fill="currentColor" />
            </svg>
            <!-- 我的课堂：屏幕 -->
            <svg v-else-if="app.icon === 'classroom'" class="glyph" viewBox="0 0 24 24" fill="none">
              <rect x="4" y="5" width="16" height="11" rx="1.5" stroke="currentColor" stroke-width="1.5" />
              <path d="M9 19h6M12 16v3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              <path d="M7 9h10M7 12h7" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
            </svg>
            <!-- 作业布置：清单 -->
            <svg v-else-if="app.icon === 'homework'" class="glyph" viewBox="0 0 24 24" fill="none">
              <rect x="6" y="4" width="12" height="16" rx="2" stroke="currentColor" stroke-width="1.5" />
              <path d="M9 9h6M9 12h6M9 15h4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
            </svg>
            <!-- 证书 -->
            <svg v-else-if="app.icon === 'cert'" class="glyph" viewBox="0 0 24 24" fill="none">
              <path
                d="M7 4h10v12H7V4zm2 2v8h6V6H9zm3 14l-1.5 3-1-2-1 2-1.5-3h5z"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linejoin="round"
              />
            </svg>
            <!-- 通知 -->
            <svg v-else-if="app.icon === 'bell'" class="glyph" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 4a4 4 0 014 4v3l2 3H6l2-3V8a4 4 0 014-4zm0 16a2 2 0 002-2H10a2 2 0 002 2z"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linejoin="round"
              />
            </svg>
            <!-- 请假 -->
            <svg v-else-if="app.icon === 'leave'" class="glyph" viewBox="0 0 24 24" fill="none">
              <rect x="4" y="5" width="16" height="15" rx="2" stroke="currentColor" stroke-width="1.5" />
              <path d="M8 3v4M16 3v4M4 10h16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              <circle cx="12" cy="15" r="2" stroke="currentColor" stroke-width="1.4" />
            </svg>
            <!-- 个人 -->
            <svg v-else class="glyph" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="9" r="3.5" stroke="currentColor" stroke-width="1.5" />
              <path
                d="M6 20v-1a4 4 0 014-4h4a4 4 0 014 4v1"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
            </svg>
          </div>
          <span class="app-label">{{ app.label }}</span>
        </router-link>
      </div>
    </section>

    <p class="foot muted small">
      「教师点评」请从此处进入；「我的课堂」「作业布置」与顶部导航「课堂」「作业」为同一功能。AI 助手在导航栏右侧。
    </p>
  </div>
</template>

<style scoped>
.workbench-page {
  width: min(960px, calc(100% - 40px));
  margin: 0 auto;
  padding: 24px 0 48px;
}

.welcome {
  margin: 0 0 14px;
}

.workbench-card {
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-md);
  padding: 22px 22px 26px;
}

.collab-hint {
  margin: 0 0 14px;
  max-width: 40rem;
  line-height: 1.55;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  border: 1px dashed rgba(245, 166, 35, 0.45);
  background: rgba(245, 166, 35, 0.08);
}

.workbench-head {
  margin-bottom: 20px;
}

.workbench-title {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 900;
  color: var(--text-h);
  letter-spacing: 0.02em;
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 20px 16px;
  justify-items: center;
}

.app-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 100%;
  max-width: 104px;
  text-decoration: none;
  color: inherit;
  padding: 4px 2px;
  border-radius: var(--radius-md);
  transition: transform 0.15s ease;
}

.app-tile:hover {
  transform: translateY(-2px);
}

.app-tile:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 3px;
}

.app-icon {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  box-shadow: 0 4px 14px rgba(15, 23, 41, 0.18);
}

.glyph {
  width: 28px;
  height: 28px;
}

.app-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-h);
  text-align: center;
  line-height: 1.35;
  max-width: 100%;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.foot {
  margin-top: 22px;
  max-width: 36rem;
  line-height: 1.55;
}
</style>

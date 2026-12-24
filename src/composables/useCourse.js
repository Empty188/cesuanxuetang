import { computed } from 'vue'
import { useRoute } from 'vue-router'
import courses from '../data/courses.json'

function formatDurationParts(minutes) {
  const total = Math.round(Number(minutes) * 60)
  if (!Number.isFinite(total) || total <= 0) return null
  return {
    min: Math.floor(total / 60),
    sec: total % 60,
  }
}

export function formatCourseDurationZh(c) {
  const parts = formatDurationParts(c?.timeMinutes)
  if (!parts) return ''
  if (parts.min <= 0) return `${parts.sec}秒`
  if (parts.sec === 0) return `${parts.min}分钟`
  return `${parts.min}分${parts.sec}秒`
}

export function formatCourseDurationEn(c) {
  const parts = formatDurationParts(c?.timeMinutes)
  if (!parts) return ''
  if (parts.min <= 0) return `${parts.sec}s`
  if (parts.sec === 0) return `${parts.min}m`
  return `${parts.min}m ${parts.sec}s`
}

export function useCourse() {
  const route = useRoute()
  const courseId = computed(() => String(route.params.id ?? ''))
  const course = computed(() => courses.find((c) => c.id === courseId.value) ?? courses[0])
  const durationLabelZh = computed(() => formatCourseDurationZh(course.value))
  return { route, courseId, course, durationLabelZh }
}

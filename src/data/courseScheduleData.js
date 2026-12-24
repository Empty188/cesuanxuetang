export const DAY_NAMES = ['周一', '周二', '周三', '周四', '周五']

export const COURSE_DEFS = {
  chinese: { id: 'chinese', name: '语文', isMain: true, isPE: false },
  math: { id: 'math', name: '数学', isMain: true, isPE: false },
  english: { id: 'english', name: '英语', isMain: true, isPE: false },
  pe: { id: 'pe', name: '体育', isMain: false, isPE: true },
  art: { id: 'art', name: '美术', isMain: false, isPE: false },
}

export const ALL_TEACHERS = [
  { id: 'zhang', name: '张老师', subjects: ['chinese', 'math'] },
  { id: 'li', name: '李老师', subjects: ['english'] },
  { id: 'wang', name: '王老师', subjects: ['math', 'pe'] },
  { id: 'zhao', name: '赵老师', subjects: ['chinese', 'english'] },
  { id: 'chen', name: '陈老师', subjects: ['pe', 'art'] },
  { id: 'liu', name: '刘老师', subjects: ['art', 'english'] },
  { id: 'sun', name: '孙老师', subjects: ['math', 'chinese'] },
  { id: 'zhou', name: '周老师', subjects: ['english', 'art'] },
]

export const ALL_CLASSES = [
  {
    id: 'g1c1',
    name: '一1班',
    courses: [
      { courseId: 'chinese', count: 2 },
      { courseId: 'math', count: 2 },
      { courseId: 'english', count: 1 },
      { courseId: 'pe', count: 1 },
    ],
  },
  {
    id: 'g1c2',
    name: '一2班',
    courses: [
      { courseId: 'chinese', count: 2 },
      { courseId: 'math', count: 1 },
      { courseId: 'english', count: 1 },
      { courseId: 'pe', count: 1 },
    ],
  },
  {
    id: 'g2c1',
    name: '二1班',
    courses: [
      { courseId: 'chinese', count: 1 },
      { courseId: 'math', count: 2 },
      { courseId: 'english', count: 1 },
      { courseId: 'art', count: 1 },
    ],
  },
  {
    id: 'g2c2',
    name: '二2班',
    courses: [
      { courseId: 'chinese', count: 1 },
      { courseId: 'math', count: 1 },
      { courseId: 'english', count: 2 },
      { courseId: 'pe', count: 1 },
    ],
  },
  {
    id: 'g3c1',
    name: '三1班',
    courses: [
      { courseId: 'chinese', count: 1 },
      { courseId: 'math', count: 2 },
      { courseId: 'english', count: 1 },
      { courseId: 'art', count: 1 },
    ],
  },
  {
    id: 'g3c2',
    name: '三2班',
    courses: [
      { courseId: 'chinese', count: 2 },
      { courseId: 'math', count: 1 },
      { courseId: 'english', count: 1 },
      { courseId: 'pe', count: 1 },
    ],
  },
]

/** 题面固定条件（方案 B：不可调整） */
export const FIXED_SCHEDULE_CONSTRAINTS = {
  roomCount: 4,
  classCount: 4,
  days: 2,
  periodsPerDay: 3,
}

/** 可调参数：教师人数仅 5 / 6 两种，均有完整参考答案 */
export const TEACHER_COUNT_OPTIONS = [5, 6]

export const DEFAULT_SCHEDULE_CONFIG = {
  ...FIXED_SCHEDULE_CONSTRAINTS,
  teacherCount: 6,
  peOnlyAfternoon: false,
  noMainConsecutive: false,
}

export function normalizeScheduleConfig(config = {}) {
  const teacherCount = TEACHER_COUNT_OPTIONS.includes(config.teacherCount) ? config.teacherCount : 6
  return {
    ...FIXED_SCHEDULE_CONSTRAINTS,
    teacherCount,
    peOnlyAfternoon: !!config.peOnlyAfternoon,
    noMainConsecutive: false,
  }
}

export function buildTimeSlots(days, periodsPerDay) {
  const slots = []
  for (let d = 0; d < days; d++) {
    for (let p = 0; p < periodsPerDay; p++) {
      slots.push({
        id: `d${d}-p${p}`,
        day: d,
        period: p,
        label: `${DAY_NAMES[d]}第${p + 1}节`,
        isAfternoon: p >= Math.ceil(periodsPerDay / 2),
      })
    }
  }
  return slots
}

export function buildRooms(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: `room-${i + 1}`,
    name: `教室 ${i + 1}`,
  }))
}

export function getActiveTeachers(config) {
  return ALL_TEACHERS.slice(0, Math.min(config.teacherCount, ALL_TEACHERS.length))
}

export function getActiveClasses(config) {
  return ALL_CLASSES.slice(0, Math.min(config.classCount, ALL_CLASSES.length))
}

export function flattenClassRequirements(classes) {
  const list = []
  for (const cls of classes) {
    for (const req of cls.courses) {
      for (let i = 0; i < req.count; i++) {
        list.push({
          classId: cls.id,
          className: cls.name,
          courseId: req.courseId,
          courseName: COURSE_DEFS[req.courseId]?.name ?? req.courseId,
        })
      }
    }
  }
  return list
}

export function teachersForCourse(teachers, courseId) {
  return teachers.filter((t) => t.subjects.includes(courseId))
}

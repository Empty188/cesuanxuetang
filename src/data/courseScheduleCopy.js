import { ALL_CLASSES, ALL_TEACHERS, COURSE_DEFS, FIXED_SCHEDULE_CONSTRAINTS } from './courseScheduleData.js'

/** 场景一 · 学工办对话 */
export const OFFICE_DIALOGUE_STEPS = [
  {
    speaker: '张老师',
    color: '#5588cc',
    isStudent: false,
    text: '同学你好！新学期排课忙不过来，麻烦你来帮忙安排一下。',
  },
  {
    speaker: '李老师',
    color: '#cc8855',
    isStudent: false,
    text: '题目和课单都在排课室右侧；左侧用来拖拽排课，点班级卡片也能查看课单。',
  },
  {
    speaker: '王老师',
    color: '#66aa66',
    isStudent: false,
    text: '同一时段，一个班、一位老师、一间教室都不能重复使用。',
  },
  {
    speaker: '我（学生）',
    color: '#ff8844',
    isStudent: true,
    text: '好的，我去排课室，用贪心策略把 21 节课安排进去。',
  },
]

/** 可调参数区文案 */
export const EXAM_PARAMS = {
  paramsIntro: '切换后请点击「应用参数」。',
  teacherNote: '选「5 人」时，仅前 5 位老师（张、李、王、赵、陈）参与排课。',
}

export const REFERENCE_NOTE = '用于对照学习，提交时不要求与参考方案一致。'

/** 进入排课室时的入场提示 */
export const HALL_ENTER_INTRO = {
  title: '题目说明',
  lines: [
    '请阅读右侧「题目说明」，了解课单、规则与完成标准。',
    '左侧拖拽班级、课程、教师到中间课表排课。',
    '阅读完毕后开始实验。',
  ],
}

/** 题目说明 · 课单与师资数据 */
export function buildExamInstruction() {
  const classRows = ALL_CLASSES.slice(0, FIXED_SCHEDULE_CONSTRAINTS.classCount).map((cls) => {
    const items = cls.courses.map((x) => `${COURSE_DEFS[x.courseId]?.name ?? x.courseId}×${x.count}`).join('、')
    return { name: cls.name, items }
  })
  const grandTotal = ALL_CLASSES.slice(0, FIXED_SCHEDULE_CONSTRAINTS.classCount).reduce(
    (sum, cls) => sum + cls.courses.reduce((s, x) => s + x.count, 0),
    0,
  )
  const teachers = ALL_TEACHERS.slice(0, 6).map((t) => {
    const subjects = t.subjects.map((s) => COURSE_DEFS[s]?.name ?? s).join('/')
    return { name: t.name, label: `${t.name}（${subjects}）`, subjects }
  })
  return {
    background: '新学期，教务室请你为 4 个班安排课程。',
    classRows,
    grandTotal,
    teachers,
    mission:
      '将 21 节课排入课表。每节课占一格，需指定：班级、课程、任课教师、时段、教室。',
    rules: [
      '同一时段：一个班只能上一门课',
      '同一时段：一位老师只能上一节课',
      '同一时段：一间教室只能有一个班',
      '任课教师必须能教该课程',
      '排满 21 节即可，不要求填满 24 格（允许 3 个空堂）',
      '若开启「体育下午」：体育课只能排在每天第 2、3 节',
    ],
    passCriteria: '21 节课全部排入且无冲突；不要求与参考答案逐格一致。',
  }
}

export function formatTeacherCardLabel(teacher) {
  const subjects = teacher.subjects.map((s) => COURSE_DEFS[s]?.name ?? s).join('/')
  return `${teacher.name}（${subjects}）`
}

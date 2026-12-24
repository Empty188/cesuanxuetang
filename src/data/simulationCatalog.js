/** 虚拟仿真实验目录（卡片标题统一为 12 字） */
export const simulationCatalog = [
  {
    id: 'tianji-greedy',
    title: '田忌赛马贪心策略仿真实验',
    subtitle: '排序与双指针贪心 · 可调参数逐场对战',
    tag: '贪心算法',
    icon: '🐎',
    available: true,
    courseId: 'tianji-qiwei',
  },
  {
    id: 'children-day',
    title: '六一节日活动安排仿真实验',
    subtitle: '活动时段冲突下的贪心选排与收益比较',
    tag: '活动安排',
    icon: '🎈',
    available: true,
  },
  {
    id: 'snack-shop',
    title: '小卖部找零三维仿真实验',
    subtitle: '贪心找零 · 限定纸币张数完成收银',
    tag: '贪心算法',
    icon: '🏪',
    available: true,
  },
  {
    id: 'course-schedule',
    title: '教务智能排课仿真实验',
    subtitle: '贪心分配班级·教师·教室·时段',
    tag: '排课调度',
    icon: '📅',
    available: true,
  },
]

export function findSimulation(id) {
  return simulationCatalog.find((item) => item.id === id) ?? null
}

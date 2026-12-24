/**
 * 无 API Key 或模型不可用时，首页/教师端 AI 向导的离线回答（演示答辩可用）
 */

const HOME_TOPICS = [
  {
    keys: ['贪心', 'greedy', '原理', '田忌', '赛马', '双指针'],
    reply: `【贪心算法 · 简要原理】

在「田忌赛马」问题里，齐王每轮出场顺序固定，田忌要在每轮选一匹马出战。经典贪心思路是：

1. 将双方马匹战力分别升序排序；
2. 用双指针维护田忌的「最弱 i / 最强 j」与齐王的「最弱 k / 最强 l」；
3. 每一轮优先判断：
   · 若田忌当前最强能赢齐王最强 → 用最强对最强（稳拿一场胜）；
   · 否则若田忌最弱能赢齐王最弱 → 用最弱对最弱（以小代价得分）；
   · 否则 → 用最弱去碰齐王最强（主动牺牲一局，保留强马）。

在排序 + 每轮 O(1) 决策下，整体复杂度 O(n log n)。

站内可在「微课列表 → 田忌赛马」→「虚拟仿真实验」里调参对战，观察不同策略的总收益。`,
  },
  {
    keys: ['仿真', '实验', '3d', '三维', '对战'],
    reply: `【虚拟仿真实验】

路径：微课列表 → 进入《田忌赛马的算法密码》→ 侧栏「虚拟仿真实验」。

支持 2D / 3D 模式：派兵室排阵、多轮驰道对战、策略对比与贪心讲解。3D 模式可鼠标旋转、缩放查看古代赛马场场景。`,
  },
  {
    keys: ['作业', '提交', '课堂', '加入'],
    reply: `【课堂与作业（三端协同演示）】

学生：微课内「加入课堂」→ 输入课堂编号（演示可用 KT-DEMO-2026）→ 提交作业。
教师：工作台 → 作业布置 / 检查作业。
管理员：管理端「三端协同看板」可查看提交统计。

同一浏览器本机数据可联调演示。`,
  },
  {
    keys: ['练习', '判题', 'oj', '编程', '代码'],
    reply: `【编程练习】

在微课详情页打开「练习测试」：Monaco 编辑器编写 C 代码，可请求分级 AI 提示，并调用判题接口（本地默认固定判题，配置 Judge0 后可真实运行）。`,
  },
  {
    keys: ['微课', '视频', '列表', '功能', '站点'],
    reply: `【策算学堂功能导览】

· 首页 / 微课列表：浏览课程卡片
· 视频 + 课件资料：系统学习
· 虚拟仿真实验：田忌赛马策略对战
· 练习测试：编程 + AI 提示 + 判题
· 学生反馈：留言与可视化（演示埋点）

点击顶部「微课列表」或首页「查看示例微课」即可开始。`,
  },
]

const TEACHER_TOPICS = [
  {
    keys: ['作业', '布置', '批改', '检查'],
    reply: `【教师端 · 作业流程】

工作台 →「作业布置」→ 选择课堂（如 KT-DEMO-2026）→ 布置作业 →「检查作业」批改。

学生加入同一课堂编号后提交，本机可看到提交列表与批改状态。`,
  },
  {
    keys: ['课堂', '名单', '学生', '管理'],
    reply: `【教师端 · 我的课堂】

顶部「课堂」→ 各课堂卡片「管理学生」可在该课堂下展开名单；「上课」进入备课/授课流程。`,
  },
  {
    keys: ['仿真', '引导', '教学'],
    reply: `【课堂引导建议】

可先让学生完成 2D 仿真理解贪心，再进入 3D 驰道对战增强沉浸感。结合「练习测试」巩固双指针实现。`,
  },
  ...HOME_TOPICS,
]

function lastUserText(messages) {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === 'user') {
      return String(messages[i].content ?? '').toLowerCase()
    }
  }
  return ''
}

function matchTopic(text, topics) {
  for (const t of topics) {
    if (t.keys.some((k) => text.includes(k.toLowerCase()))) return t.reply
  }
  return null
}

export function offlineHomeReply(messages, variant = 'home') {
  const text = lastUserText(messages)
  const topics = variant === 'teacher' ? TEACHER_TOPICS : HOME_TOPICS
  const hit = matchTopic(text, topics)
  if (hit) return hit

  const base =
    variant === 'teacher'
      ? '【离线模式】教师端向导：可询问作业布置、课堂管理、仿真教学引导等。配置 OPENAI_API_KEY 并运行 npm run dev:all 后可接入 DeepSeek / OpenAI 等大模型。'
      : '【离线模式】可询问：贪心算法原理、虚拟仿真、微课功能、课堂作业等。配置 OPENAI_API_KEY 后运行 npm run dev:all 可启用在线大模型。'

  return `${base}\n\n你刚才问的是：「${text.slice(0, 120) || '（空）'}」。如需更详细解答，请在项目根目录 .env.local 填入 API Key 并重启后端。`
}

> **备份说明**：本仓库为团队项目的本地备份，原仓库 <https://github.com/yu544/cesuanxuetang>。项目由团队共同设计与开发，代码版权归原团队所有，此处仅作个人备份与学习参考，未对外署名。

<p align="center">
  <h1 align="center">策算学堂 StratAlgo Academy</h1>
  <p align="center">用《田忌赛马》讲透贪心算法 —— 微课视频 + 交互式算法仿真 + LLM 分级提示的教学平台</p>
</p>

<p align="center">
  <strong>中国大学生计算机设计大赛 · 微课组 国家二等奖</strong> ·
  <strong>团队作品</strong> ·
  <strong>Vue3 + Three.js 交互仿真</strong> ·
  <strong>LLM 分级提示教学</strong> ·
  <strong>已落地大学课堂 / 中学社区支教</strong>
</p>

> 这是团队竞赛作品的公开展示版本。原始仓库包含完整微课视频、3D 建模素材与 PPT 原件，体积较大（媒体资源约 500MB+），本仓库只保留代码与轻量素材，方便直接阅读与运行；完整视频/3D 资源见「界面截图」小节与线上部署站点。

## 项目速览

| 维度 | 内容 |
| --- | --- |
| 赛事 | 中国大学生计算机设计大赛 · 微课组 |
| 成绩 | 国家二等奖 |
| 形式 | 微课视频 + 教学网站（学生 / 教师 / 管理三端）+ 微信小程序 + 虚拟仿真实验 + 公众号 |
| 团队 | 团队共同完成；我主要负责**前端交互与仿真模块**以及 **AI 能力设计** |
| 技术栈 | Vue 3 + Vite + Vue Router · Three.js（3D 仿真） · Express（Judge0 判题代理 + LLM 代理） · DeepSeek / OpenAI 兼容 Chat Completion API · ECharts · Monaco Editor |
| 落地验证 | 已在大学课堂、中学与社区支教场景实际授课；累计回收问卷 1076 份，满意度 93.33% |
| 设计周期 | 历时 5 个月，微课视频改版 107 次 |

## 为什么这个项目值得看

算法教学（这里是贪心算法）有四个反复出现的痛点，我们的设计是逐个正面回应，而不是堆功能：

- **理解难** —— 抽象的贪心策略不好讲。我们把「田忌赛马」的历史故事和「双指针贪心」做同构映射，用叙事降低进入门槛，再用算法思维把认知拔高。
- **验证难** —— 光看讲解学生记不住判断依据。做了一套**可交互虚拟仿真实验**（田忌赛马 / 节日活动安排 / 找零 / 排课调度），学生能自由调参、逐轮对战、直接看到"为什么贪心策略是最优的"，不是只能被动看视频。
- **因材施教难** —— 一刀切的讲解顾不上每个学生的进度。这部分是我主导设计的：把 AI 拆成"内容生成"和"学情陪伴"两条线（见下节），而不是简单接一个聊天框。
- **兴趣难 / 落地难** —— 光有课件容易变成"叫好不叫座"。我们额外做了小程序算法游戏化闯关，并且真的把这套教学体系带进了大学课堂和社区支教课堂做了实测，而不是停留在演示阶段。

## AI 能力设计（我主导的部分）

这个项目里 AI 的定位很明确：**教学场景里的分级提示 + 学情陪伴**，不是通用聊天机器人套壳，也不涉及多模态模型训练/推理。设计上花了心思的地方：

**1. 三级递进提示，而不是直接给答案**（[`server/index.js`](server/index.js) `/api/ai/hints`）
学生在代码实验室卡壳时可以按需求申请 L1/L2/L3 提示：
- L1 只给解题方向（"排序 + 双指针"）
- L2 给出贪心策略的关键判断逻辑
- L3 给接近答案的伪代码骨架，但 system prompt 明确要求"不给出可直接复制的完整代码"

这个分级本身就是一个产品判断：既要降低学生卡壳时的挫败感，又不能让 AI 变成抄作业工具。

**2. Provider 无关设计，控制接入成本**（[`server/ai/llmClient.js`](server/ai/llmClient.js)）
后端把 LLM 调用封装成 OpenAI 兼容协议，通过 `OPENAI_BASE_URL` / `OPENAI_MODEL` 切换 DeepSeek（默认，成本更低）或官方 OpenAI，不需要改业务代码。

**3. 无密钥也能演示，服务不因为没配置 API Key 而"半身不遂"**（[`server/ai/localKnowledge.js`](server/ai/localKnowledge.js)）
没有配置 `OPENAI_API_KEY` 时，`/api/ai/hints` 和首页 AI 学习向导 `/api/ai/home` 会自动降级到本地关键词知识库，返回预先编写好的分级提示 / 常见问题解答，保证答辩、公开演示、别人 clone 仓库直接跑起来时体验不"开天窗"。这是一个很实际的工程取舍：可用性优先于"必须联网调用大模型"。

## 系统架构

```mermaid
flowchart LR
  student["学生端 / 教师端 / 管理端<br/>Vue3 SPA · 三端角色路由"]
  vite["Vite Dev Server<br/>/api 代理"]
  express["Express 后端<br/>server/index.js"]
  judge["Judge0 判题服务<br/>或本地固定判题兜底"]
  llm["server/ai/llmClient.js<br/>OpenAI 兼容协议"]
  local["server/ai/localKnowledge.js<br/>离线知识库兜底"]
  deepseek["DeepSeek / OpenAI<br/>Chat Completion API"]

  student --> vite --> express
  express -->|"/api/judge0/run"| judge
  express -->|"/api/ai/hints, /api/ai/home"| llm
  llm -->|"有 API Key"| deepseek
  llm -->|"无 API Key"| local
```

## 界面截图

| | |
| --- | --- |
| ![登录页：学生/教师/管理三端入口](docs/screenshots/01-login.png) 三端登录入口 | ![首页：AI 学习向导](docs/screenshots/02-student-home.png) 首页 + AI 学习向导浮窗 |
| ![微课列表](docs/screenshots/03-course-list.png) 微课列表（贪心 / 动态规划） | ![微课详情页](docs/screenshots/04-course-video.png) 微课详情页 |
| ![田忌赛马交互仿真](docs/screenshots/05-race-simulation.png) 田忌赛马可调参仿真实验 | ![代码实验室与 AI 分级提示](docs/screenshots/06-code-exercise.png) 代码实验室 + AI 三级提示 |
| ![管理端学情与反馈分析](docs/screenshots/07-admin-analytics.png) 管理端学情与反馈分析 | ![教师端工作台](docs/screenshots/08-teacher-workspace.png) 教师端工作台 |

> 以上均为本地真实运行截图（非 PPT 效果图），管理端为全新演示账号，统计数据为空属正常。完整微课视频（含 3D 建模的虚拟仿真场景）因体积原因未收录进本仓库。

## 仓库结构

```text
src/
  pages/                学生端 / 教师端 / 管理端页面
  components/simulation/  四套贪心算法交互仿真组件（田忌赛马 / 活动安排 / 找零 / 排课）
  components/exercise/    Monaco 代码实验室 + AI 分级提示交互
  components/HomeAiAssistant.vue  AI 学习向导浮窗
  utils/                 仿真引擎（贪心 / DP 逻辑的纯函数实现）
  auth/                  客户端角色会话与路由守卫（演示用，无真实后端鉴权）
  data/                  课程内容、仿真目录等数据源（JSON/JS）

server/
  index.js              Express 入口：Judge0 判题代理 + AI 接口
  ai/llmClient.js        OpenAI 兼容 LLM 客户端（DeepSeek 默认）
  ai/localKnowledge.js   无 API Key 时的离线知识库兜底

docs/screenshots/        真实运行截图
```

## 本地运行

```bash
npm install
npm run dev:all   # 同时启动 Vite（前端）+ Express（后端代理）
```

演示账号：`student / student123`（学生端固定演示账号）；教师端 / 管理端请通过登录页「点击注册」在对应入口创建账号体验。

可选环境变量（`.env.local`，见 [`.env.example`](.env.example)）：`OPENAI_API_KEY` / `OPENAI_BASE_URL` / `OPENAI_MODEL` 用于接入真实 LLM；`JUDGE0_BASE_URL` 用于接入真实在线判题服务。均不配置时全部走离线兜底逻辑，功能仍可完整体验。

## 落地与验证

不是只做到"演示可跑"就停：这套教学体系被实际带进了大学课堂、中学与社区支教课堂做了真课堂验证，累计回收问卷 1076 份，93.33% 的受访者表示满意。

## 团队与致谢

本项目由团队共同设计与开发完成，感谢所有队友在教学设计、微课制作、前后端开发与公众号运营上的付出。指导老师与团队信息详见比赛官方材料。

---

<sub>本仓库为团队竞赛作品公开展示版本，已获团队一致同意开源；不含真实密钥、不含比赛评审专用材料。</sub>

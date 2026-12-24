import { offlineHomeReply } from './localKnowledge.js'

export function normalizeOpenAiApiKey(raw) {
  const k = String(raw ?? '').trim()
  if (k.startsWith('deepseeksk-')) return k.slice('deepseek'.length)
  const lastSk = k.lastIndexOf('sk-')
  if (lastSk >= 0 && !k.startsWith('sk-')) return k.slice(lastSk)
  return k
}

/** OpenAI 兼容 Chat Completions（DeepSeek / OpenAI / 国内中转） */
export function llmEndpointConfig() {
  const rawBase = String(process.env.OPENAI_BASE_URL ?? process.env.DEEPSEEK_API_BASE ?? '').trim()
  let baseUrl = (rawBase || 'https://api.deepseek.com').replace(/\/$/, '')
  // 若用户填了 …/v1 则保留；DeepSeek 官方根域无 /v1
  const modelRaw = String(process.env.OPENAI_MODEL ?? process.env.DEEPSEEK_MODEL ?? '').trim()
  const model = modelRaw || 'deepseek-chat'
  return { baseUrl, model }
}

function chatCompletionsUrl(baseUrl) {
  const b = baseUrl.replace(/\/$/, '')
  if (b.endsWith('/v1')) return `${b}/chat/completions`
  if (b.includes('/chat/completions')) return b
  return `${b}/chat/completions`
}

export async function chatCompletion({ messages, temperature = 0.5, maxTokens = 1024 }) {
  const apiKey = normalizeOpenAiApiKey(process.env.OPENAI_API_KEY)
  if (!apiKey) {
    return { ok: false, reason: 'no_key', apiKey: false }
  }

  const { baseUrl, model } = llmEndpointConfig()
  const url = chatCompletionsUrl(baseUrl)
  const timeoutMs = Number(process.env.LLM_TIMEOUT_MS ?? 60000)

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
      }),
      signal: controller.signal,
    })

    const text = await resp.text()
    let data = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = null
    }

    if (!resp.ok) {
      const errMsg = data?.error?.message || data?.message || text.slice(0, 400) || `HTTP ${resp.status}`
      return { ok: false, reason: 'llm_error', status: resp.status, errMsg, baseUrl, model }
    }

    const content = String(data?.choices?.[0]?.message?.content ?? '').trim()
    const provider = baseUrl.includes('deepseek')
      ? 'deepseek'
      : baseUrl.includes('openai.com')
        ? 'openai'
        : 'openai-compatible'

    return { ok: true, content, provider, model }
  } catch (err) {
    const errMsg = err?.name === 'AbortError' ? '请求超时' : err?.message ?? String(err)
    return { ok: false, reason: 'network', errMsg }
  } finally {
    clearTimeout(timer)
  }
}

export function systemPromptForVariant(variant) {
  if (variant === 'teacher') {
    return `你是「策算学堂」教师工作台 AI 助手，服务微课《田忌赛马的算法密码》等课程。
可协助：备课提问、课堂组织、作业布置与批改话术、仿真教学引导、学情解读（演示环境）。
请用简洁分段中文回答；勿编造不存在的菜单；算法题以教学启发为主，不直接给完整可提交标程。`
  }
  return `你是「策算学堂 StratAlgo Academy」微课教学平台首页的智能学习向导。
站点参加全国大学生计算机设计大赛·微课与 AI 辅助教学赛道，以《田忌赛马的算法密码：从古代兵法到贪心策略》等微课为核心，提供：微课视频、虚拟仿真实验、课件资料、编程练习与自动判题、学生反馈等。
请用简洁、分段、友好的中文回答；介绍功能时引导用户进入「微课列表」；算法问题以启发为主；勿编造站内不存在的按钮。`
}

export async function handleHomeChat(body) {
  const variant = body?.variant === 'teacher' ? 'teacher' : 'home'
  const rawMessages = Array.isArray(body.messages) ? body.messages : []
  const trimmed = rawMessages
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
    .slice(-20)
    .map((m) => ({
      role: m.role,
      content: String(m.content ?? '').slice(0, 8000),
    }))

  if (trimmed.length === 0) {
    return { status: 400, body: { ok: false, message: 'messages 不能为空' } }
  }

  const messages = [{ role: 'system', content: systemPromptForVariant(variant) }, ...trimmed]
  const llm = await chatCompletion({ messages, temperature: 0.55, maxTokens: 1024 })

  if (llm.ok && llm.content) {
    return {
      status: 200,
      body: { ok: true, reply: llm.content, provider: llm.provider, model: llm.model },
    }
  }

  const offline = offlineHomeReply(trimmed, variant)
  const hint =
    llm.reason === 'no_key'
      ? '未配置 OPENAI_API_KEY，以下为离线知识库回答。'
      : `模型暂不可用（${llm.errMsg ?? llm.reason}），以下为离线知识库回答。`

  return {
    status: 200,
    body: {
      ok: true,
      reply: `${offline}\n\n—\n${hint}`,
      provider: 'offline',
      llmError: llm.errMsg ?? llm.reason,
    },
  }
}

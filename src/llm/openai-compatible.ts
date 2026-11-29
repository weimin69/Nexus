import { LlmClient, GenerateInput, GenerateOutput } from './client.js'
import { z } from 'zod'

const TIMEOUT_MS = 30_000

// 描述上游响应中实际需要的部分
const completionSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({
          content: z.string().min(1),
        }),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().int().nonnegative(),
      completion_tokens: z.number().int().nonnegative(),
    })
    .optional(),
})

class LlmUpstreamError extends Error {
  statusCode: number

  constructor(message: string, statusCode: number) {
    super(message)
    this.name = 'LlmUpstreamError'
    this.statusCode = statusCode
  }
}

function upstreamMessage(status: number): string {
  if (status === 401 || status === 403) {
    return '模型服务认证失败'
  }
  if (status === 429) {
    return '模型服务请求过于频繁'
  }
  if (status >= 500) {
    return '模型服务暂时不可用'
  }
  return '模型服务请求失败'
}

// openai兼容协议的内容
//  post
//  地址 baseUrl/chat/completions
//  请求头 Authorization : Bearer - apikey  contenttype application/json
//  请求体 body : model message
//  响应成功choices[0].message.content usage.prompt_tokens usage.completion_tokens

export function createOpenAiCompatibleClient(options: {
  baseUrl: string
  apiKey: string
  model: string
}): LlmClient {
  const endpoint = `${options.baseUrl.replace(/\/+$/, '')}/chat/completions`

  return {
    async generate(input: GenerateInput): Promise<GenerateOutput> {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${options.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: options.model,
          messages: input.messages,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })

      if (!response.ok) {
        throw new LlmUpstreamError(
          upstreamMessage(response.status),
          response.status,
        )
      }

      const body: unknown = await response.json()
      const parsed = completionSchema.parse(body)
      const choice = parsed.choices[0]

      if (choice === undefined) {
        throw new LlmUpstreamError('模型服务返回内容为空', 502)
      }

      return {
        content: choice.message.content,
        usage: parsed.usage
          ? {
              inputTokens: parsed.usage.prompt_tokens,
              outputTokens: parsed.usage.completion_tokens,
            }
          : undefined,
      }
    },
  }
}

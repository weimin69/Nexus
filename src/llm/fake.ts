//测试用假模型实现
//
//

import type { GenerateInput, GenerateOutput, LlmClient } from './client.js'

export function createFakeLlmClient(): LlmClient {
  return {
    generate(input: GenerateInput): Promise<GenerateOutput> {
      const lastMessage = input.messages.at(-1)
      return Promise.resolve({
        content: `fake 回答：${lastMessage?.content ?? ''}`,
        usage: { inputTokens: 0, outputTokens: 0 },
      })
    },
  }
}

// 模型的适配层
//
// 写好上层的接口，后面就只需要依赖于这个接口就行
//
//

//这里是单独的聊天的方面的role ，后面的工具再加
export type ChatRole = 'system' | 'user' | 'assistant'

//与模型单词对话的请求内容
export type ChatMessage = {
  role: ChatRole
  content: string
}

export type GenerateInput = {
  messages: ChatMessage[]
}

export type TokenUsage = {
  inputTokens: number
  outputTokens: number
}

export type GenerateOutput = {
  content: string
  usage?: TokenUsage
}

export interface LlmClient {
  generate(input: GenerateInput): Promise<GenerateOutput>
}

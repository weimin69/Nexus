import { buildApp } from './app.js'
import { env } from './config/env.js'
import { createFakeLlmClient } from './llm/fake.js'
import { createOpenAiCompatibleClient } from './llm/openai-compatible.js'

const { LLM_BASE_URL, LLM_API_KEY, LLM_MODEL } = env

const llm =
  LLM_BASE_URL && LLM_API_KEY && LLM_MODEL
    ? createOpenAiCompatibleClient({
        baseUrl: LLM_BASE_URL,
        apiKey: LLM_API_KEY,
        model: LLM_MODEL,
      })
    : createFakeLlmClient()
const app = buildApp(llm)

async function main(): Promise<void> {
  try {
    await app.listen({ port: env.PORT, host: env.HOST })
  } catch (error) {
    app.log.error(error)

    process.exit(1) //退出码0代表正常退出 非0代表异常退出
  }
}

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  app.log.info(`received ${signal}, shutting down`)

  try {
    await app.close() // 1 不再接收新的链接 2 等请求处理完毕 然后把内部的所有的插件链接释放 返回promise
  } catch (error) {
    app.log.error(error)
    process.exit(1)
  }
  process.exit(0)
}

function registerShutdown(signal: NodeJS.Signals): void {
  process.once(signal, () => {
    void shutdown(signal)
  })
}

registerShutdown('SIGINT') // ctrl + c
registerShutdown('SIGTERM') // docker kill

await main()

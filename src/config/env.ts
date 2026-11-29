import { z } from 'zod'
import { existsSync } from 'node:fs' //node前缀表示node的自带模块

const envFile = new URL('../../.env', import.meta.url)
const llmFields = ['LLM_BASE_URL', 'LLM_API_KEY', 'LLM_MODEL'] as const // 收窄字段名

//先查文件里的env，如果有的话直接加载进去，不用try catch的话是因为会把文件存在但是有问题也会报错，这里先判断存在
if (existsSync(envFile)) {
  process.loadEnvFile(envFile)
}

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    HOST: z.string().min(1).default('127.0.0.1'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
      .default('info'),
    LLM_BASE_URL: z.url().optional(),
    LLM_API_KEY: z.string().trim().min(1).optional(),
    LLM_MODEL: z.string().min(1).optional(),
  })
  .superRefine((value, ctx) => {
    //整体校验 ctx用来收集错误
    if (value.NODE_ENV !== 'production') {
      return
    }

    for (const field of llmFields) {
      if (value[field] === undefined) {
        ctx.addIssue({
          code: 'custom',
          message: `生产环境必须配置 ${field}`,
          path: [field],
        })
      }
    }
  })

const result = envSchema.safeParse(process.env)

if (!result.success) {
  console.error('环境变量配置错误：')
  for (const issue of result.error.issues) {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`)
  }
  process.exit(1)
}

export const env = result.data

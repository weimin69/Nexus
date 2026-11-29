import Fastify, { type FastifyInstance } from 'fastify'
import { env } from './config/env.js'
import { randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import { z } from 'zod'
import type { LlmClient } from './llm/client.js'

const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(8000),
      }),
    )
    .min(1)
    .max(50),
})

const requestIdPattern = /^[A-Za-z0-9_-]{8,64}$/

type ErrorResponse = {
  code: string
  message: string
  request_id: string
}

//对id随机处理
function genReqId(request: IncomingMessage): string {
  const incoming = request.headers['x-request-id']
  if (typeof incoming === 'string' && requestIdPattern.test(incoming)) {
    //对于已经存在的request就直接返回已经构建好的id ， 不存在就返回新的id
    return incoming
  }
  return randomUUID()
}

//拿到错误码 对于一个请求的error 里面的返回规定有三部分 message错误信息 statusCode错误码（404） 和error本身
// 但是没有id 和 500 的服务端的错误会向用户暴露
//setErrorHandler<
//   TError = unknown,
//   ...
// >(
//   handler: (
//     this: FastifyInstance<...>,
//     error: TError,
//     ...
//   ) => any | Promise<any>
// )
//
//
// 这里的TError是unknown类型的
// 所以会throw任何值不一定是error
// 所以要对error的类型进行判断
// 300错误码重定向 ？
function getStatusFromError(error: unknown): number {
  if (typeof error === 'object' && error !== null && 'statusCode' in error) {
    const statusCode = error.statusCode
    if (
      typeof statusCode === 'number' &&
      statusCode >= 400 &&
      statusCode <= 599
    ) {
      return statusCode
    }
  }
  return 500
}

function statusToCode(statusCode: number): string {
  if (statusCode === 401) return 'UNAUTHORIZED'
  if (statusCode === 403) return 'FORBIDDEN'
  if (statusCode === 404) return 'NOT_FOUND'
  if (statusCode === 429) return 'RATE_LIMITED'
  if (statusCode >= 400 && statusCode < 500) return 'BAD_REQUEST'

  return 'INTERNAL_ERROR'
}

//返回fastify Instance的实例
export function buildApp(llm: LlmClient): FastifyInstance {
  //内部用的是Pino
  const app = Fastify({
    requestIdHeader: false,
    genReqId,
    logger: {
      level: env.LOG_LEVEL,
    },
  })

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('x-request-id', request.id)
    return payload
  })

  app.setNotFoundHandler((request, reply) => {
    const body: ErrorResponse = {
      code: 'NOT_FOUND',
      message: '你请求的资源不存在',
      request_id: request.id,
    }
    reply.code(404).send(body)
  })

  app.setErrorHandler((error, request, reply) => {
    const statusCode = getStatusFromError(error)
    const isServerError = statusCode >= 500

    if (isServerError) {
      request.log.error({ err: error }, 'request failed')
    } else {
      request.log.warn({ err: error }, 'request rejected')
    }

    const body: ErrorResponse = {
      code: statusToCode(statusCode),
      message: isServerError
        ? '服务器内部错误'
        : error instanceof Error
          ? error.message
          : '请求无效',
      request_id: request.id,
    }

    reply.code(statusCode).send(body)
  })

  //  /healthz表示进程存在 readyz 表示可以接收流量
  app.get('/healthz', () => ({ status: 'ok' })) // 绑定路径 + 函数体 函数的返回体会自动的结构化

  //console.log(app.printRoutes()) //打印路由

  app.get('/readyz', () => ({ status: 'ok' }))

  app.post('/api/v1/chat', async (request, reply) => {
    const parsed = chatRequestSchema.safeParse(request.body)

    if (!parsed.success) {
      const message = parsed.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join('; ')

      reply.code(400)
      return {
        code: 'BAD_REQUEST',
        message,
        request_id: request.id,
      }
    }

    const output = await llm.generate({ messages: parsed.data.messages })

    return {
      content: output.content,
      request_id: request.id,
    }
  })

  return app
}

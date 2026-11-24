import Fastify, { type FastifyInstance } from 'fastify';


//返回fastify Instance的实例
export function buildApp(): FastifyInstance {

  //内部用的是Pino
  const app = Fastify({ logger: true })
  app.get('/healthz', async () => ({ status: 'ok' })) // 绑定路径 + 函数体 函数的返回体会自动的结构化

  return app
}

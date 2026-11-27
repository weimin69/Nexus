# Nexus

Agent 项目

## 环境要求

- Node.js 24（见 .nvmrc）
- pnpm 12

## 开发

pnpm install
pnpm dev

## 常用命令

| 命令           | 作用                             |
| -------------- | -------------------------------- |
| pnpm dev       | 监听 3000 端口，文件变化自动重启 |
| pnpm typecheck | 类型检查                         |
| pnpm build     | 编译到 dist/                     |
| pnpm start     | 运行编译产物                     |

## 接口

GET /healthz — 健康检查，返回 {"status":"ok"}

# AI 编程客户端 · MVP 架构文档

> 版本：v0.1 · 目标：最小可用版本，跑通核心闭环，不追求功能完整性。

---

## 1. 产品定位（一句话）

一个运行在 Windows 桌面的本地 AI 编程助手：用户选择本地项目，与大模型对话，模型可读取项目文件并生成代码修改建议，用户确认后写入磁盘。

**核心差异化**：本地优先 + 用户掌控所有写操作，不会在用户不知情时修改任何文件。

---

## 2. 目标用户

独立开发者 / 小团队开发者，已经在用 ChatGPT / Claude 辅助写代码，但厌倦了反复粘贴代码片段，希望有一个工具能直接感知本地项目上下文。

---

## 3. MVP 核心闭环（必须跑通的最小路径）

```
用户选择本地项目目录
    ↓
用户输入问题
    ↓
模型请求读取文件 → 客户端读取并返回
    ↓
模型生成代码修改建议（patch）
    ↓
前端展示 diff
    ↓
用户点击确认 → Rust 写入文件
    ↓
会话自动保存到本地
```

这条链路通了，产品就有了。其余功能全部往后排。

---

## 4. MVP 功能边界

### 做

- 选择本地项目目录，展示文件树
- 配置大模型 API（OpenAI-compatible）
- 与模型对话，支持流式输出
- 模型可调用：`read_file`、`list_dir`、`web_fetch`
- 文件修改必须经 diff 预览 → 用户确认 → 才写入
- 会话历史保存到本地 SQLite

### 不做（MVP 阶段）

- 终端 / PTY / 命令执行
- Git 集成
- MCP 外部 Server 管理
- 多模型供应商适配（Anthropic、Gemini 等）
- 向量检索 / 代码索引
- 插件系统
- 自动更新

---

## 5. 技术选型

| 层级       | 技术                      | 理由                          |
| ---------- | ------------------------- | ----------------------------- |
| 桌面框架   | Tauri 2                   | 比 Electron 轻，Rust 原生后端 |
| 前端       | React + TypeScript + Vite | 生态成熟，适合复杂 UI         |
| UI 组件    | shadcn/ui + Tailwind CSS  | 开箱即用，可定制              |
| 代码 diff  | Monaco Editor             | 内置 diff 视图，免重复造轮子  |
| 状态管理   | Zustand                   | 轻量，够用                    |
| Rust 异步  | tokio                     | Tauri 标准配置                |
| HTTP 请求  | reqwest                   | Rust 生态首选                 |
| 本地数据库 | SQLite（via sqlx）        | 零部署，够用                  |
| 配置存储   | JSON 文件                 | 简单直接，用户可手动编辑      |

---

## 6. 整体架构（三层）

```
┌─────────────────────────────┐
│         React UI            │  聊天 / 文件树 / Diff / 设置
└────────────┬────────────────┘
             │ Tauri IPC（invoke + event）
┌────────────▼────────────────┐
│         Rust Core           │  业务逻辑 / 权限控制 / 工具执行
└────────────┬────────────────┘
             │
┌────────────▼────────────────┐
│      Storage & External     │  SQLite / 本地文件 / LLM API / Web
└─────────────────────────────┘
```

---

## 7. 前端模块

### 目录结构

```
src/
├── app/                  # 路由、全局布局
├── pages/
│   ├── ChatPage.tsx      # 主聊天页（最核心）
│   ├── SettingsPage.tsx  # 模型配置
│   └── ProjectPage.tsx   # 项目选择
├── components/
│   ├── chat/             # 消息列表、输入框、流式渲染
│   ├── file-tree/        # 文件目录树
│   ├── diff-viewer/      # 基于 Monaco 的 diff 展示
│   └── permission-dialog/ # 工具调用确认弹窗
├── stores/
│   ├── chatStore.ts      # 消息、流式状态、tool_call 状态
│   ├── projectStore.ts   # 当前项目路径、文件树
│   └── settingsStore.ts  # 模型配置
└── api/
    └── tauri.ts          # 封装所有 invoke 调用
```

### 界面布局

```
┌──────────┬──────────────────────┬──────────────┐
│  文件树   │      聊天主窗口       │  Diff 预览   │
│          │                      │              │
│  项目目录 │  消息列表 + 输入框    │  修改确认区  │
│          │                      │              │
└──────────┴──────────────────────┴──────────────┘
```

MVP 阶段右侧面板可以折叠，只有模型提出修改建议时才展开。

### 关键状态

```ts
// chatStore
{
  messages: Message[];
  streaming: boolean;
  pendingToolCall: ToolCallRequest | null;  // 等待用户确认的操作
  pendingPatch: FilePatch | null;           // 等待用户确认的文件修改
}

// projectStore
{
  workspacePath: string;
  fileTree: FileNode[];
}

// settingsStore
{
  apiBaseUrl: string;
  apiKeyMasked: string;  // 前端只存脱敏版本
  modelName: string;
  temperature: number;
}
```

---

## 8. Rust 后端模块

### 目录结构

```
src-tauri/src/
├── main.rs
├── commands/         # Tauri command 入口（薄层，只做参数转发）
│   ├── chat.rs
│   ├── project.rs
│   ├── file.rs
│   └── settings.rs
├── services/         # 核心业务逻辑
│   ├── chat_service.rs      # 会话编排
│   ├── model_service.rs     # LLM API 调用
│   ├── tool_service.rs      # 工具注册与执行
│   ├── file_service.rs      # 文件读写
│   └── permission_service.rs
├── tools/            # 内置工具实现
│   ├── read_file.rs
│   ├── list_dir.rs
│   ├── web_fetch.rs
│   └── write_proposal.rs    # 只生成 patch，不直接写文件
├── storage/
│   ├── db.rs         # SQLite 连接与查询
│   └── config.rs     # 配置文件读写
└── models/           # 数据结构定义
    ├── chat.rs
    ├── tool.rs
    └── errors.rs
```

### 核心服务职责

**ChatService**（会话编排，最核心）

```
1. 接收用户消息
2. 组装 system prompt + 历史消息 + 工作区上下文
3. 调用 ModelService 发起请求
4. 解析返回，识别 tool_call
5. 调用 ToolService 执行工具
6. 将工具结果回传模型，继续对话
7. 保存会话到 SQLite
```

**ModelService**（屏蔽 API 细节）

```rust
trait LlmProvider {
    async fn chat(&self, req: ChatRequest) -> Result<ChatResponse>;
    async fn stream_chat(&self, req: ChatRequest) -> impl Stream<Item = ChatDelta>;
}
// MVP 阶段只实现 OpenAI-compatible
```

**ToolService**（工具注册与执行）

```
1. 维护可用工具列表（传给模型作为 tools 参数）
2. 收到 tool_call 请求时做权限检查
3. 执行对应工具
4. 返回结构化结果
```

**PermissionService**（安全核心）

```
read_file     → 工作区内：直接允许；工作区外：弹窗询问
list_dir      → 直接允许
web_fetch     → 首次访问域名：弹窗询问
write_file    → 永远不直接写，走 patch proposal 流程
```

---

## 9. 内置工具（MVP 三个够用）

### `list_dir`

```
输入：路径（默认工作区根目录）
输出：文件列表（名称、类型、大小）
权限：允许
```

### `read_file`

```
输入：文件路径
输出：文件内容（超过 200KB 截断并提示）
权限：工作区内允许，外部询问
安全：拒绝读取 .env / id_rsa / *.key 等敏感文件
```

### `web_fetch`

```
输入：URL
输出：页面正文（截断到 10KB）
权限：首次访问该域名询问用户
限制：禁止访问 localhost 和内网 IP
```

### 文件修改流程（不是单独工具，是一套流程）

```
模型返回修改意图（新文件内容）
    ↓
Rust 生成 unified diff
    ↓
通过 event 推送到前端展示
    ↓
用户点击"接受"
    ↓
Rust 校验（hash 一致 + 路径在工作区内）
    ↓
写入文件
```

---

## 10. Tauri IPC 设计

### Commands（前端 → Rust）

```ts
// 项目
invoke("open_workspace", { path: string })
invoke("list_dir", { path: string })
invoke("read_file", { path: string })

// 对话
invoke("send_message", { conversationId: string, content: string })
invoke("apply_patch", { filePath: string, newContent: string, contentHash: string })

// 设置
invoke("save_settings", { settings: Settings })
invoke("get_settings") → Settings
```

### Events（Rust → 前端，流式响应）

```ts
// 模型流式输出
"chat:delta"     → { delta: string }
"chat:tool_call" → { toolName: string, args: object }  // 通知前端展示进度
"chat:patch"     → { filePath: string, diff: string }  // 触发 diff 面板
"chat:done"      → {}
"chat:error"     → { message: string }
```

---

## 11. 数据库（最小化设计）

```sql
-- 会话
CREATE TABLE conversations (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  workspace_path TEXT,
  model_name TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- 消息
CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  role TEXT NOT NULL,          -- user / assistant / tool
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- 工具调用日志（用于调试）
CREATE TABLE tool_calls (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  args_json TEXT NOT NULL,
  result_summary TEXT,
  permission TEXT NOT NULL,    -- allowed / denied / asked
  created_at INTEGER NOT NULL
);
```

不做 migration 框架，MVP 阶段直接在启动时 `CREATE TABLE IF NOT EXISTS`。

---

## 12. 安全底线（不可妥协）

| 规则               | 实现方式                                                 |
| ------------------ | -------------------------------------------------------- |
| 模型不能直接写文件 | 只暴露 `write_proposal`，写入必须经用户确认              |
| 路径不能穿越工作区 | 所有路径操作先 `canonicalize`，再判断是否在 workspace 内 |
| 敏感文件不可读     | denylist：`.env`、`id_rsa`、`*.key`、`*.pem`、`*.p12`    |
| API Key 不落前端   | 前端只传入，Rust 存入系统凭据管理器，日志脱敏            |
| 工具调用全部记录   | 每次调用写 `tool_calls` 表，包含权限决策                 |

---

## 13. 系统提示词（MVP 版）

```
你是一个本地 AI 编程助手。
你可以通过工具读取项目文件、查看目录结构、访问网页。
你不能直接修改文件——当你需要修改代码时，请输出修改后的完整文件内容，系统会自动生成 diff 供用户确认。
当信息不足时，优先调用 read_file 或 list_dir，不要猜测文件内容。
不要请求读取 .env、密钥、token 等敏感文件。
```

---

## 14. 开发阶段划分

### 阶段一：可以启动的壳（1周）

- Tauri + React 项目初始化
- 三栏布局搭建
- 选择工作区 + 展示文件树
- 点击文件可预览内容

### 阶段二：可以对话（1周）

- 设置页：输入 API Key + 选择模型
- ChatPage：消息列表 + 输入框
- 接入 OpenAI-compatible API，支持流式输出
- 会话保存到 SQLite

### 阶段三：工具调用闭环（1-2周）

- 实现 `read_file`、`list_dir`、`web_fetch`
- 工具调用权限弹窗
- 工具结果回传模型继续对话

### 阶段四：文件修改闭环（1周）

- Rust 生成 unified diff
- Monaco diff viewer 展示
- 用户确认后写入文件
- 写入前 hash 校验

**完成阶段四 = MVP 上线标准。**

---

## 15. 验收标准

MVP 完成的判断标准只有一条：

> 用户能选择一个真实的本地项目，问"帮我给 `utils.ts` 的 `formatDate` 函数加上错误处理"，模型读取文件后给出修改，用户看到 diff，点击确认，文件被正确修改。

这条路径跑通，其他都是迭代。

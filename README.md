# 自实现Claude Code App

> 前端react，app框架tauri

## 先推荐的最小结构

```txt
src/
  main.tsx
  App.tsx

  app/
    AppShell.tsx
    layout.css

  features/
    chat/
      ChatPage.tsx
      ChatThread.tsx
      ChatInput.tsx
      messageTypes.ts
      chatStore.ts

    workspace/
      WorkspacePanel.tsx
      FileTree.tsx

    terminal/
      TerminalPanel.tsx

  components/
    Button.tsx
    Panel.tsx
    IconButton.tsx

  lib/
    tauri.ts
    api.ts
    cn.ts

  styles/
    globals.css
```

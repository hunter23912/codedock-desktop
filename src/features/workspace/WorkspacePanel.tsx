import { FileTree } from "./FileTree";
import type { WorkspaceFile } from "./workspaceTypes";

const demoFiles: WorkspaceFile[] = [
  { id: "root", name: "codedock-desktop", kind: "folder", depth: 0, isOpen: true },
  { id: "src", name: "src", kind: "folder", depth: 1, isOpen: true },
  { id: "app", name: "app", kind: "folder", depth: 2, isOpen: true },
  { id: "app-shell", name: "AppShell.tsx", kind: "file", depth: 3 },
  { id: "features", name: "features", kind: "folder", depth: 2, isOpen: true },
  { id: "chat", name: "chat", kind: "folder", depth: 3, isOpen: true },
  { id: "chat-page", name: "ChatPage.tsx", kind: "file", depth: 4 },
  { id: "chat-input", name: "ChatInput.tsx", kind: "file", depth: 4 },
  { id: "chat-thread", name: "ChatThread.tsx", kind: "file", depth: 4 },
  { id: "app-tsx", name: "App.tsx", kind: "file", depth: 1 },
  { id: "main-tsx", name: "main.tsx", kind: "file", depth: 1 },
  { id: "tauri", name: "src-tauri", kind: "folder", depth: 1, isOpen: true },
  { id: "tauri-src", name: "src", kind: "folder", depth: 2, isOpen: true },
  { id: "lib-rs", name: "lib.rs", kind: "file", depth: 3 },
  { id: "main-rs", name: "main.rs", kind: "file", depth: 3 },
];

type WorkspacePanelProps = {
  onOpenSettings: () => void;
};

export function WorkspacePanel({ onOpenSettings }: WorkspacePanelProps) {
  return (
    <aside className="workspace-panel" aria-label="Workspace">
      <header className="panel-header">
        <div>
          <p className="panel-eyebrow">Workspace</p>
          <h2>CodeDock</h2>
        </div>
        <button className="icon-button" type="button" aria-label="Open AI settings" title="AI Settings" onClick={onOpenSettings}>
          ⚙
        </button>
      </header>

      <FileTree files={demoFiles} />
    </aside>
  );
}

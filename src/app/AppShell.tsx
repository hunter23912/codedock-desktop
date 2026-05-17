import { useState } from "react";
import { ChatPage } from "../features/chat/ChatPage";
import { SettingsDialog } from "../features/settings/SettingsDialog";
import { WorkspacePanel } from "../features/workspace/WorkspacePanel";
import "./layout.css";

export function AppShell() {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  return (
    <div className="app-shell">
      <WorkspacePanel onOpenSettings={() => setIsSettingsOpen(true)} />

      <main className="app-main" aria-label="Chat workspace">
        <ChatPage />
      </main>

      {isSettingsOpen && (
        <SettingsDialog onClose={() => setIsSettingsOpen(false)} />
      )}
    </div>
  );
}

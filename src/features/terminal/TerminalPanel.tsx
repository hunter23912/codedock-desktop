const demoLogs = [
  { id: "boot", tone: "muted", text: "DeepSeek runtime ready" },
  { id: "cwd", tone: "info", text: "cwd d:\\Desktop\\Apps\\codedock-desktop" },
  { id: "ready", tone: "success", text: "no chat request running" },
] as const;

export function TerminalPanel() {
  return (
    <section className="terminal-panel" aria-label="Terminal output">
      <header className="terminal-panel__header">
        <div>
          <p className="panel-eyebrow">Terminal</p>
          <h2>Activity</h2>
        </div>

        <div className="terminal-panel__status">
          <span className="status-dot" />
          No task running
        </div>
      </header>

      <div className="terminal-output">
        {demoLogs.map((log) => (
          <p className={`terminal-line terminal-line--${log.tone}`} key={log.id}>
            <span>$</span>
            {log.text}
          </p>
        ))}
      </div>
    </section>
  );
}

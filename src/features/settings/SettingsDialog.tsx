import { useEffect, useState } from "react";
import { getAiSettings, saveAiSettings } from "../../lib/deepseek";

type SettingsDialogProps = {
  onClose: () => void;
};

export function SettingsDialog({ onClose }: SettingsDialogProps) {
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("deepseek-v4-flash");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [status, setStatus] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getAiSettings()
      .then((settings) => {
        setHasApiKey(settings.hasApiKey);
        setModel(settings.model);
      })
      .catch((error) => {
        setStatus(String(error));
      });
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextApiKey = apiKey.trim();
    if (!nextApiKey) {
      setStatus("Paste your DeepSeek API key first.");
      return;
    }

    setIsSaving(true);
    setStatus("");

    try {
      const settings = await saveAiSettings(nextApiKey);
      setHasApiKey(settings.hasApiKey);
      setModel(settings.model);
      setApiKey("");
      setStatus("Saved.");
    } catch (error) {
      setStatus(String(error));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="settings-backdrop" role="presentation">
      <section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="settings-dialog__header">
          <div>
            <p className="panel-eyebrow">Settings</p>
            <h2 id="settings-title">DeepSeek API</h2>
          </div>
          <button className="icon-button" type="button" aria-label="Close settings" onClick={onClose}>
            X
          </button>
        </header>

        <form className="settings-form" onSubmit={handleSubmit}>
          <label className="settings-field">
            <span>API key</span>
            <input
              value={apiKey}
              type="password"
              placeholder={hasApiKey ? "Saved. Paste a new key to replace it." : "sk-..."}
              onChange={(event) => setApiKey(event.target.value)}
            />
          </label>

          <label className="settings-field">
            <span>Model</span>
            <input value={model} readOnly />
          </label>

          <div className="settings-dialog__footer">
            <p className="settings-status">{status || (hasApiKey ? "API key is saved locally." : "No API key saved.")}</p>
            <button className="settings-save" type="submit" disabled={isSaving}>
              {isSaving ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

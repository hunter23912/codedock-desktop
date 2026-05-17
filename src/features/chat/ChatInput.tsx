import { useState } from "react";
import { DEEPSEEK_MODELS } from "../../lib/deepseek";

type ChatInputProps = {
  currentModel: string;
  thinkingEnabled: boolean;
  disabled?: boolean;
  onModelChange: (model: string) => void;
  onThinkingChange: (thinkingEnabled: boolean) => void;
  onSend: (content: string) => void;
}

export function ChatInput({
  currentModel,
  thinkingEnabled,
  disabled,
  onModelChange,
  onThinkingChange,
  onSend,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const commandText = value.trimStart();
  const commandQuery = commandText.toLowerCase();
  const isModelCommandOpen = commandQuery.startsWith("/m");
  const activeModel = DEEPSEEK_MODELS.find((model) => model.id === currentModel) ?? DEEPSEEK_MODELS[0];
  const modelCandidates = DEEPSEEK_MODELS.filter((model) => {
    const command = `/model ${model.id}`.toLowerCase();

    return command.startsWith(commandQuery) || model.id.toLowerCase().startsWith(commandQuery.replace("/model ", ""));
  });
  const visibleCandidates = modelCandidates;

  function selectModel(modelId: string) {
    onModelChange(modelId);
    setValue("");
    setActiveIndex(0);
  }

  function submitValue() {
    const text = value.trim();
    if(!text) return;

    if (text.toLowerCase().startsWith("/m")) {
      const selectedModel = visibleCandidates[activeIndex];
      if (selectedModel) {
        selectModel(selectedModel.id);
      }
      return;
    }

    onSend(text);
    setValue("");
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    submitValue();
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (isModelCommandOpen) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        if (visibleCandidates.length > 0) {
          setActiveIndex((current) => (current + 1) % visibleCandidates.length);
        }
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        if (visibleCandidates.length > 0) {
          setActiveIndex((current) => (current - 1 + visibleCandidates.length) % visibleCandidates.length);
        }
        return;
      }

      if (event.key === "Tab" || event.key === "Enter") {
        event.preventDefault();
        const selectedModel = visibleCandidates[activeIndex];
        if (selectedModel) {
          selectModel(selectedModel.id);
        }
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        setValue("");
        setActiveIndex(0);
        return;
      }
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submitValue();
    }
  }

  return (
    <form className="chat-input" onSubmit={handleSubmit}>
      <div className="chat-input__editor">
        {isModelCommandOpen && (
          <div className="slash-menu">
            <div className="slash-menu__title">Switch model</div>
            {visibleCandidates.length > 0 ? (
              visibleCandidates.map((model, index) => (
                <button
                  className={`slash-menu__item ${index === activeIndex ? "is-active" : ""}`}
                  key={model.id}
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    selectModel(model.id);
                  }}
                >
                  <span>/model {model.id}</span>
                  <small>{model.description}</small>
                </button>
              ))
            ) : (
              <div className="slash-menu__empty">No matching model</div>
            )}
          </div>
        )}

        <textarea
          value={value}
          disabled={disabled}
          placeholder="Ask DeepSeek to inspect, explain, or help build..."
          onChange={(event) => {
            setValue(event.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
        />

        <div className={`mode-toggle ${thinkingEnabled ? "is-think" : "is-fast"}`} aria-label="Thinking mode">
          <button
            className={!thinkingEnabled ? "is-active" : ""}
            type="button"
            onClick={() => onThinkingChange(false)}
          >
            Fast
          </button>
          <button
            className={thinkingEnabled ? "is-active" : ""}
            type="button"
            onClick={() => onThinkingChange(true)}
          >
            Think
          </button>
        </div>

        <div className="model-chip">{activeModel.label}</div>
        <button
          className="chat-input__send"
          type="submit"
          disabled={disabled || !value.trim()}
          aria-label="Send message"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M12 19V5" />
            <path d="M6 11L12 5L18 11" />
          </svg>
        </button>
      </div>
    </form>
  );
}

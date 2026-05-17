import { useState } from "react";
import type { ChatMessage } from "./messageTypes";

type ChatThreadProps = {
  messages: ChatMessage[];
  isRunning: boolean;
};

export function ChatThread({ messages, isRunning }: ChatThreadProps) {
  return (
    <div className="chat-thread">
      {messages.map((message) => (
        <ChatMessageArticle key={message.id} message={message} />
      ))}
      {isRunning && <div className="chat-thread__status">DeepSeek is responding...</div>}
    </div>
  )
}

function ChatMessageArticle({ message }: { message: ChatMessage }) {
  const [isReasoningOpen, setIsReasoningOpen] = useState(false);
  const hasReasoning = message.role === "assistant" && Boolean(message.reasoning?.trim());
  const content = message.content || (hasReasoning ? "Preparing answer..." : "");

  return (
    <article className={`chat-message chat-message--${message.role}`}>
      <div className="chat-message__role">{message.role}</div>

      {hasReasoning && (
        <div className="chat-message__reasoning">
          <button
            className="reasoning-toggle"
            type="button"
            aria-expanded={isReasoningOpen}
            onClick={() => setIsReasoningOpen((current) => !current)}
          >
            <span>{isReasoningOpen ? "Hide" : "Show"} reasoning</span>
          </button>

          {isReasoningOpen && (
            <div className="reasoning-content">{message.reasoning}</div>
          )}
        </div>
      )}

      <div className="chat-message__content">
        {content || "Waiting for DeepSeek..."}
      </div>
    </article>
  );
}

import { useEffect, useState } from "react";
import type { ChatMessage } from "./messageTypes";
import { ChatInput } from "./ChatInput";
import { ChatThread } from "./ChatThread";
import {
  DEEPSEEK_MODELS,
  getAiSettings,
  listenToDeepSeekChat,
  runDeepSeekChat,
  setAiModel,
  setAiThinking,
  toDeepSeekMessages,
} from "../../lib/deepseek";

const initialMessages: ChatMessage[] = [];

export function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [isRunning, setIsRunning] = useState(false);
  const [model, setModel] = useState(DEEPSEEK_MODELS[0].id);
  const [thinkingEnabled, setThinkingEnabled] = useState(true);
  const hasConversation = messages.some((message) => message.role === "user" || message.role === "assistant");

  useEffect(() => {
    getAiSettings()
      .then((settings) => {
        setModel(settings.model);
        setThinkingEnabled(settings.thinkingEnabled);
      })
      .catch(() => {
        setModel(DEEPSEEK_MODELS[0].id);
        setThinkingEnabled(true);
      });
  }, []);

  useEffect(() => {
    let unlisten: Array<() => void> = [];
    let isMounted = true;

    listenToDeepSeekChat({
      onChunk: (payload) => {
        setMessages((current) =>
          current.map((message) => {
            if (message.id !== payload.runId) return message;

            if (payload.kind === "reasoning") {
              return {
                ...message,
                reasoning: `${message.reasoning ?? ""}${payload.text}`,
              };
            }

            return {
              ...message,
              content: `${message.content}${payload.text}`,
            };
          }),
        );
      },
      onDone: () => {
        setIsRunning(false);
      },
      onError: (payload) => {
        setMessages((current) =>
          current.map((message) =>
            message.id === payload.runId
              ? {
                  ...message,
                  content: message.content || `Error: ${payload.message}`,
                }
              : message,
          ),
        );
        setIsRunning(false);
      },
    }).then((listeners) => {
      if (isMounted) {
        unlisten = listeners;
      } else {
        listeners.forEach((listener) => listener());
      }
    });

    return () => {
      isMounted = false;
      unlisten.forEach((listener) => listener());
    };
  }, []);

  async function handleModelChange(nextModel: string) {
    setModel(nextModel);

    try {
      const settings = await setAiModel(nextModel);
      setModel(settings.model);
      const label = DEEPSEEK_MODELS.find((item) => item.id === settings.model)?.label ?? settings.model;

      if (hasConversation) {
        setMessages((current) => [
          ...current,
          {
            id: crypto.randomUUID(),
            role: "system",
            content: `Model switched to ${label}.`,
            createdAt: Date.now(),
          },
        ]);
      }
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "system",
          content: `Failed to switch model: ${String(error)}`,
          createdAt: Date.now(),
        },
      ]);
    }
  }

  async function handleThinkingChange(nextThinkingEnabled: boolean) {
    setThinkingEnabled(nextThinkingEnabled);

    try {
      const settings = await setAiThinking(nextThinkingEnabled);
      setThinkingEnabled(settings.thinkingEnabled);

      if (hasConversation) {
        setMessages((current) => [
          ...current,
          {
            id: crypto.randomUUID(),
            role: "system",
            content: `Mode switched to ${settings.thinkingEnabled ? "Think" : "Fast"}.`,
            createdAt: Date.now(),
          },
        ]);
      }
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "system",
          content: `Failed to switch mode: ${String(error)}`,
          createdAt: Date.now(),
        },
      ]);
    }
  }

  async function handleSend(content: string) {
    const text = content.trim(); // 去掉首尾空白
    if(!text || isRunning) return;

    const runId = crypto.randomUUID();
    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text,
      createdAt: Date.now(),
    };

    const assistantMessage: ChatMessage = {
      id: runId,
      role: "assistant",
      content: "",
      reasoning: "",
      createdAt: Date.now(),
    };

    const nextMessages = [...messages, userMessage, assistantMessage];

    setMessages(nextMessages);
    setIsRunning(true);

    try {
      await runDeepSeekChat(runId, model, thinkingEnabled, toDeepSeekMessages([...messages, userMessage]));
    } catch (error) {
      setMessages((current) =>
        current.map((message) =>
          message.id === runId
            ? {
                ...message,
                content: `Error: ${String(error)}`,
              }
            : message,
        ),
      );
      setIsRunning(false);
    }
  }

  return (
    <section className={`chat-page ${hasConversation ? "chat-page--active" : "chat-page--empty"}`}>
      {hasConversation ? (
        <ChatThread messages={messages} isRunning={isRunning} />
      ) : (
        <div className="chat-hero">
          <div className="chat-hero__brand">
            <span className="chat-hero__mark" aria-hidden="true">*</span>
            <h1>CodeDock</h1>
          </div>
          <p>How can I help you today?</p>
        </div>
      )}

      <ChatInput
        currentModel={model}
        thinkingEnabled={thinkingEnabled}
        disabled={isRunning}
        onModelChange={handleModelChange}
        onThinkingChange={handleThinkingChange}
        onSend={handleSend}
      />
    </section>
  );
}

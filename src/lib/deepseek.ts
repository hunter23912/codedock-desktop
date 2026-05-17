import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { ChatMessage } from "../features/chat/messageTypes";

export type AiSettings = {
  hasApiKey: boolean;
  model: string;
  thinkingEnabled: boolean;
};

export type DeepSeekChatChunk = {
  runId: string;
  kind: "reasoning" | "content";
  text: string;
};

export type DeepSeekChatDone = {
  runId: string;
};

export type DeepSeekChatError = {
  runId: string;
  message: string;
};

export type DeepSeekMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type DeepSeekModel = {
  id: string;
  label: string;
  description: string;
};

export const DEEPSEEK_MODELS: DeepSeekModel[] = [
  {
    id: "deepseek-v4-flash",
    label: "V4 Flash",
    description: "Fast default model",
  },
  {
    id: "deepseek-v4-pro",
    label: "V4 Pro",
    description: "Stronger model for harder prompts",
  },
];

export function getAiSettings() {
  return invoke<AiSettings>("get_ai_settings");
}

export function saveAiSettings(apiKey: string) {
  return invoke<AiSettings>("save_ai_settings", {
    request: { apiKey },
  });
}

export function setAiModel(model: string) {
  return invoke<AiSettings>("set_ai_model", {
    request: { model },
  });
}

export function setAiThinking(thinkingEnabled: boolean) {
  return invoke<AiSettings>("set_ai_thinking", {
    request: { thinkingEnabled },
  });
}

export function runDeepSeekChat(
  runId: string,
  model: string,
  thinkingEnabled: boolean,
  messages: DeepSeekMessage[],
) {
  return invoke<void>("run_deepseek_chat", {
    request: { runId, model, thinkingEnabled, messages },
  });
}

export function toDeepSeekMessages(messages: ChatMessage[]): DeepSeekMessage[] {
  return messages
    .filter((message) => message.id !== "welcome")
    .filter((message) => message.role === "user" || message.role === "assistant")
    .filter((message) => message.content.trim())
    .map((message) => ({
      role: message.role,
      content: message.content,
    }));
}

export function listenToDeepSeekChat(events: {
  onChunk: (payload: DeepSeekChatChunk) => void;
  onDone: (payload: DeepSeekChatDone) => void;
  onError: (payload: DeepSeekChatError) => void;
}) {
  return Promise.all([
    listen<DeepSeekChatChunk>("deepseek-chat-chunk", (event) => {
      events.onChunk(event.payload);
    }),
    listen<DeepSeekChatDone>("deepseek-chat-done", (event) => {
      events.onDone(event.payload);
    }),
    listen<DeepSeekChatError>("deepseek-chat-error", (event) => {
      events.onError(event.payload);
    }),
  ]);
}

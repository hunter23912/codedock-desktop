use futures_util::StreamExt;
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Emitter, Manager};

const DEEPSEEK_API_URL: &str = "https://api.deepseek.com/chat/completions";
const DEFAULT_DEEPSEEK_MODEL: &str = "deepseek-v4-flash";
const DEEPSEEK_MODELS: [&str; 2] = ["deepseek-v4-flash", "deepseek-v4-pro"];

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
struct AiSettingsFile {
    api_key: String,
    model: Option<String>,
    thinking_enabled: Option<bool>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AiSettingsResponse {
    has_api_key: bool,
    model: String,
    thinking_enabled: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SaveAiSettingsRequest {
    api_key: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SetAiModelRequest {
    model: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SetAiThinkingRequest {
    thinking_enabled: bool,
}

#[derive(Debug, Deserialize, Serialize)]
struct DeepSeekMessage {
    role: String,
    content: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RunDeepSeekChatRequest {
    run_id: String,
    model: String,
    thinking_enabled: bool,
    messages: Vec<DeepSeekMessage>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ChatChunkEvent<'a> {
    run_id: &'a str,
    kind: &'a str,
    text: &'a str,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ChatDoneEvent<'a> {
    run_id: &'a str,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ChatErrorEvent<'a> {
    run_id: &'a str,
    message: &'a str,
}

#[derive(Debug, Serialize)]
struct ThinkingMode {
    r#type: &'static str,
}

#[derive(Debug, Serialize)]
struct DeepSeekRequest {
    model: String,
    stream: bool,
    thinking: ThinkingMode,
    #[serde(skip_serializing_if = "Option::is_none")]
    reasoning_effort: Option<&'static str>,
    messages: Vec<DeepSeekMessage>,
}

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|error| format!("Failed to resolve app config dir: {error}"))?;

    Ok(config_dir.join("ai-settings.json"))
}

fn read_settings(app: &AppHandle) -> Result<Option<AiSettingsFile>, String> {
    let path = settings_path(app)?;

    if !path.exists() {
        return Ok(None);
    }

    let raw = fs::read_to_string(&path)
        .map_err(|error| format!("Failed to read AI settings: {error}"))?;
    let settings = serde_json::from_str(&raw)
        .map_err(|error| format!("Failed to parse AI settings: {error}"))?;

    Ok(Some(settings))
}

fn selected_model(settings: Option<&AiSettingsFile>) -> String {
    settings
        .and_then(|settings| settings.model.as_deref())
        .filter(|model| DEEPSEEK_MODELS.contains(model))
        .unwrap_or(DEFAULT_DEEPSEEK_MODEL)
        .to_string()
}

fn selected_thinking_enabled(settings: Option<&AiSettingsFile>) -> bool {
    settings
        .and_then(|settings| settings.thinking_enabled)
        .unwrap_or(true)
}

fn validate_model(model: &str) -> Result<String, String> {
    let model = model.trim();

    if DEEPSEEK_MODELS.contains(&model) {
        Ok(model.to_string())
    } else {
        Err(format!("Unsupported DeepSeek model: {model}"))
    }
}

fn emit_error(app: &AppHandle, run_id: &str, message: &str) {
    let _ = app.emit("deepseek-chat-error", ChatErrorEvent { run_id, message });
}

#[tauri::command]
fn get_ai_settings(app: AppHandle) -> Result<AiSettingsResponse, String> {
    let settings = read_settings(&app)?;
    let has_api_key = settings
        .as_ref()
        .map(|settings| !settings.api_key.trim().is_empty())
        .unwrap_or(false);
    let model = selected_model(settings.as_ref());
    let thinking_enabled = selected_thinking_enabled(settings.as_ref());

    Ok(AiSettingsResponse {
        has_api_key,
        model,
        thinking_enabled,
    })
}

#[tauri::command]
fn save_ai_settings(
    app: AppHandle,
    request: SaveAiSettingsRequest,
) -> Result<AiSettingsResponse, String> {
    let api_key = request.api_key.trim().to_string();

    if api_key.is_empty() {
        return Err("API key cannot be empty.".to_string());
    }

    let path = settings_path(&app)?;
    let parent = path
        .parent()
        .ok_or_else(|| "Failed to resolve AI settings directory.".to_string())?;

    fs::create_dir_all(parent)
        .map_err(|error| format!("Failed to create AI settings directory: {error}"))?;

    let existing = read_settings(&app)?;
    let settings = AiSettingsFile {
        api_key,
        model: Some(selected_model(existing.as_ref())),
        thinking_enabled: Some(selected_thinking_enabled(existing.as_ref())),
    };
    let raw = serde_json::to_string_pretty(&settings)
        .map_err(|error| format!("Failed to serialize AI settings: {error}"))?;

    fs::write(path, raw).map_err(|error| format!("Failed to save AI settings: {error}"))?;

    Ok(AiSettingsResponse {
        has_api_key: true,
        model: selected_model(Some(&settings)),
        thinking_enabled: selected_thinking_enabled(Some(&settings)),
    })
}

#[tauri::command]
fn set_ai_model(app: AppHandle, request: SetAiModelRequest) -> Result<AiSettingsResponse, String> {
    let model = validate_model(&request.model)?;
    let existing = read_settings(&app)?;
    let api_key = existing
        .as_ref()
        .map(|settings| settings.api_key.clone())
        .unwrap_or_default();
    let has_api_key = !api_key.trim().is_empty();

    let path = settings_path(&app)?;
    let parent = path
        .parent()
        .ok_or_else(|| "Failed to resolve AI settings directory.".to_string())?;

    fs::create_dir_all(parent)
        .map_err(|error| format!("Failed to create AI settings directory: {error}"))?;

    let settings = AiSettingsFile {
        api_key,
        model: Some(model.clone()),
        thinking_enabled: Some(selected_thinking_enabled(existing.as_ref())),
    };
    let raw = serde_json::to_string_pretty(&settings)
        .map_err(|error| format!("Failed to serialize AI settings: {error}"))?;

    fs::write(path, raw).map_err(|error| format!("Failed to save AI model: {error}"))?;

    Ok(AiSettingsResponse {
        has_api_key,
        model,
        thinking_enabled: selected_thinking_enabled(Some(&settings)),
    })
}

#[tauri::command]
fn set_ai_thinking(
    app: AppHandle,
    request: SetAiThinkingRequest,
) -> Result<AiSettingsResponse, String> {
    let existing = read_settings(&app)?;
    let api_key = existing
        .as_ref()
        .map(|settings| settings.api_key.clone())
        .unwrap_or_default();
    let has_api_key = !api_key.trim().is_empty();
    let model = selected_model(existing.as_ref());

    let path = settings_path(&app)?;
    let parent = path
        .parent()
        .ok_or_else(|| "Failed to resolve AI settings directory.".to_string())?;

    fs::create_dir_all(parent)
        .map_err(|error| format!("Failed to create AI settings directory: {error}"))?;

    let settings = AiSettingsFile {
        api_key,
        model: Some(model.clone()),
        thinking_enabled: Some(request.thinking_enabled),
    };
    let raw = serde_json::to_string_pretty(&settings)
        .map_err(|error| format!("Failed to serialize AI settings: {error}"))?;

    fs::write(path, raw).map_err(|error| format!("Failed to save AI thinking mode: {error}"))?;

    Ok(AiSettingsResponse {
        has_api_key,
        model,
        thinking_enabled: request.thinking_enabled,
    })
}

#[tauri::command]
async fn run_deepseek_chat(app: AppHandle, request: RunDeepSeekChatRequest) -> Result<(), String> {
    let run_id = request.run_id;
    let Some(settings) = read_settings(&app)? else {
        emit_error(&app, &run_id, "Please set your DeepSeek API key first.");
        return Ok(());
    };

    let api_key = settings.api_key.trim().to_string();
    if api_key.is_empty() {
        emit_error(&app, &run_id, "Please set your DeepSeek API key first.");
        return Ok(());
    }

    let model = match validate_model(&request.model) {
        Ok(model) => model,
        Err(error) => {
            emit_error(&app, &run_id, &error);
            return Ok(());
        }
    };

    let payload = DeepSeekRequest {
        model,
        stream: true,
        thinking: ThinkingMode {
            r#type: if request.thinking_enabled {
                "enabled"
            } else {
                "disabled"
            },
        },
        reasoning_effort: request.thinking_enabled.then_some("high"),
        messages: request.messages,
    };

    let client = reqwest::Client::new();
    let response = match client
        .post(DEEPSEEK_API_URL)
        .bearer_auth(api_key)
        .json(&payload)
        .send()
        .await
    {
        Ok(response) => response,
        Err(error) => {
            emit_error(&app, &run_id, &format!("DeepSeek request failed: {error}"));
            return Ok(());
        }
    };

    if !response.status().is_success() {
        let status = response.status();
        let message = response
            .text()
            .await
            .unwrap_or_else(|_| "No error body returned.".to_string());
        emit_error(
            &app,
            &run_id,
            &format!("DeepSeek returned {status}: {message}"),
        );
        return Ok(());
    }

    let mut stream = response.bytes_stream();
    let mut buffer = String::new();

    while let Some(chunk) = stream.next().await {
        let chunk = match chunk {
            Ok(chunk) => chunk,
            Err(error) => {
                emit_error(&app, &run_id, &format!("DeepSeek stream failed: {error}"));
                return Ok(());
            }
        };

        buffer.push_str(&String::from_utf8_lossy(&chunk));

        while let Some(boundary) = buffer.find("\n\n") {
            let frame = buffer[..boundary].to_string();
            buffer = buffer[boundary + 2..].to_string();

            handle_sse_frame(&app, &run_id, &frame);
        }
    }

    if !buffer.trim().is_empty() {
        handle_sse_frame(&app, &run_id, &buffer);
    }

    let _ = app.emit("deepseek-chat-done", ChatDoneEvent { run_id: &run_id });
    Ok(())
}

fn handle_sse_frame(app: &AppHandle, run_id: &str, frame: &str) {
    for line in frame.lines() {
        let Some(data) = line.strip_prefix("data:") else {
            continue;
        };

        let data = data.trim();
        if data.is_empty() {
            continue;
        }

        if data == "[DONE]" {
            return;
        }

        let Ok(value) = serde_json::from_str::<serde_json::Value>(data) else {
            continue;
        };

        let Some(delta) = value
            .get("choices")
            .and_then(|choices| choices.get(0))
            .and_then(|choice| choice.get("delta"))
        else {
            continue;
        };

        if let Some(reasoning) = delta
            .get("reasoning_content")
            .and_then(|value| value.as_str())
        {
            let _ = app.emit(
                "deepseek-chat-chunk",
                ChatChunkEvent {
                    run_id,
                    kind: "reasoning",
                    text: reasoning,
                },
            );
        }

        if let Some(content) = delta.get("content").and_then(|value| value.as_str()) {
            let _ = app.emit(
                "deepseek-chat-chunk",
                ChatChunkEvent {
                    run_id,
                    kind: "content",
                    text: content,
                },
            );
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            get_ai_settings,
            save_ai_settings,
            set_ai_model,
            set_ai_thinking,
            run_deepseek_chat
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

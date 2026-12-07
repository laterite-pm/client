// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

use thiserror::Error;

#[derive(Debug, Error)]
pub struct LateriteError {
    pub message: String,
}

pub trait Get {
    fn message(&self) -> String;
}

impl std::fmt::Display for LateriteError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.message)
    }
}

impl Get for LateriteError {
    fn message(&self) -> String {
        return self.message.clone();
    }
}

impl From<std::io::Error> for LateriteError {
    fn from(error: std::io::Error) -> Self {
        LateriteError {
            message: error.to_string(),
        }
    }
}

impl From<serde_json::error::Error> for LateriteError {
    fn from(error: serde_json::error::Error) -> Self {
        LateriteError {
            message: error.to_string(),
        }
    }
}

impl Into<tauri::ipc::InvokeError> for LateriteError {
    fn into(self) -> tauri::ipc::InvokeError {
        tauri::ipc::InvokeError::from(self.message())
    }
}

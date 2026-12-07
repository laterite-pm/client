// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::{
    config::setup::{get_config_content, write_config},
    utils::error::LateriteError,
    AppState,
};

use super::token::{session_key, Session, Sessions};

#[tauri::command]
pub fn get_active_session() -> Result<Session, LateriteError> {
    let sessions_content = get_config_content::<Sessions>()?;

    if let Some(active_session) = sessions_content.setup.active_session {
        if let Some(session) = sessions_content.sessions.get(&active_session) {
            return Ok(Session {
                host: session.host.clone(),
                access_token: session.access_token.clone(),
                refresh_token: session.refresh_token.clone(),
                display_name: session.display_name.clone(),
                email: session.email.clone(),
                user_id: session.user_id.clone(),
            });
        } else {
            return Err(LateriteError {
                message: "No active session set".to_string(),
            });
        }
    } else {
        return Err(LateriteError {
            message: "No active session set".to_string(),
        });
    };
}

// Session data used for display purposes, it does not have tokens
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct DisplaySession {
    pub host: String,
    pub display_name: Option<String>,
    pub email: Option<String>,
    pub user_id: String,
}

/// Get all saved server sessions
///
/// This function retrieves all saved server sessions from the sessions config file.
#[tauri::command]
pub fn get_sessions() -> Result<Vec<DisplaySession>, LateriteError> {
    let mut sessions: Vec<DisplaySession> = Vec::new();

    let sessions_content = match get_config_content::<Sessions>() {
        Ok(s) => s,
        Err(_) => return Ok(sessions),
    };

    for session in sessions_content.sessions {
        sessions.push(DisplaySession {
            host: session.1.host,
            display_name: session.1.display_name,
            email: session.1.email,
            user_id: session.1.user_id,
        });
    }

    return Ok(sessions);
}

/// Set the active server session for the given (host, user_id) pair.
#[tauri::command]
pub fn set_active_session(
    state: State<'_, AppState>,
    host: String,
    user_id: String,
) -> Result<(), LateriteError> {
    let mut sessions_content = get_config_content::<Sessions>()?;
    let key = session_key(&host, &user_id);

    if !sessions_content.sessions.contains_key(&key) {
        return Err(LateriteError {
            message: "Session not found".to_string(),
        });
    }

    sessions_content.setup.active_session = Some(key);

    write_config(sessions_content)?;

    let active_session = get_active_session()?;
    state.set_active_session(active_session);

    Ok(())
}

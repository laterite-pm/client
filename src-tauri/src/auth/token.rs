// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::{
    config::setup::{get_config_content, write_config},
    utils::error::LateriteError,
    AppState,
};

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Sessions {
    pub sessions: BTreeMap<String, Session>,
    pub setup: Setup,
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Setup {
    pub active_session: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Session {
    pub host: String,
    pub access_token: String,
    pub refresh_token: String,
    pub display_name: Option<String>,
    pub email: Option<String>,
    pub user_id: String,
}

pub fn session_key(host: &str, user_id: &str) -> String {
    format!("{}|{}", host, user_id)
}

#[tauri::command]
pub fn store_tokens(
    state: State<'_, AppState>,
    host: String,
    access_token: String,
    refresh_token: String,
    display_name: Option<String>,
    email: Option<String>,
    user_id: String,
) -> Result<(), LateriteError> {
    let mut file = get_config_content::<Sessions>().unwrap_or_default();

    let session = Session {
        host: host.clone(),
        access_token,
        refresh_token,
        display_name,
        email,
        user_id: user_id.clone(),
    };

    let key = session_key(&host, &user_id);
    file.sessions.insert(key.clone(), session.clone());
    file.setup.active_session = Some(key);

    write_config::<Sessions>(file)?;

    state.set_active_session(session);

    Ok(())
}

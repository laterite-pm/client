// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

use auth::{
    session::{get_active_session, get_sessions, set_active_session},
    token::{store_tokens, Session},
};
use config::setup::{get_config_content, init_config, Config};
#[cfg(target_os = "macos")]
use tauri::TitleBarStyle;

use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindowBuilder};
use tokio::sync::RwLock;
use utils::error::Get;

mod auth;
mod config;
mod utils;

fn create_window(app: &AppHandle, name: &str, path: &str, resizable: bool, size: Option<[f64; 2]>) {
    // fn create_window(app: &mut App, path: &str, resizable: bool, size: Option<[f64; 2]>) {
    let size = match size {
        Some(s) => s,
        None => [1200.0, 700.0],
    };

    let win_builder =
        WebviewWindowBuilder::new(app, name, WebviewUrl::App(std::path::PathBuf::from(path)))
            .title("Laterite")
            .resizable(resizable)
            .minimizable(true)
            .maximizable(resizable)
            .closable(true)
            .inner_size(size[0], size[1]);

    // Disable window decorations on non-MacOS
    #[cfg(not(target_os = "macos"))]
    let win_builder = win_builder.decorations(false);

    // set transparent title bar only when building for macOS
    #[cfg(target_os = "macos")]
    let win_builder = win_builder
        .title_bar_style(TitleBarStyle::Overlay)
        .hidden_title(true);

    win_builder.build().unwrap();
}

#[tauri::command]
fn after_new_connection(state: State<AppState>) -> Result<(), String> {
    if let Some(connect_window) = state.app_handle.get_webview_window("connect") {
        connect_window.close().unwrap();
    }
    if let Some(main_window) = state.app_handle.get_webview_window("main") {
        // Add-account flow: main is still open, reload it to pick up the new active session.
        main_window.eval("window.location.reload()").unwrap();
    } else {
        create_window(&state.app_handle, "main", "app", true, Some([400.0, 600.0]));
    }

    Ok(())
}

#[tauri::command]
fn open_connect_window(state: State<AppState>) -> Result<(), String> {
    if let Some(existing) = state.app_handle.get_webview_window("connect") {
        existing.set_focus().ok();
        return Ok(());
    }
    create_window(
        &state.app_handle,
        "connect",
        "connect",
        false,
        Some([350.0, 580.0]),
    );
    Ok(())
}

#[derive(Clone)]
struct AppState {
    config: Arc<RwLock<Config>>,
    app_handle: AppHandle,
    session: Arc<Mutex<Option<Session>>>,
}

impl AppState {
    fn set_active_session(&self, session: Session) {
        if let Ok(mut session_lock) = self.session.lock() {
            *session_lock = Some(session);
        }
    }
}

pub fn run() {
    init_config().expect("An unexpected error occured. Unable to initialize config");
    let config = match get_config_content::<Config>() {
        Ok(c) => c,
        Err(e) => panic!(
            "An error occured while reading user config: {}",
            e.message()
        ),
    };

    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_os::init())
        .invoke_handler(tauri::generate_handler![
            store_tokens,
            after_new_connection,
            open_connect_window,
            get_active_session,
            get_sessions,
            set_active_session,
        ])
        .setup(|app| {
            let app_handle = app.app_handle();
            let config = Arc::new(RwLock::new(config));

            // Check if an active session is set
            let active_session = match get_active_session() {
                Ok(s) => {
                    create_window(app_handle, "main", "app", true, Some([400.0, 600.0]));
                    Some(s)
                }
                Err(e) => {
                    eprintln!("{}", e);
                    create_window(
                        app_handle,
                        "connect",
                        "connect",
                        false,
                        Some([350.0, 580.0]),
                    );
                    None
                }
            };

            let state = AppState {
                config,
                app_handle: app_handle.clone(),
                session: Arc::new(Mutex::new(active_session)),
            };
            app.manage(state);

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

use tauri::{AppHandle, Emitter, Manager, State, Url};

use crate::{
    auth::token::Sessions,
    config::setup::{get_config_content, write_config},
    create_window, AppState,
};

/// Opens a `laterite://open?server=<server url>&path=<app path>` link in the
/// main window. Both parts are optional: without `path` the app only comes to
/// the front, without `server` the path opens in the active session.
///
/// A link to a server other than the active session's switches to an account
/// on that server, or opens the connect window when there is none.
pub fn open_deep_link(app: &AppHandle, url: &Url) {
    if url.scheme() != "laterite" || url.host_str() != Some("open") {
        return;
    }

    let Some(state) = app.try_state::<AppState>() else {
        return;
    };

    let mut server = None;
    let mut path = None;

    for (key, value) in url.query_pairs() {
        match key.as_ref() {
            "server" => server = Some(value.trim_end_matches('/').to_string()),
            "path" => path = Some(value.into_owned()),
            _ => {}
        }
    }

    // Only app-relative paths, so a link cannot send the window to another site.
    let path = path
        .filter(|path| path.starts_with('/') && !path.starts_with("//") && !path.contains('\\'));

    let mut sessions = get_config_content::<Sessions>().unwrap_or_default();

    let active_key = sessions
        .setup
        .active_session
        .clone()
        .filter(|key| sessions.sessions.contains_key(key));
    let active_host = active_key
        .as_ref()
        .and_then(|key| sessions.sessions.get(key))
        .map(|session| session.host.trim_end_matches('/').to_string());

    let target_key = match &server {
        Some(server) if active_host.as_ref() != Some(server) => sessions
            .sessions
            .iter()
            .find(|(_, session)| session.host.trim_end_matches('/') == server)
            .map(|(key, _)| key.clone()),
        _ => active_key.clone(),
    };

    let Some(target_key) = target_key else {
        match app.get_webview_window("connect") {
            Some(connect_window) => {
                connect_window.set_focus().ok();
            }
            None => create_window(app, "connect", "connect", false, Some([350.0, 580.0])),
        }
        return;
    };

    let switched = active_key.as_ref() != Some(&target_key);

    if switched {
        let Some(session) = sessions.sessions.get(&target_key).cloned() else {
            return;
        };

        sessions.setup.active_session = Some(target_key);

        if let Err(e) = write_config(sessions) {
            eprintln!("{}", e);
            return;
        }

        state.set_active_session(session);
    }

    if let Some(path) = path {
        if let Ok(mut pending) = state.deep_link_path.lock() {
            *pending = Some(path);
        }
    }

    match app.get_webview_window("main") {
        Some(main_window) => {
            if switched {
                // The page picks up the new active session, then the pending path.
                main_window.eval("window.location.reload()").ok();
            } else {
                app.emit_to("main", "deep-link", ()).ok();
            }

            main_window.unminimize().ok();
            main_window.set_focus().ok();
        }
        None => create_window(app, "main", "app", true, Some([400.0, 600.0])),
    }
}

/// Returns the app path a link asked for and forgets it. The page asks for it
/// when it loads and on every `deep-link` event, so a link that launched the
/// app is not lost while the page was still loading.
#[tauri::command]
pub fn take_deep_link_path(state: State<AppState>) -> Option<String> {
    state
        .deep_link_path
        .lock()
        .ok()
        .and_then(|mut pending| pending.take())
}

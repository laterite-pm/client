// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

use std::time::Duration;

use tauri::{Url, WebviewWindow};
use tauri_plugin_opener::OpenerExt;
use tokio::{
    io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader},
    net::{TcpListener, TcpStream},
    sync::mpsc,
    time::timeout,
};

// Shorter than the ten minutes the server keeps a sign-in attempt valid.
const SIGN_IN_TIMEOUT: Duration = Duration::from_secs(5 * 60);
const MAX_REQUEST_BYTES: u64 = 16 * 1024;

/// Signs in with a single sign-on provider through the system browser, since
/// providers refuse to run inside a webview. The server sends the browser back
/// to a loopback port that only lives for this one attempt.
///
/// Returns the code to trade for tokens at `/auth/token/sso`, which the server
/// only accepts with the verifier that hashes to `challenge`. Fails with an
/// error code: one the server reported, `invalid-url`, `sso-timeout` or
/// `sso-failed`.
#[tauri::command]
pub async fn sso_sign_in(
    window: WebviewWindow,
    host: String,
    provider: String,
    challenge: String,
) -> Result<String, String> {
    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|_| "sso-failed".to_string())?;
    let port = listener
        .local_addr()
        .map_err(|_| "sso-failed".to_string())?
        .port();

    if provider.is_empty()
        || !provider
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    {
        return Err("invalid-url".to_string());
    }

    let mut start_url = Url::parse(&format!("{host}/api/sso/{provider}/start"))
        .map_err(|_| "invalid-url".to_string())?;

    // Anything else would hand an arbitrary URL to the system's opener.
    if start_url.scheme() != "http" && start_url.scheme() != "https" {
        return Err("invalid-url".to_string());
    }

    start_url
        .query_pairs_mut()
        .append_pair("desktop_port", &port.to_string())
        .append_pair("challenge", &challenge);

    window
        .opener()
        .open_url(start_url.as_str(), None::<&str>)
        .map_err(|_| "sso-failed".to_string())?;

    let (sender, mut receiver) = mpsc::channel::<Result<String, String>>(1);

    let outcome = timeout(SIGN_IN_TIMEOUT, async {
        loop {
            tokio::select! {
                Some(outcome) = receiver.recv() => return outcome,
                accepted = listener.accept() => {
                    // Browsers open connections they never use, so one may not hold up the next.
                    if let Ok((stream, _)) = accepted {
                        tauri::async_runtime::spawn(answer_callback(stream, sender.clone()));
                    }
                }
            }
        }
    })
    .await
    .map_err(|_| "sso-timeout".to_string())?;

    window.set_focus().ok();

    outcome
}

async fn answer_callback(stream: TcpStream, sender: mpsc::Sender<Result<String, String>>) {
    let (read_half, mut write_half) = stream.into_split();
    let mut lines = BufReader::new(read_half.take(MAX_REQUEST_BYTES)).lines();

    // "GET /?sso_code=... HTTP/1.1"
    let Ok(Some(request_line)) = lines.next_line().await else {
        return;
    };

    // Closing a connection with unread headers resets it before the browser has the response.
    while let Ok(Some(header)) = lines.next_line().await {
        if header.is_empty() {
            break;
        }
    }

    let outcome = request_line
        .split(' ')
        .nth(1)
        .and_then(|path| Url::parse(&format!("http://127.0.0.1{path}")).ok())
        .and_then(|url| {
            url.query_pairs().find_map(|(key, value)| match key.as_ref() {
                "sso_code" => Some(Ok(value.into_owned())),
                "sso_error" => Some(Err(value.into_owned())),
                _ => None,
            })
        });

    let (status, title, message) = match &outcome {
        Some(Ok(_)) => (
            "200 OK",
            "You're signed in",
            "You can close this tab and return to Laterite.",
        ),
        Some(Err(_)) => (
            "200 OK",
            "Signing in failed",
            "Return to Laterite to see what went wrong.",
        ),
        None => ("404 Not Found", "Not found", "There is nothing here."),
    };

    let body = include_str!("sso.html")
        .replace("{{title}}", title)
        .replace("{{message}}", message);
    let response = format!(
        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );

    write_half.write_all(response.as_bytes()).await.ok();
    write_half.shutdown().await.ok();

    if let Some(outcome) = outcome {
        sender.send(outcome).await.ok();
    }
}

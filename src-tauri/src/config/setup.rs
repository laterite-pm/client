// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

use crate::auth::token::Sessions;
use crate::utils::error::LateriteError;
use home::home_dir;
use serde::de::DeserializeOwned;
use serde::Deserialize;
use serde::Serialize;
use std::any::{Any, TypeId};
use std::io::Write;
#[cfg(unix)]
use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
use std::{env, fs, path::PathBuf};
use toml;

pub const LATERITE_DIR: &str = "laterite-desktop";
pub const CONFIG_DIR: &str = ".config";
pub const CONFIG_FILE: &str = "config.toml";
pub const SESSIONS_FILE: &str = "sessions.toml";

#[derive(Default, Serialize, Deserialize)]
pub struct Config {
    pub main: Option<Main>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Main {
    pub secret: Option<String>,
}

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Input {
    pub vim_bindings: bool,
}

impl From<toml::ser::Error> for LateriteError {
    fn from(error: toml::ser::Error) -> Self {
        LateriteError {
            message: error.to_string(),
        }
    }
}

impl From<toml::de::Error> for LateriteError {
    fn from(error: toml::de::Error) -> Self {
        LateriteError {
            message: error.to_string(),
        }
    }
}

pub fn get_home() -> Result<std::path::PathBuf, LateriteError> {
    let home = home_dir();

    match home {
        Some(home) => {
            // Windows is different
            if env::consts::OS == "windows" {
                return Ok(home.join("AppData").join("Roaming"));
            }

            return Ok(home);
        }
        None => {
            return Err(LateriteError {
                message: "Unable to get user home directory".to_string(),
            });
        }
    }
}

fn get_config_dir() -> Result<std::path::PathBuf, LateriteError> {
    let home = get_home()?;
    return Ok(home.join(CONFIG_DIR).join(LATERITE_DIR));
}

pub fn init_config() -> Result<(), LateriteError> {
    let config_dir = get_config_dir()?;
    let config_file = config_dir.join(CONFIG_FILE);
    fs::create_dir_all(&config_dir)?;

    #[cfg(unix)]
    fs::set_permissions(&config_dir, fs::Permissions::from_mode(0o700))?;

    // If no config file exists, it must be created
    if !config_file.exists() {
        let config = Config::default();

        let _ = fs::File::create(&config_file);
        toml::to_string(&config)?;
    }

    Ok(())
}

// pub fn config_read<T: 'static + Any>() -> Result<T, LateriteError>
// where
//     T: DeserializeOwned,
// {
//     let config_file = get_config_path_from_struct::<T>()?;
//     let config_content_raw = fs::read_to_string(&config_file)?;
//
//     let config_content: T;
//     if config_content_raw.is_empty() {
//         return Err(LateriteError {
//             message: format!(
//                 "Config of type '{}' does not contain any data",
//                 std::any::type_name::<T>()
//             ),
//         });
//     } else {
//         config_content = toml::from_str(&config_content_raw)?;
//     }
//
//     return Ok(config_content);
// }

/// Return the sessions config file path
///
/// _config: The config struct
fn get_config_path_from_struct<T: 'static + Any>() -> Result<PathBuf, LateriteError> {
    let config_dir = get_config_dir()?;

    if TypeId::of::<T>() == TypeId::of::<Sessions>() {
        return Ok(config_dir.join(SESSIONS_FILE));
    }

    if TypeId::of::<T>() == TypeId::of::<Config>() {
        return Ok(config_dir.join(CONFIG_FILE));
    }

    Err(LateriteError {
        message: format!("No config type '{}'", std::any::type_name::<T>()),
    })
}

/// Read and parse a config file
///
/// T: Config struct. The correct config file will be matched
pub fn get_config_content<T: 'static + Any>() -> Result<T, LateriteError>
where
    T: DeserializeOwned,
{
    let config_file = get_config_path_from_struct::<T>()?;
    let config_content_raw = fs::read_to_string(&config_file)?;

    let config_content: T = toml::from_str(&config_content_raw)?;

    return Ok(config_content);
}

/// Write to a config file
///
/// T: Config struct. The correct config file will be matched
/// config: Config data to write to the file
pub fn write_config<T: 'static + Any>(config: T) -> Result<(), LateriteError>
where
    T: DeserializeOwned + Serialize,
{
    let toml_string = toml::to_string(&config)?;
    let config_file = get_config_path_from_struct::<T>()?;

    if let Some(parent) = config_file.parent() {
        fs::create_dir_all(parent)?;
        #[cfg(unix)]
        fs::set_permissions(parent, fs::Permissions::from_mode(0o700))?;
    }

    let mut options = fs::OpenOptions::new();
    options.write(true).create(true).truncate(true);

    #[cfg(unix)]
    options.mode(0o600);

    let write_result = options
        .open(&config_file)
        .and_then(|mut file| file.write_all(toml_string.as_bytes()));

    if let Err(e) = write_result {
        return Err(LateriteError {
            message: format!(
                "Unable to write to config file '{}': {}",
                config_file.display(),
                e
            ),
        });
    }

    // Tighten permissions on pre-existing files as well.
    #[cfg(unix)]
    fs::set_permissions(&config_file, fs::Permissions::from_mode(0o600))?;

    Ok(())
}

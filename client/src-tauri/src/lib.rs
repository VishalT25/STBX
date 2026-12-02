use std::net::{SocketAddr, TcpStream};
use std::process::{Child, Command};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{Manager, RunEvent, WebviewUrl, WebviewWindowBuilder};

struct SidecarState(Mutex<Option<Child>>);

fn is_server_running() -> bool {
  let addr: SocketAddr = "127.0.0.1:3001".parse().unwrap();
  TcpStream::connect_timeout(&addr, Duration::from_millis(120)).is_ok()
}

fn spawn_sidecar_if_needed() -> Option<Child> {
  if is_server_running() {
    return None;
  }

  let exe_path = std::env::current_exe().ok()?;
  let exe_dir = exe_path.parent()?;

  #[cfg(target_os = "windows")]
  let bin_name = "stbx-server.exe";
  #[cfg(not(target_os = "windows"))]
  let bin_name = "stbx-server";

  let sidecar_path = exe_dir.join(bin_name);
  if !sidecar_path.exists() {
    return None;
  }

  let mut cmd = Command::new(&sidecar_path);
  cmd.env("PORT", "3001");

  #[cfg(target_os = "windows")]
  {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;
    cmd.creation_flags(CREATE_NO_WINDOW);
  }

  cmd.spawn().ok()
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
  if !url.starts_with("https://") && !url.starts_with("http://") {
    return Err("Only http:// and https:// URLs are allowed".to_string());
  }

  #[cfg(target_os = "macos")]
  {
    Command::new("open")
      .arg(&url)
      .spawn()
      .map_err(|e| e.to_string())?;
  }

  #[cfg(target_os = "windows")]
  {
    Command::new("cmd")
      .args(["/C", "start", "", &url])
      .spawn()
      .map_err(|e| e.to_string())?;
  }

  #[cfg(all(unix, not(target_os = "macos")))]
  {
    Command::new("xdg-open")
      .arg(&url)
      .spawn()
      .map_err(|e| e.to_string())?;
  }

  Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let app = tauri::Builder::default()
    .manage(SidecarState(Mutex::new(None)))
    .invoke_handler(tauri::generate_handler![open_external_url])
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      if let Some(child) = spawn_sidecar_if_needed() {
        if let Some(state) = app.try_state::<SidecarState>() {
          if let Ok(mut guard) = state.0.lock() {
            *guard = Some(child);
          }
        }
      }

      let mut win_builder = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
        .title("STBX")
        .inner_size(1320.0, 860.0)
        .min_inner_size(960.0, 640.0)
        .resizable(true)
        .fullscreen(false);

      // macOS uses an overlay titlebar with hidden title so traffic lights float over the sidebar/header;
      // Windows and Linux use standard native window decorations so controls never overlap the header.
      #[cfg(target_os = "macos")]
      {
        win_builder = win_builder
          .title_bar_style(tauri::TitleBarStyle::Overlay)
          .hidden_title(true);
      }

      #[cfg(not(target_os = "macos"))]
      {
        win_builder = win_builder.decorations(true);
      }

      win_builder.build()?;
      Ok(())
    })
    .build(tauri::generate_context!())
    .expect("error while building tauri application");

  app.run(|app_handle, event| {
    if let RunEvent::Exit = event {
      if let Some(state) = app_handle.try_state::<SidecarState>() {
        if let Ok(mut guard) = state.0.lock() {
          if let Some(mut child) = guard.take() {
            let _ = child.kill();
            let _ = child.wait();
          }
        }
      }
    }
  });
}

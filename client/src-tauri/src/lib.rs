use tauri::{WebviewUrl, WebviewWindowBuilder};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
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
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}

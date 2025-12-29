use tauri::{AppHandle, Manager};

mod store;
mod commands;

use commands::vault;

// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[tauri::command]
fn start_dragging_orb(app: tauri::AppHandle) -> Result<(), String> {
    let orb = app
        .get_webview_window("orb")
        .ok_or_else(|| "Orb window not found".to_string())?;

    orb.start_dragging().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn toggle_panel(app: tauri::AppHandle) -> Result<bool, String> {
    let panel = app
        .get_webview_window("panel")
        .ok_or_else(|| "Panel window not found".to_string())?;

    let is_visible = panel.is_visible().map_err(|e| e.to_string())?;
    
    if is_visible {
        panel.hide().map_err(|e| e.to_string())?;
        Ok(false)
    } else {
        panel.show().map_err(|e| e.to_string())?;
        let _ = panel.set_focus();
        Ok(true)
    }
}

#[tauri::command]
async fn panel_show_at(app: AppHandle, _x: f64, _y: f64) -> Result<(), String> {
    let panel_window = app
        .get_webview_window("panel")
        .ok_or("Panel window not found".to_string())?;

    panel_window.show().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
async fn panel_hide(app: AppHandle) -> Result<(), String> {
    let panel_window = app
        .get_webview_window("panel")
        .ok_or("Panel window not found".to_string())?;

    panel_window.hide().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn open_feature_window(app: AppHandle, feature: String) -> Result<(), String> {
    let window_label = match feature.as_str() {
        "summary" => "summary",
        "finder" => "finder",
        _ => return Err("Invalid feature".to_string()),
    };

    let window = app
        .get_webview_window(window_label)
        .ok_or_else(|| format!("Window '{}' not found", window_label))?;

    window.show().map_err(|e| e.to_string())?;
    window.set_focus().map_err(|e| e.to_string())?;
    
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            start_dragging_orb,
            toggle_panel,
            panel_show_at,
            panel_hide,
            open_feature_window,
            commands::ui::orb_expand,
            commands::ui::orb_collapse,
            commands::ui::open_summary,
            commands::ui::open_finder,
            commands::cards::cards_seed_demo,
            commands::cards::finder_search,
            commands::cards::card_get,
            commands::cards::card_update,
            commands::vault::vault_select_dir,
            commands::vault::vault_init,
            commands::vault::vault_unlock,
            commands::vault::vault_lock,
            commands::vault::vault_status
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let label = window.label();
                if matches!(label, "panel" | "finder" | "summary") {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .setup(|app| {
            // Initialize database on startup
            let _ = store::init_db(app.handle());
            
            // Initialize vault state and load vault_path from state file
            let vault_state = vault::VaultState::new();
            if let Ok(Some(vault_path)) = vault::load_vault_path(app.handle()) {
                *vault_state.vault_path.lock().unwrap() = Some(vault_path);
            }
            app.manage(vault_state);
            
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

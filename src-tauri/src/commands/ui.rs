use tauri::{AppHandle, Manager};
use tauri::LogicalSize;

#[tauri::command]
pub fn open_summary(app: AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("summary") {
        // 设置窗口尺寸，确保 modal 不被裁切
        w.set_size(LogicalSize::new(720.0, 560.0))
            .map_err(|e| format!("Failed to set window size: {}", e))?;
        w.set_resizable(true)
            .map_err(|e| format!("Failed to set resizable: {}", e))?;
        w.center()
            .map_err(|e| format!("Failed to center window: {}", e))?;
        w.show().map_err(|e| e.to_string())?;
        let _ = w.set_focus();
        return Ok(());
    }
    Err("summary window not found".to_string())
}

#[tauri::command]
pub fn open_finder(app: AppHandle) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("finder") {
        w.show().map_err(|e| e.to_string())?;
        let _ = w.set_focus();
        return Ok(());
    }
    Err("finder window not found".to_string())
}

#[tauri::command]
pub fn orb_expand(app: AppHandle) -> Result<(), String> {
    let w = app.get_webview_window("orb")
        .ok_or("orb window not found".to_string())?;
    // 宽度：48px(浮球) + 6px(gap) + 130px(按钮) + 10px(padding) = 194px，取 220px 更安全
    // 高度：36px(按钮) * 2 + 8px(gap) + padding = 约 90px
    w.set_size(LogicalSize::new(220.0, 90.0))
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn orb_collapse(app: AppHandle) -> Result<(), String> {
    let w = app.get_webview_window("orb")
        .ok_or("orb window not found".to_string())?;
    // 收起时只显示浮球：48px + padding = 约 72px
    w.set_size(LogicalSize::new(72.0, 72.0))
        .map_err(|e| e.to_string())?;
    Ok(())
}


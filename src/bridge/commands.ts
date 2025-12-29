import { invoke } from "@tauri-apps/api/core";

/**
 * Toggle panel visibility
 * @param fromOrb Whether the call is from the orb window
 * @returns Whether the panel is now visible
 */
export async function togglePanel(fromOrb: boolean = false): Promise<boolean> {
  return await invoke<boolean>("toggle_panel", { fromOrb });
}

/**
 * Show panel at specific position
 * @param x X coordinate
 * @param y Y coordinate
 */
export async function panelShowAt(x: number, y: number): Promise<void> {
  return await invoke<void>("panel_show_at", { x, y });
}

/**
 * Hide panel
 */
export async function panelHide(): Promise<void> {
  return await invoke<void>("panel_hide");
}



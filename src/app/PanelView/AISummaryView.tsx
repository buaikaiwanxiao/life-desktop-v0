import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { SetupWizard } from "../Vault/SetupWizard";
import { UnlockView } from "../Vault/UnlockView";
import "./PanelView.css";

interface AISummaryViewProps {
  onBack: () => void;
}

interface VaultStatus {
  hasVaultPath: boolean;
  vaultPath: string | null;
  initialized: boolean;
  unlocked: boolean;
  metaPath: string | null;
  metaExists: boolean;
  inboxExists: boolean;
  snapshotsExists: boolean;
  summariesExists: boolean;
  createdDirs: string[] | null;
}

export function AISummaryView({ onBack }: AISummaryViewProps) {
  const [vaultStatus, setVaultStatus] = useState<VaultStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshStatus = async () => {
    try {
      const result = await invoke<VaultStatus>("vault_status");
      setVaultStatus(result);
    } catch (error) {
      console.error("Failed to get vault status:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  const handleLock = async () => {
    try {
      await invoke("vault_lock");
      await refreshStatus();
    } catch (error) {
      console.error("Failed to lock vault:", error);
    }
  };

  if (loading || !vaultStatus) {
    return (
      <div className="panel-container">
        <div className="panel-header">
          <button className="panel-back-btn" onClick={onBack}>
            ← Back
          </button>
          <h2>AI Summary</h2>
        </div>
        <div className="panel-content">
          <div className="ai-summary-placeholder">
            <p>Loading vault status...</p>
          </div>
        </div>
      </div>
    );
  }

  // 未初始化：显示 Setup Wizard
  if (!vaultStatus.initialized) {
    return <SetupWizard onComplete={refreshStatus} />;
  }

  // 已锁定：显示 Unlock
  if (!vaultStatus.unlocked) {
    return <UnlockView onUnlock={refreshStatus} />;
  }

  // 已解锁：显示 VaultPath + Lock 按钮
  return (
    <div className="panel-container">
      <div className="panel-header">
        <button className="panel-back-btn" onClick={onBack}>
          ← Back
        </button>
        <h2>AI Summary</h2>
      </div>
      
      <div className="panel-content">
        <div className="ai-summary-placeholder">
          <p>Vault 已解锁 ✅</p>
          {vaultStatus.vaultPath && (
            <div style={{ marginTop: "16px", fontSize: "12px", color: "rgba(255,255,255,0.6)" }}>
              <strong>Vault Path:</strong> <code style={{ fontSize: "11px" }}>{vaultStatus.vaultPath}</code>
            </div>
          )}
          <button
            className="panel-main-btn"
            onClick={handleLock}
            style={{ marginTop: "24px" }}
          >
            Lock Vault
          </button>
          <p style={{ marginTop: "24px", fontSize: "14px", color: "rgba(255,255,255,0.7)" }}>
            下一步：MS1 INBOX 监听 → SNAPSHOT
          </p>
        </div>
      </div>
    </div>
  );
}

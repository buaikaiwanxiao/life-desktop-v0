import { useState, useEffect, ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { SetupWizard } from "./SetupWizard";
import { UnlockView } from "./UnlockView";
import "./Vault.css";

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

interface VaultGateProps {
  children: ReactNode;
}

export function VaultGate({ children }: VaultGateProps) {
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshStatus = async () => {
    try {
      const result = await invoke<VaultStatus>("vault_status");
      setStatus(result);
    } catch (error) {
      console.error("Failed to get vault status:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  if (loading || !status) {
    return (
      <div className="vault-container">
        <div className="vault-loading">Loading vault status...</div>
      </div>
    );
  }

  // 未初始化：显示设置向导
  if (!status.initialized) {
    return <SetupWizard onComplete={refreshStatus} />;
  }

  // 未解锁：显示解锁页面
  if (!status.unlocked) {
    return <UnlockView onUnlock={refreshStatus} />;
  }

  // 已解锁：显示功能页面
  return <>{children}</>;
}


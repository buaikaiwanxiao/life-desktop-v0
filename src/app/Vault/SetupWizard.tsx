import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import "./Vault.css";

interface SetupWizardProps {
  onComplete: () => void;
}

interface VaultInitResult {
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

export function SetupWizard({ onComplete }: SetupWizardProps) {
  const [vaultPath, setVaultPath] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [initResult, setInitResult] = useState<VaultInitResult | null>(null);

  const handleSelectDir = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Select Vault Folder",
      });
      
      if (selected) {
        // selected 可能是 string 或 string[]
        const path = Array.isArray(selected) ? selected[0] : selected;
        setVaultPath(path);
        setError("");
      }
    } catch (err: any) {
      setError(err?.message || "Failed to select directory");
    }
  };

  const handleInit = async () => {
    if (!vaultPath.trim()) {
      setError("Please select a vault directory");
      return;
    }

    if (!password) {
      setError("Please enter a password");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // 注意：参数名必须与 Rust 函数参数名一致（vault_path, password）
      const result = await invoke<VaultInitResult>("vault_init", { 
        vault_path: vaultPath.trim(), 
        password 
      });
      setInitResult(result);
    } catch (err: any) {
      setError(err?.message || "Failed to initialize vault");
    } finally {
      setLoading(false);
    }
  };

  // 如果初始化成功，显示结果
  if (initResult) {
    return (
      <div className="vault-container">
        <div className="vault-wizard">
          <h2>Vault Initialized Successfully ✅</h2>
          <div className="vault-success-info">
            <div className="vault-info-item">
              <strong>Created:</strong>
              <code>{initResult.vaultPath}</code>
            </div>
            <div className="vault-info-item">
              <strong>Meta File:</strong>
              <code>{initResult.metaPath}</code>
            </div>
            {initResult.createdDirs && initResult.createdDirs.length > 0 && (
              <div className="vault-info-item">
                <strong>Created Directories:</strong>
                <ul className="vault-dirs-list">
                  {initResult.createdDirs.map((dir, idx) => (
                    <li key={idx}><code>{dir}</code></li>
                  ))}
                </ul>
              </div>
            )}
            <div className="vault-info-item">
              <strong>Status:</strong>
              <div style={{ display: "flex", gap: "12px", marginTop: "8px" }}>
                <span>Meta: {initResult.metaExists ? "✅" : "❌"}</span>
                <span>INBOX: {initResult.inboxExists ? "✅" : "❌"}</span>
                <span>SNAPSHOTS: {initResult.snapshotsExists ? "✅" : "❌"}</span>
                <span>SUMMARIES: {initResult.summariesExists ? "✅" : "❌"}</span>
              </div>
            </div>
            <button
              className="vault-btn-primary"
              onClick={onComplete}
              style={{ marginTop: "24px" }}
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="vault-container">
      <div className="vault-wizard">
        <h2>Vault Setup</h2>
        <p className="vault-description">
          Set up your local vault to securely store your data.
        </p>

        <div className="vault-step">
          <h3>Step 1: Choose Vault Folder</h3>
          <div className="vault-input-group">
            <input
              type="text"
              className="vault-input"
              placeholder="Vault directory path"
              value={vaultPath}
              onChange={(e) => setVaultPath(e.target.value)}
            />
            <button
              className="vault-btn"
              onClick={handleSelectDir}
              disabled={loading}
            >
              Choose Folder
            </button>
          </div>
          {vaultPath && (
            <div className="vault-path-display">
              Selected: <code>{vaultPath}</code>
            </div>
          )}

          <h3 style={{ marginTop: "24px" }}>Step 2: Set Password</h3>
          <div className="vault-input-group">
            <input
              type="password"
              className="vault-input"
              placeholder="Password (min 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="vault-input-group">
            <input
              type="password"
              className="vault-input"
              placeholder="Confirm password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && password && confirmPassword) {
                  handleInit();
                }
              }}
            />
          </div>

          <button
            className="vault-btn-primary"
            onClick={handleInit}
            disabled={loading || !vaultPath.trim() || !password || !confirmPassword}
            style={{ marginTop: "16px", width: "100%" }}
          >
            {loading ? "Creating Vault..." : "Create Vault"}
          </button>
        </div>

        {error && <div className="vault-error">{error}</div>}
      </div>
    </div>
  );
}

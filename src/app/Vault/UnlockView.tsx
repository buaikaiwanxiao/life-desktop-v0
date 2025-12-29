import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./Vault.css";

interface UnlockViewProps {
  onUnlock: () => void;
}

export function UnlockView({ onUnlock }: UnlockViewProps) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleUnlock = async () => {
    if (!password) {
      setError("Please enter your password");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await invoke("vault_unlock", { password });
      onUnlock();
    } catch (err: any) {
      setError(err?.message || "Failed to unlock vault. Invalid password?");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="vault-container">
      <div className="vault-unlock">
        <h2>Unlock Vault</h2>
        <p className="vault-description">
          Enter your password to unlock the vault.
        </p>

        <div className="vault-input-group">
          <input
            type="password"
            className="vault-input"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleUnlock();
              }
            }}
            autoFocus
          />
        </div>

        <button
          className="vault-btn-primary"
          onClick={handleUnlock}
          disabled={loading || !password}
        >
          {loading ? "Unlocking..." : "Unlock"}
        </button>

        {error && <div className="vault-error">{error}</div>}
      </div>
    </div>
  );
}


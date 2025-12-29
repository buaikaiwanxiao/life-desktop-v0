import { useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import "./OrbView.css";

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

// 开发开关：强制显示菜单（用于判断是否被窗口裁切）
const FORCE_MENU = false;

export function OrbView() {
  const [open, setOpen] = useState(false);
  const [vaultReady, setVaultReady] = useState(false);
  const [isVaultSetupOpen, setIsVaultSetupOpen] = useState(false);
  const [vaultSetupStep, setVaultSetupStep] = useState<"folder" | "password">("folder");
  const [selectedVaultPath, setSelectedVaultPath] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [vaultSetupError, setVaultSetupError] = useState("");
  const [vaultSetupLoading, setVaultSetupLoading] = useState(false);
  
  const timer = useRef<number | null>(null);
  const expandedRef = useRef<boolean>(false);
  const vaultSetupRunningRef = useRef(false);
  const vaultCheckedRef = useRef(false);
  const modalWindowExpandedRef = useRef(false);

  const openMenu = async () => {
    // 清除关闭定时器
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    
    // 如果菜单未打开，先扩展窗口，再显示菜单
    if (!open) {
      try {
        await invoke("orb_expand");
      } catch (error) {
        console.error("Failed to expand orb window:", error);
      }
    }
    
    setOpen(true);
  };

  const closeMenu = () => {
    // 启动 180ms 延迟关闭定时器
    if (timer.current) {
      window.clearTimeout(timer.current);
    }
    timer.current = window.setTimeout(async () => {
      setOpen(false);
      // 关闭菜单后收回窗口
      try {
        await invoke("orb_collapse");
      } catch (error) {
        console.error("Failed to collapse orb window:", error);
      }
    }, 180);
  };

  // 确保 Vault 已就绪（只在点击按钮时触发）
  const ensureVaultReady = async (): Promise<boolean> => {
    // 如果已就绪，直接返回
    if (vaultReady) {
      return true;
    }
    
    // 如果正在运行 setup，避免重复弹窗
    if (vaultSetupRunningRef.current || isVaultSetupOpen) {
      return false;
    }
    
    try {
      // 检查 Vault 状态
      const status = await invoke<VaultStatus>("vault_status");
      
      // 如果已初始化且有 vault_path，标记为就绪
      if (status.initialized && status.vaultPath) {
        setVaultReady(true);
        vaultCheckedRef.current = true;
        return true;
      }
      
      // 否则打开 setup modal（不扩展 orb 窗口，因为向导在 summary window 中）
      vaultSetupRunningRef.current = true;
      setIsVaultSetupOpen(true);
      setVaultSetupStep("folder");
      setSelectedVaultPath("");
      setPassword("");
      setConfirmPassword("");
      setVaultSetupError("");
      
      return false; // 返回 false，等待 modal 完成初始化
    } catch (err: any) {
      console.error("Failed to check vault status:", err);
      vaultSetupRunningRef.current = false;
      return false;
    }
  };

  const handleChooseFolder = async () => {
    try {
      setVaultSetupError("");
      const path = await invoke<string>("vault_select_dir");
      if (path) {
        setSelectedVaultPath(path);
        setVaultSetupStep("password");
      }
    } catch (err: any) {
      if (err?.message?.includes("cancelled")) {
        // 用户取消，不显示错误
        return;
      }
      setVaultSetupError(err?.message || "Failed to select vault folder");
    }
  };

  const handleCreateVault = async () => {
    if (!selectedVaultPath) {
      setVaultSetupError("Please select a vault folder");
      return;
    }
    
    if (!password) {
      setVaultSetupError("Please enter a password");
      return;
    }
    
    if (password.length < 6) {
      setVaultSetupError("Password must be at least 6 characters");
      return;
    }
    
    if (password !== confirmPassword) {
      setVaultSetupError("Passwords do not match");
      return;
    }
    
    setVaultSetupLoading(true);
    setVaultSetupError("");
    
    try {
      // 注意：参数名改为 selected_dir（不是 vault_path）
      await invoke("vault_init", {
        selected_dir: selectedVaultPath,
        password: password,
      });
      
      // 验证初始化成功
      const newStatus = await invoke<VaultStatus>("vault_status");
      if (newStatus.initialized) {
        console.log("Vault initialized successfully!");
        setVaultReady(true);
        vaultCheckedRef.current = true;
        handleCloseVaultSetup();
      } else {
        setVaultSetupError("Vault initialization may have failed. Please check the console.");
      }
    } catch (err: any) {
      console.error("Failed to initialize vault:", err);
      // 透传 Rust 返回的具体错误字符串
      const errorMsg = typeof err === 'string' ? err : (err?.message || String(err) || "Failed to initialize vault");
      setVaultSetupError(errorMsg);
    } finally {
      setVaultSetupLoading(false);
    }
  };

  const handleCloseVaultSetup = () => {
    setIsVaultSetupOpen(false);
    setVaultSetupStep("folder");
    setSelectedVaultPath("");
    setPassword("");
    setConfirmPassword("");
    setVaultSetupError("");
    vaultSetupRunningRef.current = false;
    // 不再需要恢复 orb 窗口大小（因为向导在 summary window 中）
  };

  const handleBackToFolder = () => {
    setVaultSetupStep("folder");
    setPassword("");
    setConfirmPassword("");
    setVaultSetupError("");
  };

  const onSummary = async () => {
    const ok = await ensureVaultReady();
    if (!ok) {
      // 如果未初始化，向导 modal 已打开，直接打开 summary window
      await invoke("open_summary");
      return;
    }
    await invoke("open_summary");
    setOpen(false);
  };

  const onFinder = async () => {
    const ok = await ensureVaultReady();
    if (!ok) {
      // 如果未初始化，向导 modal 已打开，直接打开 finder window
      await invoke("open_finder");
      return;
    }
    await invoke("open_finder");
    setOpen(false);
  };

  const shouldShowMenu = FORCE_MENU || open;

  return (
    <>
      <div
        className="orbRoot"
        onMouseEnter={openMenu}
        onMouseLeave={closeMenu}
      style={{ 
        ...(open ? { outline: '1px solid red' } : {})  // debug: hover 时显示红色外框
      } as React.CSSProperties}
      >
        <div className="orbLeft">
          <img src="/logo.jpg" className="orbImg" draggable={false} />
        </div>

        {shouldShowMenu && (
          <div
            className="orbMenu"
            onMouseEnter={openMenu}
            onMouseLeave={closeMenu}
          >
            <button className="orbBtn" onClick={onSummary}>
              AI Summary
            </button>
            <button className="orbBtn" onClick={onFinder}>
              Finder
            </button>
          </div>
        )}
      </div>

      {/* Vault Setup Modal */}
      {isVaultSetupOpen && (
        <div className="vaultModalBackdrop" onClick={handleCloseVaultSetup}>
          <div className="vaultModal" onClick={(e) => e.stopPropagation()}>
            <div className="vaultModalHeader">
              <h2>Vault Setup</h2>
              <button className="vaultModalClose" onClick={handleCloseVaultSetup}>×</button>
            </div>

            <div className="vaultModalContent">
              {vaultSetupStep === "folder" && (
                <div className="vaultSetupStep">
                  <h3>Step 1: Choose Vault Folder</h3>
                  <p className="vaultSetupDescription">
                    Select a directory to store your vault data.
                  </p>
                  <div className="vaultInputGroup">
                    <input
                      type="text"
                      className="vaultInput"
                      placeholder="Vault directory path"
                      value={selectedVaultPath}
                      readOnly
                    />
                    <button
                      className="vaultBtn vaultBtnSecondary"
                      onClick={handleChooseFolder}
                      disabled={vaultSetupLoading}
                    >
                      Choose Folder
                    </button>
                  </div>
                  {selectedVaultPath && (
                    <div className="vaultPathDisplay">
                      <strong>Selected:</strong>
                      <code>{selectedVaultPath}</code>
                    </div>
                  )}
                  {selectedVaultPath && (
                    <button
                      className="vaultBtn vaultBtnPrimary"
                      onClick={() => setVaultSetupStep("password")}
                      style={{ marginTop: "16px", width: "100%" }}
                    >
                      Next: Set Password
                    </button>
                  )}
                </div>
              )}

              {vaultSetupStep === "password" && (
                <div className="vaultSetupStep">
                  <h3>Step 2: Set Password</h3>
                  <p className="vaultSetupDescription">
                    Enter a password to secure your vault (min 6 characters).
                  </p>
                  
                  <div className="vaultInputGroup">
                    <input
                      type={showPassword ? "text" : "password"}
                      className="vaultInput"
                      placeholder="Password (min 6 characters)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={vaultSetupLoading}
                    />
                    <button
                      type="button"
                      className="vaultPasswordToggle"
                      onClick={() => setShowPassword(!showPassword)}
                      tabIndex={-1}
                    >
                      {showPassword ? "👁️" : "👁️‍🗨️"}
                    </button>
                  </div>

                  <div className="vaultInputGroup" style={{ marginTop: "12px" }}>
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      className="vaultInput"
                      placeholder="Confirm password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && password && confirmPassword && password === confirmPassword) {
                          handleCreateVault();
                        }
                      }}
                      disabled={vaultSetupLoading}
                    />
                    <button
                      type="button"
                      className="vaultPasswordToggle"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      tabIndex={-1}
                    >
                      {showConfirmPassword ? "👁️" : "👁️‍🗨️"}
                    </button>
                  </div>

                  <div className="vaultModalActions">
                    <button
                      className="vaultBtn vaultBtnSecondary"
                      onClick={handleBackToFolder}
                      disabled={vaultSetupLoading}
                    >
                      Back
                    </button>
                    <button
                      className="vaultBtn vaultBtnPrimary"
                      onClick={handleCreateVault}
                      disabled={vaultSetupLoading || !password || !confirmPassword}
                    >
                      {vaultSetupLoading ? "Creating..." : "Create Vault"}
                    </button>
                  </div>
                </div>
              )}

              {vaultSetupError && (
                <div className="vaultError">{vaultSetupError}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

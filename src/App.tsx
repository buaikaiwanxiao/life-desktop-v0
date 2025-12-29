import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { OrbView } from "./app/OrbView/OrbView";
import { PanelView } from "./app/PanelView/PanelView";
import { VaultGate } from "./app/Vault/VaultGate";
import "./App.css";

function App() {
  const [view, setView] = useState<string>("orb");

  useEffect(() => {
    const initView = async () => {
      try {
        const window = getCurrentWindow();
        const label = window.label;
        
        // Determine view based on window label or hash
        const hash = window.location.hash;
        if (label === "orb" || hash === "#/orb" || (!hash && label === "orb")) {
          setView("orb");
        } else if (label === "panel" || hash === "#/panel") {
          setView("panel");
        } else if (label === "summary" || hash === "#/summary") {
          setView("summary");
        } else if (label === "finder" || hash === "#/finder") {
          setView("finder");
        } else {
          setView("orb");
        }
      } catch (error) {
        console.error("Failed to get window label:", error);
        // Fallback to hash
        const hash = window.location.hash || "#/orb";
        if (hash === "#/orb") {
          setView("orb");
        } else if (hash === "#/panel") {
          setView("panel");
        } else if (hash === "#/summary") {
          setView("summary");
        } else if (hash === "#/finder") {
          setView("finder");
        }
      }
    };

    initView();

    // Listen to hash changes
    const handleHashChange = () => {
      const hash = window.location.hash || "#/orb";
      if (hash === "#/orb") {
        setView("orb");
      } else if (hash === "#/panel") {
        setView("panel");
      } else if (hash === "#/summary") {
        setView("summary");
      } else if (hash === "#/finder") {
        setView("finder");
      }
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  if (view === "orb") {
    return <OrbView />;
  }

  if (view === "panel") {
    return <PanelView />;
  }

  if (view === "summary") {
    return (
      <VaultGate>
        <div style={{ padding: "40px", textAlign: "center", fontSize: "18px", color: "#333", background: "rgba(30, 30, 30, 0.95)", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <p style={{ color: "#fff", fontSize: "20px", marginBottom: "16px" }}>Vault 已解锁 ✅</p>
          <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "14px" }}>下一步：MS1 INBOX 监听 → SNAPSHOT</p>
        </div>
      </VaultGate>
    );
  }

  if (view === "finder") {
    return (
      <VaultGate>
        <div style={{ padding: "40px", textAlign: "center", fontSize: "18px", color: "#333", background: "rgba(30, 30, 30, 0.95)", minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <p style={{ color: "#fff", fontSize: "20px", marginBottom: "16px" }}>Vault 已解锁 ✅</p>
          <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "14px" }}>下一步：MS1 INBOX 监听 → SNAPSHOT</p>
        </div>
      </VaultGate>
    );
  }

  return <div>Unknown view: {view}</div>;
}

export default App;

import { useState } from "react";
import { FinderView } from "./FinderView";
import { AISummaryView } from "./AISummaryView";
import "./PanelView.css";

type PanelViewMode = "main" | "finder" | "ai-summary";

export function PanelView() {
  const [mode, setMode] = useState<PanelViewMode>("main");

  if (mode === "finder") {
    return <FinderView onBack={() => setMode("main")} />;
  }

  if (mode === "ai-summary") {
    return <AISummaryView onBack={() => setMode("main")} />;
  }

  return (
    <div className="panel-container">
      <div className="panel-header">
        <h2>Life</h2>
      </div>
      
      <div className="panel-content">
        <div className="panel-main-buttons">
          <button
            className="panel-main-btn"
            onClick={() => setMode("ai-summary")}
          >
            AI Summary
          </button>
          <button
            className="panel-main-btn"
            onClick={() => setMode("finder")}
          >
            Finder
          </button>
        </div>
      </div>
    </div>
  );
}

import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { FinderSearchResult } from "../Finder/finderTypes";
import { VaultGate } from "../Vault/VaultGate";
import "./PanelView.css";

interface FinderViewProps {
  onBack: () => void;
}

function FinderContent({ onBack }: FinderViewProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<FinderSearchResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSearch = async () => {
    if (!query.trim()) {
      setResults(null);
      return;
    }

    setIsLoading(true);
    try {
      const result = await invoke<FinderSearchResult>("finder_search", { query });
      setResults(result);
    } catch (error) {
      console.error("Search failed:", error);
      alert("Search failed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="panel-container">
      <div className="panel-header">
        <button className="panel-back-btn" onClick={onBack}>
          ← Back
        </button>
        <h2>Finder</h2>
      </div>
      
      <div className="panel-content">
        <div className="finder-search-section">
          <input
            type="text"
            className="finder-input"
            placeholder="Search cards..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                handleSearch();
              }
            }}
          />
          <button
            className="finder-search-btn"
            onClick={handleSearch}
            disabled={isLoading}
          >
            {isLoading ? "Searching..." : "Search"}
          </button>
        </div>

        {results && (
          <div className="finder-results-section">
            {results.top3.length > 0 && (
              <div className="finder-results-group">
                <h3>Top 3 Results</h3>
                {results.top3.map((hit) => (
                  <div key={hit.card.id} className="finder-result-card">
                    <div className="finder-result-title">{hit.card.title}</div>
                    <div className="finder-result-summary">{hit.card.summary}</div>
                    {hit.evidence && (
                      <div className="finder-result-evidence">
                        {hit.evidence}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {results.others.length > 0 && (
              <div className="finder-results-group">
                <h3>Other Results ({results.others.length})</h3>
                {results.others.map((hit) => (
                  <div key={hit.card.id} className="finder-result-card">
                    <div className="finder-result-title">{hit.card.title}</div>
                    <div className="finder-result-summary">{hit.card.summary}</div>
                  </div>
                ))}
              </div>
            )}

            {results.top3.length === 0 && results.others.length === 0 && (
              <div className="finder-no-results">No results found</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function FinderView(props: FinderViewProps) {
  return (
    <VaultGate>
      <FinderContent {...props} />
    </VaultGate>
  );
}


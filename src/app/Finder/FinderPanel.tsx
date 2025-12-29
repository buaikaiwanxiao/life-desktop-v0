import { useState } from "react";
import { seedDemoCards, finderSearch, cardGet } from "./finderApi";
import type { CardHit, Card } from "./finderTypes";
import "./finder.css";

export function FinderPanel() {
  const [query, setQuery] = useState("");
  const [top3, setTop3] = useState<CardHit[]>([]);
  const [others, setOthers] = useState<CardHit[]>([]);
  const [selectedCard, setSelectedCard] = useState<Card | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  const handleSeed = async () => {
    setIsSeeding(true);
    try {
      await seedDemoCards();
      alert("Demo cards seeded successfully!");
    } catch (error) {
      console.error("Failed to seed cards:", error);
      alert("Failed to seed cards");
    } finally {
      setIsSeeding(false);
    }
  };

  const handleSearch = async () => {
    if (!query.trim()) {
      setTop3([]);
      setOthers([]);
      return;
    }

    setIsLoading(true);
    try {
      const result = await finderSearch(query);
      setTop3(result.top3);
      setOthers(result.others);
    } catch (error) {
      console.error("Search failed:", error);
      alert("Search failed");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCardClick = async (cardId: string) => {
    try {
      const card = await cardGet(cardId);
      setSelectedCard(card);
    } catch (error) {
      console.error("Failed to get card:", error);
      alert("Failed to load card details");
    }
  };

  const handleCloseDetail = () => {
    setSelectedCard(null);
  };

  return (
    <div className="finder-panel">
      <div className="finder-header">
        <h3>Finder</h3>
        <button
          className="finder-seed-btn"
          onClick={handleSeed}
          disabled={isSeeding}
        >
          {isSeeding ? "Seeding..." : "Seed Demo Cards"}
        </button>
      </div>

      <div className="finder-search">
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

      {top3.length > 0 && (
        <div className="finder-results">
          <div className="finder-section">
            <h4>Top 3 Results</h4>
            {top3.map((hit) => (
              <div
                key={hit.card.id}
                className="finder-card"
                onClick={() => handleCardClick(hit.card.id)}
              >
                <div className="finder-card-title">{hit.card.title}</div>
                <div className="finder-card-summary">{hit.card.summary}</div>
                {hit.evidence && (
                  <div className="finder-card-evidence">
                    <strong>Match:</strong> {hit.evidence}
                  </div>
                )}
                <div className="finder-card-tags">
                  {hit.card.tags.map((tag) => (
                    <span key={tag} className="finder-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {others.length > 0 && (
            <div className="finder-section">
              <h4>Other Results ({others.length})</h4>
              {others.map((hit) => (
                <div
                  key={hit.card.id}
                  className="finder-card"
                  onClick={() => handleCardClick(hit.card.id)}
                >
                  <div className="finder-card-title">{hit.card.title}</div>
                  <div className="finder-card-summary">{hit.card.summary}</div>
                  {hit.evidence && (
                    <div className="finder-card-evidence">
                      <strong>Match:</strong> {hit.evidence}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedCard && (
        <div className="finder-detail-overlay" onClick={handleCloseDetail}>
          <div className="finder-detail" onClick={(e) => e.stopPropagation()}>
            <div className="finder-detail-header">
              <h2>{selectedCard.title}</h2>
              <button className="finder-close-btn" onClick={handleCloseDetail}>
                ×
              </button>
            </div>
            <div className="finder-detail-content">
              <div className="finder-detail-meta">
                <span className="finder-detail-type">{selectedCard.cardType}</span>
                <span className="finder-detail-date">
                  {new Date(selectedCard.updatedAt).toLocaleDateString()}
                </span>
              </div>
              <div className="finder-detail-summary">
                <strong>Summary:</strong> {selectedCard.summary}
              </div>
              <div className="finder-detail-body">{selectedCard.body}</div>
              {selectedCard.tags.length > 0 && (
                <div className="finder-detail-tags">
                  {selectedCard.tags.map((tag) => (
                    <span key={tag} className="finder-tag">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
              {selectedCard.sourcePath && (
                <div className="finder-detail-source">
                  <strong>Source:</strong> {selectedCard.sourcePath}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


export type CardType = 'protocol' | 'results' | 'troubleshooting';

export interface Card {
  id: string;
  cardType: CardType;
  title: string;
  summary: string;
  body: string;
  tags: string[];
  sourcePath?: string;
  updatedAt: string;
}

export interface CardHit {
  card: Card;
  evidence: string; // snippet showing where query matched
}

export interface FinderSearchResult {
  top3: CardHit[];
  others: CardHit[];
}


import { invoke } from "@tauri-apps/api/core";
import type { FinderSearchResult, Card } from "./finderTypes";

export async function seedDemoCards(): Promise<void> {
  return await invoke<void>("cards_seed_demo");
}

export async function finderSearch(query: string): Promise<FinderSearchResult> {
  return await invoke<FinderSearchResult>("finder_search", { query });
}

export async function cardGet(id: string): Promise<Card> {
  return await invoke<Card>("card_get", { id });
}

export async function cardUpdate(id: string, patch: Partial<Card>): Promise<void> {
  return await invoke<void>("card_update", { id, patch });
}


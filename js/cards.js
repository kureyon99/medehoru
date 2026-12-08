import { readSaved, writeSaved } from './settings.js';

export async function loadCards() {
  const response = await fetch('./data/cards.json');
  if (!response.ok) throw new Error('カードを読み込めませんでした。');
  const { groups } = await response.json();
  return groups;
}

export function arrangeCards(groups, edits) {
  const custom = Array.isArray(edits.custom) ? edits.custom : [];
  const hidden = edits.hidden && typeof edits.hidden === 'object' ? edits.hidden : {};
  const orders = edits.orders && typeof edits.orders === 'object' ? edits.orders : {};
  const display = groups.map((group) => {
    const base = [...group.cards, ...custom.filter((card) => card.group === group.id)];
    const byId = new Map(base.map((card) => [card.id, card]));
    const order = Array.isArray(orders[group.id]) ? orders[group.id] : [];
    const cards = [...new Set([...order, ...byId.keys()])]
      .filter((id) => byId.has(id))
      .map((id) => ({ ...byId.get(id), hidden: hidden[id] === true }));
    return { ...group, cards };
  });
  return { groups: display, edits: { custom, hidden, orders } };
}

export async function getCardGroups() {
  return arrangeCards(await loadCards(), readSaved('cards', {}));
}

export function saveCardEdits(edits) {
  return writeSaved('cards', edits);
}

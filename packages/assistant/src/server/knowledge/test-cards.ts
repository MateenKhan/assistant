import type { KnowledgeCard } from './card';

function card(id: string, title: string, summary: string, keywords: string[], step: string): KnowledgeCard {
  return {
    id,
    title,
    summary,
    keywords,
    steps: { desktop: [{ text: step, testId: `${id}-button` }], phone: [{ text: step }] },
  };
}

export const TEST_CARDS: KnowledgeCard[] = [
  card('add-shelf', 'Add a shelf', 'Put a new shelf inside a cupboard', ['shelf', 'add'], 'Press the plus button on the shelf row'),
  card('change-colour', 'Change the colour', 'Pick a new finish for the doors', ['colour', 'finish', 'paint'], 'Open the swatch list and choose a finish'),
  card('export-design', 'Export a design', 'Save the design as a file', ['export', 'save', 'file'], 'Press export and pick a folder'),
];

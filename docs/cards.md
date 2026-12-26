# Cards under an answer

This page is for version 0.5.0 or later.

A card shows a product with its picture and price, a guide with its steps, a warning, or a change that waits for a yes. It is an add-on: an app that does not import it loads none of its code.

A card is plain JSON. Only `id` and `title` are needed:

```json
{
  "id": "sliding-wardrobe",
  "kind": "product",
  "title": { "key": "wardrobe.title" },
  "picture": { "src": "/pictures/wardrobe.webp", "alt": "A wardrobe with a mirror door" },
  "price": { "amount": 48500, "currency": "INR", "was": 54000 },
  "facts": [{ "label": "Width", "value": "72 in" }],
  "link": "/wardrobes/sliding",
  "actions": [{ "id": "place", "label": "Place in my room", "icon": "plus", "main": true }]
}
```

The other fields are `tone` (`plain`, `good`, `waiting`, `danger`), `tag`, `trail`, `text`, `note`, `changes` (a value before and after), `steps` (one list, or one for a desktop and one for a phone) and `data` for your own use. `CARD_SCHEMA` is the JSON schema, and `checkCards(cards)` says in words what is wrong with a card, for your own tests. A broken card is left out and never breaks the chat. Links and pictures open only safe addresses.

**The search picks the cards.** Put a card on a knowledge entry and switch the cards on. The search by meaning that finds the entries for an answer also brings their cards, so a card costs no extra model call and no tokens, and nothing of a card is sent to the model:

```ts
import { createChatHandler, howToCard, type KnowledgeEntry } from '@jugaaadi/assistant/server';

const entries: KnowledgeEntry[] = [
  { id: 'sliding', kind: 'product', title: 'Sliding wardrobe', text: 'Saves floor space in a small bedroom.', answerCard: wardrobeCard },
];

createChatHandler({ chain, grounding: { search, embedder, appName: 'My App', answerCards: { max: 3 } } });
```

`answerCards.of` makes a card from an entry in your own way: `of: (entry) => entry.answerCard ?? howToCard(entry)` also turns each how-to guide into a card. `createGroundingHandler` takes the same option, so a person with their own key, or with no key at all, gets the cards too. With `withoutKey: 'cards'` they take the place of the plain text card.

## Cards the AI makes

From version 0.6.0 the AI can make a card itself, such as steps to follow, facts, options side by side or a warning. Switch it on where the model is called:

```ts
createChatHandler({ chain, makeCards: { max: 3, when: 'Make a card for each product you suggest.' } });
createOwnKeyTransport(models, { ground, makeCards: true });
```

- **What the AI writes:** the title, text, facts, steps, a warning colour, and up to three questions, which become buttons that ask them.
- **What it can never set:** the price, the picture and the address of a card. For a card about one of your pages, the library adds them from the `answerCard` and the `link` of that page. Whatever the AI puts there itself is dropped. It is also told to name no price in its words.
- **With the cards of the search:** the cards of the AI stand first. A card about the same page is shown once.
- **Cost:** no extra model call. The rules and the tool add about 400 tokens to a question, and a card counts as part of the answer, so raise `grounding.settings.maxOutputTokens` (600) if cards are cut off.
- **Saved answers:** an answer with such cards is not kept by `repeatAnswers`.

## Drawing them

**Draw them** in the message list, or anywhere else inside a `ThemeScope`:

```tsx
import { CardList } from '@jugaaadi/assistant/cards';

<MessageList
  messages={toListMessages(view)}
  onAsk={view.ask}
  renderCards={(message) => (
    <CardList cards={message.cards} settings={{ layout: 'grid' }} onAsk={view.ask} onPress={press} />
  )}
/>
```

Copy `cards` from each panel message to the list message. An app with its own message view finds them on `view.messages`.

- **Buttons:** `ask` asks a question in the chat and `link` opens an address. Any other button calls `onPress(card, action)`. What it returns is shown on the card: `{ text, tone, actions, choices }`, so a confirm button can turn into Undo, or a card can ask which one is meant. While a promise is open, one press counts.
- **Settings** (`CARD_DEFAULTS`), all JSON: `layout` (`list` or `grid`), `parts` (which parts show, and in which order), `maxShown`, `steps` (`folded` or `open`), `linksOpen`, `locale` for prices, such as `en-IN` for ₹1,25,000 (without it, the language of the first file).
- **Your own kind of card:** `kinds={{ product: MyProductCard }}` draws cards with that `kind` your way.
- **Languages:** a text is a plain string or `{ "key": "...", "values": {} }`, which names a string in a language file: `{ "version": 1, "language": "hi", "strings": { "wardrobe.title": "..." } }`. Inside the panel the cards use the languages of the panel; anywhere else, give `languages` to `CardList`. See [any language](languages.md).
- **Kept chats:** the cards of an answer are saved and exported with it.

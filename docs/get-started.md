# Add Assistant to your website

[Try chat in Zelva](https://zelva.jugaaadi.com/design?chat=1) · [Practice with sample data](https://zelva.jugaaadi.com/assistant-setup/)

We built Assistant so someone designing a room could ask a question or make a change without leaving the designer. Your site can use the same library for its own pages and actions. Start with one question and one action.

## 1. Choose who writes replies

[Search all settings](https://assistant.jugaaadi.com/settings/) or [see how a device fingerprint works](https://assistant.jugaaadi.com/settings/#device).

To give guests a one-time allowance, you can opt in to device recognition. Zelva uses a saved browser ID and a hash of device details paired with the public IP. A browser cannot read the MAC address. This is a best guess, so use your server to check eligibility.

Try the walkthrough first. It saves a sample choice in your browser. It never needs a key.

To configure free-tier models, open the [provider playground](https://assistant.jugaaadi.com/providers.html).

1. Choose **Free & trials** or **Paid API**. Open a provider and follow **Get key**.
2. Paste your key into that provider’s field. Select **Retrieve details** to find available models where supported.
3. Pick a model. Check its price, limits and data terms before allowing requests. **Test key** sends a real request.
4. Select **Save**. Drag the provider into your preferred order and send a short prompt.

Repeat for a backup. Leave the free-tier filter on to skip trials and development accounts. When a provider reaches its limit before replying, Assistant tries the next eligible provider in your order. The same prompt may go to both. The Paid API list stays separate. Check your provider’s spending limits to avoid charges.

Saved keys are encrypted in this browser. The playground sends each key directly to its provider. Zelva and Jugaaadi servers do not receive it. To serve visitors, [set up your server](provider-routing.md#shared-server) or [let visitors connect their own keys](provider-routing.md#device-setup).

## 2. Start with a public page

Suppose visitors often ask how to add a shelf. Write a short public help page with the steps. Your app or build process should turn that page into an entry like this one.

```js
const entries = [{
  id: 'add-shelf',
  kind: 'how-to',
  title: 'How do I add a shelf?',
  text: 'Select the wardrobe, open Shelves and choose Add shelf.',
  keywords: ['shelf', 'shelves'],
  link: '/help/shelves'
}];
```

Replace the example link with a working public URL on your site. Give each answer a stable ID. Include only information every intended reader may see. The library reads the entries you provide. Publishing a page by itself does not import it.

## 3. Make the page searchable

For a first version, match words. Run this on your Node server after defining the entries above.

```js
import { createKnowledgeSearch } from '@jugaaadi/assistant/server';

const search = createKnowledgeSearch({ entries });
const result = await search.search('add a shelf');
console.log(result.matches.map(match => match.entry.title));
```

You should see the title of the shelf page. You can return that saved answer directly for common questions.

### Find similar meanings across languages

An embedding model converts text into numbers. Your app stores them alongside each page ID. Later the model converts a visitor’s question into numbers so search can find pages with a similar meaning.

Zelva uses [Microsoft Harrier 0.6B](https://huggingface.co/microsoft/harrier-oss-v1-0.6b). You can use this pretrained model without training one yourself.

1. Choose a compatible embedding service. Your website owns its database.
2. Set `EMBEDDINGS_BASE_URL` on the server to the gateway address without `/v1/embeddings`. Put a dedicated client key in `EMBEDDINGS_API_KEY`. Keep both out of browser code.
3. Choose a database. For one server, use a persistent SQLite file. For shared storage, use PostgreSQL with the vector extension available. Keep each site’s collection separate.
4. Use the same model for public pages and questions. Send the full list of entries on each refresh. Start one sync per collection on the server, outside the request handler.

Here is a SQLite example using Node 24 and the same `entries` array. Use this **instead of** the word-only example when you want both kinds of search.

```js
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  createHttpEmbedder, createKnowledgeSearch, HARRIER_QUERY_PROMPT,
  sqliteVectors, startKnowledgeSync
} from '@jugaaadi/assistant/server';

const db = new DatabaseSync('assistant.sqlite');
const embedder = createHttpEmbedder({
  baseUrlName: 'EMBEDDINGS_BASE_URL',
  apiKeyName: 'EMBEDDINGS_API_KEY',
  model: 'microsoft/harrier-oss-v1-0.6b',
  queryPrefix: HARRIER_QUERY_PROMPT
});
const documents = entries.map(({ id, title, keywords, text }) => ({
  id, text: [title, ...(keywords ?? []), text].join('\n')
}));
const store = sqliteVectors(db, documents, (text, model) =>
  createHash('sha256').update(text + '\n' + model, 'utf8').digest('hex')
);
const sync = startKnowledgeSync({ entries: documents, embedder, store });
const search = createKnowledgeSearch({ entries, vectors: sync.vectors(), embedder });
const grounding = { appName: 'My shop', search, embedder };
```

Pass `grounding` alongside your model chain in [createChatHandler](connect.md#the-server). Check `sync.status()` on the server. When ready, the state is `done` and `embedded` equals `total`. Search can use words while the database fills. If the state is `waiting`, check the gateway address, key and availability. On shutdown, stop the sync before closing the database.

For PostgreSQL, use `createPgVectorStore` from the same server package in place of the SQLite store. Pass your existing database connection pool as shown below. The database needs permission to create the vector extension and table, or an administrator can prepare them.

```js
const store = createPgVectorStore({
  query: (sql, params) => pool.query(sql, params),
  table: 'shop_help_vectors'
});
```

When you edit public pages, rebuild the entries and restart the sync with the updated collection. Unchanged entries can reuse their saved numbers. Keep the database on persistent storage across deployments.

## 4. Let visitors chat in their language

Someone can ask “मैं शेल्फ़ कैसे जोड़ूँ?” even when the public page is in English. Multilingual search can find the page and a compatible chat model can explain the steps in Hindi. Returning the saved text directly keeps its original language.

Add [language files](languages.md) for buttons and notices. English and Hindi are included. Register phrases in each language for local commands. For instance, “Make it blue” and “इसे नीला कर दो” can point to the same action. Ask a fluent speaker to review important wording.

## 5. Connect a safe action

Start with a reversible change. Your website tells Assistant what is selected, which operations are allowed and how to apply them. Keep “How do I change the colour?” as a question. For “Make it blue”, validate the target, show the proposed change and call your existing edit function only after the required approval.

Use [local command settings](integration.md#configuring-local-action-inputs) to correct common spelling mistakes and protect measurements and names. Configure [approval rules](integration.md#action-approvals) separately. Require explicit confirmation for destructive changes. Check permissions again when the change is applied.

### Use your website’s own screens

A visitor asks to export a file. Call the same access check your export button uses. If the visitor needs an account, open your sign-up or sign-in screen. If export is paid, show your upgrade screen. Otherwise, show any required approval and run the export. Recheck access on the server before acting. Signing in or buying a plan should never silently approve an earlier request.

- **Sign in.** Pass your existing sign-in function to `AssistantPanel` as `onSignIn` for sign-in notices.
- **Links and buttons.** Add an [answer card](cards.md) with a link to a public page. Connect its other actions through `onPress` to the same functions your website uses.
- **Show me.** Map a known action to a control in your interface. Open its panel, scroll to the control and highlight it. Leave the click to the visitor.
- **Photos and clips.** Enable the [file types](connect.md#files) you need and choose a model that can read them. Local playback alone does not send a video for analysis. Video analysis needs the visitor’s own key and a supported video type.

## 6. Follow the whole request

In the [walkthrough](https://zelva.jugaaadi.com/assistant-setup/), try the following examples. All replies there are samples.

| Ask | What to look for |
| --- | --- |
| Make it bleu | Local spelling correction, a proposal and an option to cancel |
| How do I add a shelf? | A saved answer from the public help page |
| मैं शेल्फ़ कैसे जोड़ूँ? | The same public page and a reply in Hindi |
| Suggest a colour | A model suggestion that leaves the design alone |

This is one possible order. You can recognise local commands first, then search, then ask a chat model when needed. The library also supports asking a model to interpret a question before search. Your website decides which services to enable and when to ask for clarification.

## Improve an answer

Find the public page the visitor should have received. Is it current? Does it answer that question? Improve the wording, refresh the entries and ask again.

If the wrong page wins, review the search settings. Assistant can combine keyword matches and similar meanings. By default it keeps up to three results, uses a minimum similarity of 0.35 for meaning and filters weaker matches relative to the strongest one. A keyword match can still contribute. The score does not measure whether a statement is true.

If search found the right page, compare the same question with a different chat model or clearer instructions. If a local command failed, check the registered phrases and protected words. Change one thing at a time.

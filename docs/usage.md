# Guest credits

[Search settings](https://assistant.jugaaadi.com/settings/) · [Choose a model](https://assistant.jugaaadi.com/providers.html)

## Devices

Turn this on only if your site needs it. Explain it to visitors and collect consent where required. With fingerprinting off, the optional browser ID alone identifies a browser profile. With both off, no headers are sent.

Zelva stores a random browser ID. It also hashes screen dimensions, colour depth, CPU thread count, touch support, time zone and OS family. The server combines that hash with the public IP. Browsers do not reveal MAC addresses. Shared devices, changes and cleared storage can cause mismatches.

```ts
import { createVisitor, createVisitorReader } from '@jugaaadi/assistant/usage'

const options = { enabled: true, fingerprint: true, storageKey: 'site-visitor' }
const visitor = createVisitor(options)
// Use visitor.headers with createServerTransport for your own origin only.
const reader = createVisitorReader(options)
// On the server, pass the request headers to reader.deviceTagOf.
// reader.deviceFrom(tag, trustedAddress) returns the two identifiers and network.
```

You can change `browserHeader` and `deviceHeader` on both sides. Only trust addresses set by your server or trusted proxy. Browser hints are untrusted. Keep authentication, network limits and the ledger on the server.

## Set a budget

Use your own prices and exchange rate. These are sample numbers. Recalculate the estimate when your model changes. Keep the balance in money on the server and send only credits to the chat.

```ts
import { estimateAllowance, grantOnce, priceUsage } from '@jugaaadi/assistant/usage'

const pricing = {
  rates: [{ provider: 'example', model: 'small', inputUsdPerMillion: 0.1, outputUsdPerMillion: 0.5 }],
  currencies: { USD: 1, INR: 86 }, inputSharePercent: 90, tokensPerCredit: 2
}
const selected = { provider: 'example', model: 'small', currency: 'INR' }
const { credits } = estimateAllowance(pricing, selected, 1)
const spent = priceUsage(pricing, selected, { inputTokens: 900, outputTokens: 100 })
```

## Give a bonus once

Your server chooses the condition. Use a stable scope such as a device or verified account ID. Enforce a unique pair of app ID and grant reference in your database. Return true only when the insert succeeds.

```ts
await grantOnce({ id: 'welcome', amount: 1, when: () => true }, {}, deviceId, insertUnique)
await grantOnce({ id: 'signup', amount: 1, when: (user) => user.verified }, account, account.id, insertUnique)
```

Use a server gate to check funds before each model call. Reserve the maximum cost before calling if you require a strict cap. Settle the actual cost once per request. Local commands have no model charge.

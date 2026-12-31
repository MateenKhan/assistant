# The design of Jugaaadi Assistant

A clickable design of the coming ready app: an open-source AI workspace in a chat. You can use it in Mobile, Tablet and PC size.

![The design in PC size: the task board with a live log below it](design.png)

**This is a design, not the finished app.** All names, numbers and prices are examples. No AI is called, nothing is sent, and the sign-in page does not let you type. It is not part of the npm package, and its pages do not follow the rules for library code.

[Six illustrated chat designs](PLAN.md#future-chat-features) · [Done in the library](PLAN.md#done-in-the-library) · [Browse library features](https://assistant.jugaaadi.com/#features) · [Try future screens](https://assistant.jugaaadi.com/#previews) · [See what remains](PLAN.md#future-workspace-features)

## Open it

Download the repository and open `design/index.html` in a browser. Nothing has to be installed or built. It needs the internet, for React and the fonts.

- **Mobile, Tablet, PC** at the top change the size.
- **Screens** opens any screen directly.
- Or write in the chat, such as "Show me the board", or press **+** to see everything you can open.

## What is inside

| File | What it is |
| --- | --- |
| `index.html` | The frame with the size buttons |
| `app.html`, `css/`, `js/` | The design itself, in plain files |
| `previews/` | Full-size chat design images |
| [`PLAN.md`](PLAN.md) | What the app will do, and in which step |

React and React DOM 18.3.1 (MIT) load from jsDelivr. `lib/htm.js` is htm 3.1.1 (Apache 2.0), unchanged; its licence is in `licences/`. Names and logos of other companies belong to them, and none of them has approved this design.

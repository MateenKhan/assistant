# Plan

This is the plan for Jugaaadi Assistant. It can change. Nothing here is a promise or a date.

[Six new chat designs](#future-chat-features) · [Done in the library](#done-in-the-library) · [Workspace plans](#future-workspace-features)

## In short

Assistant becomes an open-source AI workspace in a chat, with free and paid levels. You give one big task, a lead AI splits it, sub AIs do the parts, and you approve the result.

Every feature is its own add-on. Each one opens beside the chat, and the chat can operate it.

It comes in two forms from the same code:

- **Library:** any React app can add the chat. It works with the person's own API keys or with the app's server.
- **Ready app:** a person starts it on their own computer with one command. It can also use their paid plans, such as ChatGPT.

Paid plans work only in the ready app. The sign-in must stay on the person's own computer, so a public website cannot use it.

The first screen is only an empty chat with a greeting for the time of day. Everything else opens from the chat when you ask for it or type a slash: the running project with inspect, the task board, the workflow you draw yourself, live logs, files, database and git.

## Free and paid

All code is open source. People pay only for the parts that run on our servers.

| What a person gets | Without sign-in | Free account | Pro |
| --- | --- | --- | --- |
| Chat with their own AI key or plan | Yes | Yes | Yes |
| Files, code editor and inspect | Yes | Yes | Yes |
| Templates | 3 starters | All starters | Premium too |
| Swarm: many AIs on one job | No | 3 AIs | Up to 10 AIs |
| GitHub, and chats on every device | No | Yes | Yes |
| Work goes on when the computer is off | No | No | Yes |
| AI credits, so no key is needed | No | No | Yes |
| Share with a team | No | No | Yes |
| Price each month | ₹0 | ₹0 | Not decided |

- **Sign-in:** the Jugaaadi login, with Google, email and password, or a code on the mobile. It also has "Forgot password?" and "Create an account". One login works in every Jugaaadi app.
- **Payments:** the Jugaaadi platform already takes UPI, cards and net banking, and adds GST.
- **Why charge for server work:** open code can be changed by anyone, so a lock on a feature inside it does not hold. Work on our servers can be measured and paid for.
- **Keys:** AI keys and plan logins stay on the person's computer, also with an account.

## Features and their step

The step numbers match the build steps below.

| Feature | Step |
| --- | --- |
| Provider setup and automatic fallback | ✅ Done in the library |
| Choose a provider for each type of workspace task | 1 |
| Ready app: open a folder or import a project | 2 |
| Task list in the chat, which can open as a full board | 3 |
| AI team: roles, rights, questions to you, limits for each task and day | 3 |
| Draw your own steps for the AI team | 3 |
| Logs with colours and search | 3 |
| Context: what each AI knows, search by meaning | 4 |
| Files and code editor | 5 |
| Live preview, inspect, draw on a screenshot | 6 |
| Build from templates, map of the app | 7 |
| Pictures and videos: add, open large and play | ✅ Done in 0.7.0 |
| Cards made by the AI | ✅ Done in 0.7.0 |
| Pictures: create | 8 |
| Git panel, optional Docker box for commands | 9 |
| Tools for the AI (MCP), cost, database screen, alerts, help | 10 |
| Account, chats on every device, Pro | 11 |

Filter [Workspace designs](https://assistant.jugaaadi.com/design/index.html?screen=all) by **Done**, **Preview**, **Partial** or **Pending**. Done means available in the library. Preview and Partial describe the sample workspace.

## Future chat features

**Planned** · These six designs use sample data. Open an image to see it full size.

### Resume interrupted replies

Reconnect after a refresh or a lost connection. Continue the same reply without repeating an approved action.

[![A shipping update resumes at the last saved line after the connection returns.](previews/resume.svg)](previews/resume.svg)

### Conversation branches

Edit a question or try another answer. Switch between versions and keep the messages that followed each one.

[![A launch email splits into two versions, one friendly and one formal.](previews/branches.svg)](previews/branches.svg)

### Live app state

Keep chat and the current selection in sync. Check the latest version before applying a change.

[![A selected task and the chat show the same due date and owner.](previews/sync.svg)](previews/sync.svg)

### Interactive React components

Let AI pick an approved component from your website, such as a calendar or a chart, and fill it with validated data.

[![A booking request displays a date and time picker inside the answer.](previews/components.svg)](previews/components.svg)

### Update existing forms

Preview suggested changes in a form that is already open. Keep unsaved edits and let the user apply or discard the changes.

[![An address form highlights the two proposed fields and preserves a personal note.](previews/forms.svg)](previews/forms.svg)

### AG-UI agent connections

Connect a compatible agent. Show its progress, messages and tool requests, with your usual permission checks.

[![A connected agent searches a catalogue and waits for approval to add items.](previews/ag-ui.svg)](previews/ag-ui.svg)

## Future workspace features

[Try the workspace preview](https://assistant.jugaaadi.com/#previews) or [search all designs](https://assistant.jugaaadi.com/design/index.html?screen=all).

### Done in the library

- ✅ Chat tabs, file drops, media previews and video playback
- ✅ Photo and video questions with a compatible model and key
- ✅ Answer cards, links to public pages, likes and dislikes
- ✅ Local commands, typo correction, change proposals and approval modes
- ✅ Provider setup, fallback and benchmarks

| ✅ Done in the library | Pending in the workspace |
| --- | --- |
| [Provider playground](https://assistant.jugaaadi.com/providers.html) | Connect keys, model selection and troubleshooting to workspace settings |
| [Compare sample answers](https://assistant.jugaaadi.com/compare) | Send a question to two models and keep a favourite |
| [Voice chat](https://assistant.jugaaadi.com/voice) | Show live microphone levels and transcripts |
| [Video editor](https://assistant.jugaaadi.com/video-editor) | Open a clip from a conversation |

### Sample screens only

| Idea | Still to build | Step |
| --- | --- | --- |
| Offline and limits | Save drafts and show when requests can resume | 2 |
| Report a problem | Send a screenshot with optional logs after consent | 10 |
| Pro billing | Support UPI, cards, GST invoices, failed payments and cancellation | 11 |
| Team sharing | Invite members, edit permissions and remove access | 11 |
| Your data | Download data, delete accounts and review privacy terms | 11 |

## Three ways to connect an AI

A person can mix all three ways in one chat: a paid plan, their own key, or the app's server.

### Paid plans

ChatGPT and Claude plans can both work, but in different ways. ChatGPT has a sign-in for open-source apps. For Claude, our app runs the original Claude Code, and the person signs in there.

| Plan | Can we use it? | What the company says | What we do |
| --- | --- | --- | --- |
| ChatGPT | Yes, in preview | Open-source apps that run on the person's computer [may ask to use the ChatGPT plan](https://developers.openai.com/siwc/token-sharing-open-source) | Build first, with OpenAI's own sign-in page |
| GitHub Copilot | Yes, one check left | Its [official kit uses the person's Copilot plan](https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/authenticate) | Build second, after reading the product terms |
| Claude | Yes, with conditions | Other apps [may not offer Claude login or keep its login tokens](https://code.claude.com/docs/en/legal-and-compliance). A product may run the unmodified Claude Code when each person signs in with their own plan | Build first, together with ChatGPT, and follow the conditions below |
| Gemini | No | Using its login in other software [breaks the terms and can close the account](https://geminicli.com/docs/resources/faq/) | API key only |

Conditions for the Claude plan:

- Our app runs the original Claude Code without changing it.
- Each person signs in inside Claude Code with their own plan. Our app never shows a Claude login and never reads or keeps the login.
- The project owner accepts Anthropic's [Commercial Terms](https://www.anthropic.com/legal/commercial-terms).
- We may write "runs Claude Code", but the product name and logo cannot use Claude or Anthropic.

One point needs care. The same page says an app may not send requests through a person's plan "on behalf of their users", and that plans are for ordinary, individual use. We should confirm our exact design with Anthropic before the first public release.

### Own keys

This works today for Anthropic, Google, OpenAI and DeepSeek. We add one more type: any address that speaks the OpenAI format, such as OpenRouter or a local Ollama.

### App's server

This also works today. The app owner pays, with daily limits and credits for each person.

## Providers and routing

Routing is a short list of rules that the person can edit. The first rule that matches decides which AI does the work.

| When the work is | Use | If it fails or the limit is reached |
| --- | --- | --- |
| Planning (the lead) | ChatGPT plan, strongest model | Claude by key |
| Writing code | Claude by key | ChatGPT plan |
| Short text or translation | DeepSeek by key | Gemini by key |
| Reading a picture | Gemini by key | ChatGPT plan |
| Anything else | The person's default model | Next model in their list |

This table is an example. The app starts with simple rules made from whatever the person has connected.

- **Who names the kind of work:** the lead gives each part a kind from a fixed list, so routing needs no extra AI call.
- **Money rule:** the app never moves from a paid plan to a paid key without asking first.
- **One message only:** the person can pick a model for a single message, and the rules stay as they are.
- **Settings screen:** each connection shows its models, a test button, and whether its limit is reached.

## Lead and sub tasks

The lead writes a task list, and you can change it before any work starts. Small questions skip this and get a normal answer.

You approve twice: first the task list, then the result.

1. You give one big task.
2. The lead writes a task list. You change it or approve it.
3. Up to three sub AIs work at the same time.
4. The lead joins the results, and another AI can check them.
5. You approve the result or ask for a change.

Each part in the list has a title, a kind of work, the files it may change, and a line that says when it is finished.

- **At the same time:** 3 sub AIs run together by default. A part that needs another part waits for it.
- **Clear status:** waiting, working, has a question, done, failed or stopped. Each part shows its model, time and cost.
- **Questions:** a sub AI can ask you something in the chat. The other parts continue.
- **Checking:** a different model can check the work before you see it. This is a setting.
- **Limits:** each task has a limit for cost, time and steps. A sub AI cannot start more sub AIs.
- **Control:** you can stop, retry or change the model of one part without touching the others.

The current Compare add-on stays as it is. It asks several models the same question, which is a different job.

### Your own workflow

You draw the path of a task by dragging steps and joining them with lines. The normal path is: design, code, test, you check, preview, done.

| Line | What it means | What you set |
| --- | --- | --- |
| Go on | The step is done, so the next one starts | The next step |
| Go back | The test fails, or you send it back | Where it goes, and the most rounds |
| Chat | Two steps may ask each other questions | Which steps |
| Watch | A watcher looks after a step | No news for some minutes, or too much money |

- **Tries and time:** each AI step has its number of tries, the wait between tries and the longest time. If the time is over, it tries again, goes back or asks you.
- **Rounds:** a task goes back only as many times as you allow. After the last round it stops and asks you.
- **You in the middle:** at "You check" and "Preview" nothing goes on until you accept it or send it back.
- **Test run:** you can play a workflow with an example task before you use it. It shows every step, round and message.
- **Mistakes:** a workflow with a missing line cannot be saved, and it says what is missing.

## Logs

The server, the page, each AI and each test write into one log that you can see, search and filter.

| Part | What it does |
| --- | --- |
| Colours | Errors are red, warnings yellow, good news green, commands blue, words of the AI violet, blocked acts orange. Each source has its own colour |
| Search | Marks every match, counts them and goes to the next one. Capital letters or a pattern can count |
| Filters | By source, kind or task. One press shows only the problems |
| One line | Press it to see the time, AI, tokens, cost, trace number and the full error. Another press asks the AI to fix it |
| Live | Hold, go on, up to 5,000 lines, letter size, copy, clear, and a small window that stays on top |
| Places | A big log screen, a small log under the board, the running project and the project commands, and the log of one task |
| Keeping | Saved for each task, packed after 3,000 lines, deleted after the days you choose |

Keys and passwords are taken out of every log before it is written. A test must prove it.

## Files and code editor

The editor opens beside the chat and stays light, so it also works on a phone. It fills the empty `files` add-on.

| Part | First version | Later |
| --- | --- | --- |
| Files | Tree, tabs, search, create, rename, delete | Import from GitHub |
| Editing | Colours, find and replace, undo | Jump to where a function is defined |
| AI changes | Before and after view; approve or refuse each file or each change | Comments on a line |
| Commands and tests | Not included | Ready app only, asking before each command |

- **Where files live:** the ready app opens a folder on the computer. In the library, files stay in the browser or on the app's own server.
- **Two AIs, one file:** the lead gives each file to one sub AI. If two still change it, you see both and choose.
- **Editor choice:** CodeMirror. It is small and works on phones.

## Inspect and edit on the page

You click any part of your running app, then change it by hand or ask the AI to change only that part.

1. Your app runs beside the chat, in a phone, tablet or desktop size.
2. You switch on Inspect and click a button, a text or a card.
3. A small panel shows its text, spacing, colour and size, and the file it comes from.
4. You change it by hand and see it at once, or you write "make this rounder".
5. You see the code before and after. The file changes only when you approve.

- **Draw and ask:** draw on a screenshot, add a note and send it to the AI.
- **Inspect one feature:** choose a feature, such as login, and see its screens, files and tasks together. The AI then works only inside that feature.
- **How it finds the file:** a small marker is added while the app runs in development.
- **First version:** React apps in the ready app. Other apps can use the screenshot way.

## Build from templates

You start from a ready template, change it by chat or by moving blocks, and get real project files.

- **Three ways to start:** pick a starter app, describe your idea in the chat, or scan a folder you already have.
- **Blocks:** screens, services and databases are boxes joined by lines. You can add tables and columns for your data.
- **Result:** see the files as they are made, open them in the editor, run them, or download a ZIP.
- **Your own templates:** copy a template, edit it, save it and share it as a file.
- **Low cost:** making files from a template needs no AI. The AI is used only to understand your idea and to make changes.

The first version brings three starters: a landing page, a to-do app and a shop. Each one is built and run before it is released.

## Context and pictures

### Context

One screen shows exactly what each AI will see before it starts.

- **For everyone:** standing instructions, such as "use simple English", and pinned files or pages.
- **For one role:** extra instructions and files only for the lead, the code AI or the checking AI.
- **From the folder:** the ready app also reads `AGENTS.md` and `CLAUDE.md`, if they are there.
- **Size:** a bar shows how full the context is and which item takes the most room.
- **Between AIs:** a sub AI gets only its own part and its files. It returns a short result, not its whole chat.

### Fewer tokens

An embedding model finds the few files, pages or notes that fit the question, so the AI reads only those. It is small, cheap and does not write text.

| Way to save | State |
| --- | --- |
| Search picks the help pages for an answer | ✅ Done |
| The same search picks the cards, with no extra AI call | ✅ Done |
| Short notes stand in for old messages | ✅ Done |
| A repeated question gets its saved answer, with no AI call | ✅ Done |
| Search picks the project files for each sub AI | Step 4 |
| Quick questions go to the cheapest AI | Step 1 |

### Pictures and videos

- **View:** press any picture to see it large, zoom, move to the next one or download it. Pictures in answers show as pictures, not links.
- **Create:** done with an OpenAI or Google key. The ChatGPT plan [does not allow creating pictures](https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations) in other apps during the preview.
- **Videos · Done.** Attach, preview and play clips. Asking a model about a video requires your own key and sends the clip to a compatible provider.
- **Video editor · Done.** The [editor add-on](https://assistant.jugaaadi.com/video-editor) can trim and split clips. Opening it from workspace chat is still planned.

## Safety rules

Nothing changes on the computer until the person approves it.

- Plan sign-ins and keys stay on the person's own device. They never reach our server and never appear in a log.
- The ready app answers only to the same computer, and only to its own page.
- Text inside files and web pages is treated as information, never as an instruction to the AI.
- Secret files, such as `.env`, are never sent to an AI.
- The product name does not use Claude, ChatGPT or any other company's name.

## Build steps

Each step ends with something you can open and try.

1. **Connections and routing.** Provider setup and fallback are done in the library. The workspace still needs rules to send different tasks to different models.
2. **Ready app with the ChatGPT and Claude plans.** Start it with one command, open a folder and sign in. You can try: chat without any API key.
3. **Lead and sub tasks.** Add the task list, board, logs, workflow, team settings, questions and limits. You can try: one big task finishes in parts.
4. **Context screen.** You can try: see and change what each AI knows.
5. **Files and code editor.** You can try: ask for a change and approve it.
6. **Inspect and edit on the page.** You can try: click a button in your app and change it.
7. **Build from templates.** You can try: make a shop from a starter and run it.
8. **Pictures.** The large view is ready in 0.7.0. Creating pictures comes next.
9. **Git.** Add the Git panel and the optional Docker box.
10. **Tools and history.** Add MCP, connected services, saved log tables, cost, GitHub Copilot and the small add-ons.
11. **Account and payments.** Add the Jugaaadi login, profile and chats on every device, then Pro. You can try: start on the phone and finish on the laptop.

Steps 1 to 3 make the first public trial version. Every later step is a separate release.

export const ZELVA_URL = 'https://zelva.jugaaadi.com';
export const ZELVA_CHAT_URL = ZELVA_URL + '/design?chat=1';
export const ZELVA_SETUP_URL = ZELVA_URL + '/assistant-setup/';
export const ZELVA_EDITOR_URL = 'https://zelva.jugaaadi.com/video-editor/';
export const GITHUB_URL = 'https://github.com/MateenKhan/assistant';
export const NPM_URL = 'https://www.npmjs.com/package/@jugaaadi/assistant';
export const SUPPORT_URL = 'https://platform.jugaaadi.com/support?app=assistant';
export const SUPPORT_TEXT = 'This library is free and MIT licensed. If it helps you, you can support the work with any amount:';
export const INSTALL_LINE = 'npm install @jugaaadi/assistant';

export type UseCase = { where: string; what: string };

export const USE_CASES: readonly UseCase[] = [
  {
    where: 'Wardrobes and cupboards',
    what: 'Answers questions on shelves, doors, finishes and sizes, with the steps for the screen in use and a button that points to the control.',
  },
  {
    where: 'Floor plans and rooms',
    what: 'Answers questions on floor plans, room walls and lights, kitchens, bathrooms and other furniture, with a link to the page.',
  },
  {
    where: 'Video editor',
    what: 'Answers questions on design videos and the video editor. A change to a film can also be written or spoken, such as "split at 3 seconds"; the video, pictures and sound stay on the device. The editor is the video editor of this library.',
  },
  { where: 'Cut list and prices', what: 'Answers questions on cut lists and the price book.' },
  { where: 'Guides', what: "Answers from Zelva's own help and guide pages, in the person's language, and links the page it used." },
];

export type Feature = { title: string; text: string };

export const NEW_FEATURES: readonly Feature[] = [
  {
    title: 'Cards under an answer',
    text: 'Products with pictures and prices, guides with steps, warnings and changes with Undo. Plain JSON, picked by the search, in any language.',
  },
  {
    title: 'In any language',
    text: 'Every text of the chat comes from a plain JSON file. English and Hindi are included, and Urdu or Arabic turn the chat round.',
  },
  {
    title: 'Many chats, kept on the device',
    text: 'New, open, rename, pin, delete with Undo and search. Chats stay in the browser, with a size limit, and export to .md or .json.',
  },
  {
    title: 'The chat window',
    text: 'A full window: header, tabs, a list of chats, files, pages chosen with @, voice, and a ring that shows how full the context is.',
  },
  {
    title: 'Chat memory',
    text: 'The server keeps no conversation. Short notes stand in for old turns, and a repeated first question gets the saved answer with no model call.',
  },
  {
    title: 'Staying on the subject',
    text: 'A question that is not about your subject gets a short note with no answer call. When a question has two meanings, the chat asks back.',
  },
];

export const PARTS: readonly Feature[] = [
  { title: 'A chat panel', text: 'React 18 components where almost everything is a setting, colours included, in light and dark.' },
  { title: 'A server part', text: 'A Node handler that talks to Claude, OpenAI, Gemini and DeepSeek, with limits and failover.' },
  { title: 'Answers from your own pages', text: 'The chat answers only from your entries and shows the pages it used as sources.' },
  { title: 'Their own key', text: "A person can chat with their own key, sealed in the browser and sent to the provider directly." },
  { title: 'Add-ons on demand', text: 'Cards, files, compare, pictures and the video editor load only when you import them.' },
];

export type DemoLink = { path: string; name: string; text: string };

export const DEMO_PAGES: readonly DemoLink[] = [
  { path: '/providers.html', name: 'Provider playground', text: 'Connect your keys and try free and paid models' },
  { path: '/cards', name: 'Cards', text: 'Products, guides, warnings and changes, in English, Hindi and Urdu' },
  { path: '/chat-window', name: 'Chat window', text: 'The full window with tabs and a list of chats' },
  { path: '/chat-panel', name: 'Chat panel', text: 'The panel on its own' },
  { path: '/messages', name: 'Messages', text: 'Questions, answers and code blocks' },
  { path: '/panel-sources', name: 'Sources and notices', text: 'Answers with the pages they used' },
  { path: '/changes', name: 'Change cards', text: 'Proposed changes to apply or undo' },
  { path: '/panel-actions', name: 'Actions', text: 'The chat proposing changes to an app' },
  { path: '/search', name: 'Search', text: 'Search without AI' },
  { path: '/voice', name: 'Voice', text: 'Speak a question, hear the answer' },
  { path: '/settings', name: 'AI settings', text: 'Own keys and credit' },
  { path: '/own-key', name: 'Own key', text: 'Chat with your own key. Requires a grounding server' },
  { path: '/compare', name: 'Compare', text: 'Compare sample answers side by side' },
  { path: '/video-editor', name: 'Video editor', text: 'The editor add-on' },
  { path: '/music-composer', name: 'Music composer', text: 'The music maker of the editor' },
  { path: '/primitives', name: 'Controls', text: 'Buttons, chips and pickers in light and dark' },
];

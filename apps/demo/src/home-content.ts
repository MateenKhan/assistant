import type { IconName } from '@jugaaadi/assistant';

export const ZELVA_URL = 'https://zelva.jugaaadi.com';
export const ZELVA_CHAT_URL = ZELVA_URL + '/design?chat=1';
export const ZELVA_SETUP_URL = ZELVA_URL + '/assistant-setup/';
export const ZELVA_EDITOR_URL = 'https://zelva.jugaaadi.com/video-editor/';
export const GITHUB_URL = 'https://github.com/MateenKhan/assistant';
export const NPM_URL = 'https://www.npmjs.com/package/@jugaaadi/assistant';
export const FEEDBACK_URL = 'https://platform.jugaaadi.com/feedback?app=assistant&page=';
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

export type Feature = { title: string; text: string; icon?: IconName };

export const CHAT_FEATURES: readonly Feature[] = [
  { icon: 'thumb-up', title: 'Like or dislike', text: 'Rate a reply, give a reason or take back a vote.' },
  { icon: 'attach', title: 'Attachments', text: 'Attach files and check them before sending.' },
  { icon: 'mic', title: 'Microphone', text: 'Dictate a message or listen to a reply.' },
  { icon: 'chat-list', title: 'Multiple chats', text: 'Switch tabs, pin a chat or pick up where you left off.' },
  { icon: 'image', title: 'Photos and videos', text: 'Ask a compatible model about an image or clip. Video analysis needs your own key.' },
  { icon: 'search', title: 'Answers from your site', text: 'Find public pages by words or meaning, even across languages.' },
  { icon: 'open-link', title: 'Answer cards', text: 'Follow links or run an action right from a reply.' },
  { icon: 'show-me', title: 'Show me', text: 'Point to the exact button a visitor needs.' },
  { icon: 'undo', title: 'Approvals and undo', text: 'Review changes before applying them. Undo actions your site can reverse.' },
  { icon: 'lock', title: 'Your access rules', text: 'Open your sign-up, sign-in or upgrade screen when a feature requires it.' },
];

export const PARTS: readonly Feature[] = [
  { title: 'A chat panel', text: 'Customise the chat window, buttons and colours in React 18 or 19.' },
  { title: 'A server part', text: 'A Node handler that talks to Claude, OpenAI, Gemini and DeepSeek, with limits and failover.' },
  { title: 'Answers from your own pages', text: 'The chat answers only from your entries and shows the pages it used as sources.' },
  { title: 'Their own key', text: "A person can chat with their own key, sealed in the browser and sent to the provider directly." },
  { title: 'Add-ons on demand', text: 'Cards, files, compare, pictures and the video editor load only when you import them.' },
];

export type DemoLink = { path: string; name: string; text: string };

export const FREE_PLUGINS: readonly DemoLink[] = [
  { path: 'https://www.npmjs.com/package/@jugaaadi/social-manager', name: 'Social Manager', text: 'Plan posts, preview each network and schedule a week. Bring your own server to publish.' },
  { path: 'https://www.npmjs.com/package/@jugaaadi/table', name: 'Table', text: 'Edit cells, write formulas and share views.' },
  { path: 'https://www.npmjs.com/package/@jugaaadi/folder-tree', name: 'Folder Tree', text: 'Search, select and drag files and folders.' },
  { path: 'https://www.npmjs.com/package/@jugaaadi/advance-scroll-input', name: 'Advance Scroll Input', text: 'Adjust numbers by touch or type a measurement.' },
  { path: 'https://www.npmjs.com/package/@jugaaadi/joystick', name: 'Joystick', text: 'Control movement with a touch joystick.' },
  { path: 'https://www.npmjs.com/package/@jugaaadi/view-cube', name: 'View Cube', text: 'Choose a 3D view by dragging or tapping a cube.' },
];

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
  { path: '/own-key-files', name: 'File questions', text: 'Use a compatible model with your own key' },
  { path: '/compare', name: 'Compare', text: 'Compare sample answers side by side' },
  { path: '/video-editor', name: 'Video editor', text: 'The editor add-on' },
  { path: '/music-composer', name: 'Music composer', text: 'The music maker of the editor' },
  { path: '/primitives', name: 'Controls', text: 'Buttons, chips and pickers in light and dark' },
];

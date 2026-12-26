AP.data = {
  files: {
    'src/home.tsx': `import { TopRow } from './TopRow';
import { Menu } from './menu';

export function Home() {
  return (
    <main>
      <TopRow />
      <section>
        <Heading>Fresh coffee, ready when you reach</Heading>
        <OrderButton to="/order">Order now</OrderButton>
      </section>
      <Menu />
    </main>
  );
}`,
    'src/order.tsx': `import { CartRow } from './CartRow';
import { useCart } from './cart';

export function OrderPage() {
  const cart = useCart();
  const total = cart.length * 60;
  return (
    <main>
      {cart.map((item) => <CartRow key={item.id} item={item} />)}
      <p>Total ₹{total}</p>
    </main>
  );
}`,
    'src/CartRow.tsx': `export function CartRow({ item }) {
  return (
    <li>
      <span>{item.name} × {item.count}</span>
      <span>₹{item.price * item.count}</span>
    </li>
  );
}`,
    'src/menu.tsx': `const items = [
  { name: 'Filter coffee', price: 60 },
  { name: 'Cold brew', price: 140 },
  { name: 'Masala bun', price: 80 },
];

export function Menu() {
  return (
    <ul>
      {items.map(showItem)}
    </ul>
  );
}`,
    'src/TopRow.tsx': `export function TopRow() {
  return (
    <header>
      <ShopName>Blue Cup Coffee</ShopName>
      <MenuLink to="/menu">Menu</MenuLink>
    </header>
  );
}`,
    'server/pay.ts': `import { totalOf } from './orders';

export function startPayment(order) {
  const amount = totalOf(order.items);
  return { qr: upiCode(amount), state: 'not paid' };
}

export function markPaid(order) {
  return { ...order, state: 'paid', paidAt: new Date() };
}`,
    'server/orders.ts': `export function totalOf(items) {
  return items.reduce((sum, item) => sum + item.price * item.count, 0);
}

export function openNow(hour) {
  return hour >= 7 && hour < 21;
}`,
    'src/words/en.json': `{
  "order": "Order now",
  "menu": "Menu",
  "paid": "Paid",
  "notPaid": "Not paid"
}`
  },
  tables: {
    orders: { columns: ['number', 'name', 'item', 'amount', 'paid'], rows: [[1042, 'Meera', 'Filter coffee × 2', 120, 'yes'], [1041, 'Arjun', 'Cold brew', 140, 'yes'], [1040, 'Sana', 'Masala bun × 3', 240, 'no'], [1039, 'Dev', 'Filter coffee', 60, 'yes'], [1038, 'Kabir', 'Cold brew × 2', 280, 'yes'], [1037, 'Leela', 'Masala bun', 80, 'no'], [1036, 'Tara', 'Filter coffee × 4', 240, 'yes']] },
    items: { columns: ['name', 'price', 'kind'], rows: [['Filter coffee', 60, 'hot'], ['Cold brew', 140, 'cold'], ['Masala bun', 80, 'food'], ['Ginger tea', 40, 'hot']] },
    people: { columns: ['name', 'area', 'orders'], rows: [['Meera', 'Indiranagar', 14], ['Arjun', 'Koramangala', 9], ['Sana', 'Indiranagar', 6], ['Dev', 'Jayanagar', 3]] }
  },
  days: [96, 120, 88, 142, 210, 64, 40, 156, 190, 178, 220, 240, 90, 52, 168, 204, 260, 248, 230, 110, 70, 190, 226, 284, 300, 262, 140, 98, 276, 322],
  speeds: [['Lead', 'L', '#6d28d9', 52, 64], ['Dev 1', 'D1', '#b4552d', 46, 121], ['Dev 2', 'D2', '#0f766e', 41, 58], ['Dev 3', 'D3', '#1d55d3', 66, 52], ['Checker', 'C', '#c2620a', 58, 27]],
  roles: [
    { id: 'lead', name: 'Lead', letter: 'L', colour: '#6d28d9', ai: 'Claude plan', thinks: 'Deep', job: 'Splits the job, joins the parts', read: true, write: false, web: false, lead: true },
    { id: 'dev1', name: 'Dev 1', letter: 'D1', colour: '#b4552d', ai: 'Claude plan', thinks: 'Normal', job: 'Writes the code', read: true, write: true, web: false, lead: false },
    { id: 'dev2', name: 'Dev 2', letter: 'D2', colour: '#0f766e', ai: 'ChatGPT plan', thinks: 'Normal', job: 'Writes the code', read: true, write: true, web: false, lead: false },
    { id: 'dev3', name: 'Dev 3', letter: 'D3', colour: '#1d55d3', ai: 'Gemini key', thinks: 'Quick', job: 'Pictures and small changes', read: true, write: true, web: false, lead: false },
    { id: 'check', name: 'Checker', letter: 'C', colour: '#c2620a', ai: 'Gemini key', thinks: 'Normal', job: 'Tests it like a person', read: true, write: false, web: true, lead: false }
  ],
  ais: [
    { id: 'claude', name: 'Claude plan', letter: 'C', colour: '#b4552d', how: 'Runs Claude Code with your own login', on: true, group: 'Your paid plans', models: ['Claude Sonnet 5.5', 'Claude Haiku 5.5', 'Claude Opus 5.5'], model: 'Claude Sonnet 5.5' },
    { id: 'gpt', name: 'ChatGPT plan', letter: 'G', colour: '#0f766e', how: 'Sign in with ChatGPT', on: true, group: 'Your paid plans', models: ['GPT-5.4 mini', 'GPT-5.4 nano', 'GPT-5.5'], model: 'GPT-5.4 mini' },
    { id: 'copilot', name: 'GitHub Copilot', letter: 'P', colour: '#1b1f24', how: 'Your Copilot plan', on: false, group: 'Your paid plans' },
    { id: 'gemini', name: 'Gemini key', letter: 'G', colour: '#1d55d3', how: 'Your own key', on: true, group: 'Your own keys', models: ['Gemini 3.5 Flash', 'Gemini 3.5 Flash Lite', 'Gemini 2.5 Pro'], model: 'Gemini 3.5 Flash' },
    { id: 'claudekey', name: 'Claude key', letter: 'C', colour: '#b4552d', how: 'Your own key from Anthropic', on: false, group: 'Your own keys', models: ['Claude Sonnet 5.5', 'Claude Haiku 5.5', 'Claude Opus 5.5'], model: 'Claude Sonnet 5.5' },
    { id: 'openai', name: 'OpenAI key', letter: 'O', colour: '#0f766e', how: 'Your own key', on: false, group: 'Your own keys', models: ['GPT-5.4 mini', 'GPT-5.4 nano', 'GPT-5.5'], model: 'GPT-5.4 mini' },
    { id: 'deepseek', name: 'DeepSeek key', letter: 'D', colour: '#4338ca', how: 'Your own key', on: false, group: 'Your own keys', models: ['DeepSeek V4 Flash', 'DeepSeek V4 Pro'], model: 'DeepSeek V4 Flash' },
    { id: 'router', name: 'OpenRouter', letter: 'R', colour: '#6d28d9', how: 'One key for many AIs', on: false, group: 'More AIs, by an address' },
    { id: 'mistral', name: 'Mistral', letter: 'M', colour: '#c2410c', how: 'Your own key', on: false, group: 'More AIs, by an address' },
    { id: 'groq', name: 'Groq', letter: 'Q', colour: '#b42318', how: 'Your own key, very quick', on: false, group: 'More AIs, by an address' },
    { id: 'grok', name: 'xAI Grok', letter: 'X', colour: '#1b1f24', how: 'Your own key', on: false, group: 'More AIs, by an address' },
    { id: 'other', name: 'Any other address', letter: '+', colour: '#566070', how: 'Works if it speaks the OpenAI format', on: false, group: 'More AIs, by an address' },
    { id: 'own', name: 'Model on this computer', letter: 'M', colour: '#566070', how: 'Ollama. Free, works without internet', on: true, group: 'On this computer' },
    { id: 'studio', name: 'LM Studio', letter: 'L', colour: '#1d55d3', how: 'Free, works without internet', on: false, group: 'On this computer' },
    { id: 'credits', name: 'AI credits', letter: 'J', colour: '#6d28d9', how: 'No key needed. Comes with Pro', on: false, group: 'From Jugaaadi' }
  ],
  rules: [['talk', 'Small questions', 'Gemini key'], ['code', 'Writing code', 'Claude plan'], ['picture', 'Pictures', 'ChatGPT plan'], ['check', 'Checking the work', 'Gemini key'], ['search', 'Search by meaning', 'Model on this computer']],
  notes: [{ id: 1, text: 'Prices are in rupees, with GST', from: 'you' }, { id: 2, text: 'Run the phone test after every menu change', from: 'a mistake' }],
  open: [['src/order.tsx', 2140, 18, true], ['src/menu.tsx', 1320, 11, false], ['server/pay.ts', 1870, 9, false], ['src/home.tsx', 1610, 7, false]],
  templates: [
    { id: 'shop', name: 'Shop with orders', hint: 'Menu, cart and UPI', colours: ['#fbeee0', '#8a3f12', '#e0a94f'], page: { brand: 'Blue Cup Coffee', menu: 'Menu', title: 'Fresh coffee, ready when you reach', order: 'Order now', items: [['Filter coffee', '₹60'], ['Cold brew', '₹140'], ['Masala bun', '₹80']], back: '#8a3f12' } },
    { id: 'table', name: 'Table booking', hint: 'Days, times and reminders', colours: ['#e3f5ea', '#0b6b43', '#7cc59f'], page: { brand: 'Blue Cup Tables', menu: 'Timings', title: 'Book your table in one minute', order: 'Book a table', items: [['Window table', '2 seats'], ['Family table', '6 seats'], ['Terrace', '4 seats']], back: '#0b6b43' } },
    { id: 'class', name: 'Class notes', hint: 'Lessons and a small test', colours: ['#eae6fb', '#5b21b6', '#a78bfa'], page: { brand: 'Class 8 Science', menu: 'Lessons', title: 'Read the lesson, then take the test', order: 'Start the test', items: [['Light', '12 min'], ['Sound', '9 min'], ['Cells', '15 min']], back: '#1d55d3' } }
  ],
  chats: [
    { id: 'c1', name: 'Bill photo explained', day: 'Today', msgs: [{ me: true, text: 'What is this extra ₹45 on my bill?' }, { text: 'It is the service charge, 5% of ₹900. It is not a tax, so you may ask them to remove it.', by: 'Gemini key' }] },
    { id: 'c2', name: 'Diwali offer words', day: 'Yesterday', msgs: [{ me: true, text: 'Write a short Diwali offer for my shop.' }, { text: 'Light up your evening: buy 2 coffees, get a masala bun free. Till Sunday.', by: 'Claude plan' }] },
    { id: 'c3', name: 'Trip to Coorg', day: 'Earlier', msgs: [{ me: true, text: 'Plan 2 days in Coorg for four people.' }, { text: 'Day 1: Abbey Falls, then a coffee estate walk. Day 2: Dubare in the morning, Raja’s Seat at sunset.', by: 'Gemini key' }] },
    { id: 'c4', name: 'Rent letter', day: 'Earlier', msgs: [{ me: true, text: 'Write a polite letter about the rent.' }, { text: 'Done. It asks for two more weeks and gives the date you will pay.', by: 'Claude plan' }] }
  ],
  boxes: [{ id: 'page', name: 'Page', hint: 'React, 8 files', x: 18, y: 24 }, { id: 'server', name: 'Server', hint: 'Node, 3 addresses', x: 50, y: 24 }, { id: 'orders', name: 'Orders', hint: 'SQLite, 3 tables', x: 82, y: 12 }, { id: 'upi', name: 'UPI payment', hint: 'QR and state', x: 82, y: 44 }, { id: 'pictures', name: 'Pictures', hint: 'Files, 38 MB', x: 18, y: 72 }],
  lines: [['page', 'server'], ['server', 'orders'], ['server', 'upi'], ['page', 'pictures']]
};

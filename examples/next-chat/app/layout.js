import '@jugaaadi/assistant/styles.css';

export const metadata = { title: 'Draft approval · Jugaaadi Assistant' };

export default function Layout({ children }) {
  return <html lang="en"><body style={{ maxWidth: '36rem', margin: '3rem auto', padding: '1rem', fontFamily: 'system-ui' }}>{children}</body></html>;
}

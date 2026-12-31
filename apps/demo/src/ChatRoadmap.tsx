const PLANS = [
  {
    id: 'resume', title: 'Resume interrupted replies',
    text: 'Reconnect after a refresh or a lost connection. Continue the same reply without repeating an approved action.',
    alt: 'A shipping update resumes at the last saved line after the connection returns.',
  },
  {
    id: 'branches', title: 'Conversation branches',
    text: 'Edit a question or try another answer. Switch between versions and keep the messages that followed each one.',
    alt: 'A launch email splits into two versions, one friendly and one formal.',
  },
  {
    id: 'sync', title: 'Live app state',
    text: 'Keep chat and the current selection in sync. Check the latest version before applying a change.',
    alt: 'A selected task and the chat show the same due date and owner.',
  },
  {
    id: 'components', title: 'Interactive React components',
    text: 'Let AI pick an approved component from your website, such as a calendar or a chart, and fill it with validated data.',
    alt: 'A booking request displays a date and time picker inside the answer.',
  },
  {
    id: 'forms', title: 'Update existing forms',
    text: 'Preview suggested changes in a form that is already open. Keep unsaved edits and let the user apply or discard the changes.',
    alt: 'An address form highlights the two proposed fields and preserves a personal note.',
  },
  {
    id: 'ag-ui', title: 'AG-UI agent connections',
    text: 'Connect a compatible agent. Show its progress, messages and tool requests, with your usual permission checks.',
    alt: 'A connected agent searches a catalogue and waits for approval to add items.',
  },
] as const;

export function ChatRoadmap() {
  return (
    <div className="home-roadmap" data-testid="chat-roadmap">
      {PLANS.map(({ id, title, text, alt }) => (
        <article key={id} id={'plan-' + id}>
          <a href={'/design/previews/' + id + '.svg'} target="_blank" rel="noreferrer"
            aria-label={'Open full-size design for ' + title}>
            <img src={'/design/previews/' + id + '.svg'} alt={alt} width="720" height="430" loading="lazy" />
          </a>
          <h3>{title}</h3>
          <p className="home-quiet">{text}</p>
        </article>
      ))}
    </div>
  );
}

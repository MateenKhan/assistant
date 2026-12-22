export type WaitingLineProps = {
  text: string;
  'data-testid': string;
};

export function WaitingLine({ text, 'data-testid': testId }: WaitingLineProps) {
  return (
    <div className="assistant-waiting" role="status" data-testid={testId}>
      <span className="assistant-waiting-dot" aria-hidden="true" />
      <span className="assistant-waiting-text">{text}</span>
    </div>
  );
}

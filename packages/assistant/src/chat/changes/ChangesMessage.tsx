import { ChangeCards } from './ChangeCards';
import type { ChangesData } from './change-types';

export type ChangesMessageProps = {
  readonly message: { readonly id: string; readonly text: string; readonly changes?: ChangesData };
};

export function ChangesMessage({ message }: ChangesMessageProps) {
  const data = message.changes;
  return (
    <div className="assistant-changes-message" data-testid="changes-message">
      {message.text ? <p className="assistant-changes-intro">{message.text}</p> : null}
      {data ? (
        <ChangeCards
          proposal={data.proposal}
          session={data.session}
          settings={data.settings}
          onFocus={data.onFocus}
          data-testid={`changes-${message.id}`}
        />
      ) : null}
    </div>
  );
}

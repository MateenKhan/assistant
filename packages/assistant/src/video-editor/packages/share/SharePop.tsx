import { useCallback, useEffect, useReducer, useRef } from 'react';
import { type ShareAnswer, type SharedItem, type ShareRole, shareHost } from './host-port';
import { RefusalLine, type ShareAnchor, ShareCard } from './ShareCard';
import { ShareLinksPop } from './ShareLinksPop';
import styles from './share.module.css';
import { accessCall, accessOf, INITIAL_SHARE_STATE, roleCall, type ShareAccess, shareStep } from './share-state';

export type { ShareAnchor } from './ShareCard';

type Props = { readonly item: SharedItem; readonly anchor: ShareAnchor | null; readonly onClose: () => void };

const ONLY_YOU = 'only-you';
const ANYONE = 'anyone';
const COPIED_WORDS = 'Link copied.';

const ACCESS_OPTIONS = [
  { value: ONLY_YOU, label: 'Only you' },
  { value: ANYONE, label: 'Anyone with the link' },
];

const ROLE_OPTIONS = [
  { value: 'view', label: 'Viewer' },
  { value: 'edit', label: 'Editor' },
];

const isRole = (value: string): value is ShareRole => value === 'view' || value === 'edit';
const isAccess = (value: string): value is ShareAccess => value === ONLY_YOU || value === ANYONE;

function SingleLinkPop({ item, anchor, onClose }: Props): JSX.Element {
  const host = shareHost();
  const { IconButton, Picker, icons } = host.parts();
  const [state, dispatch] = useReducer(shareStep, INITIAL_SHARE_STATE);
  const live = useRef(true);

  const settle = useCallback(
    <T,>(answer: ShareAnswer<T>, done: (value: T) => void): void => {
      if (!live.current) return;
      if (answer.ok) return done(answer.value);
      dispatch({ type: 'refused', refusal: answer.refusal });
      if (answer.refusal.kind === 'needs-plan') host.openPlan(answer.refusal.offer);
    },
    [host],
  );

  useEffect(() => {
    live.current = true;
    dispatch({ type: 'read' });
    void (async () => {
      const read = await host.links.read(item);
      settle(read, (reading) => dispatch({ type: 'loaded', reading }));
    })();
    return () => {
      live.current = false;
    };
  }, [host, item, settle]);

  const setRole = (role: ShareRole): void => {
    const next = roleCall(state, role);
    dispatch({ type: 'choose-role', role });
    if (next === 'refuse' && state.editRefusal?.kind === 'needs-plan') host.openPlan(state.editRefusal.offer);
    if (next !== 'call') return;
    void host.links.setRole(item, role).then((answer) => settle(answer, (link) => dispatch({ type: 'role-set', link })));
  };

  const switchOff = (): void => {
    if (state.pending !== null || state.link === null) return;
    dispatch({ type: 'switch-off' });
    void host.links.switchOff(item).then((answer) => settle(answer, () => dispatch({ type: 'switched-off' })));
  };

  const chooseAccess = (value: string): void => {
    if (!isAccess(value)) return;
    const call = accessCall(state, value);
    if (call === 'switch-off') switchOff();
    else if (call === 'make-link') setRole('view');
  };

  const copy = async (address: string): Promise<void> => {
    const copied = await host.copy(address);
    if (!live.current) return;
    if (copied) dispatch({ type: 'copied' });
    host.notice(copied ? `${COPIED_WORDS} ${address}` : `The link is ${address}`);
  };

  const busy = state.pending !== null;
  const link = state.link;
  return (
    <ShareCard
      item={item}
      anchor={anchor}
      onClose={onClose}
      marks={{ 'data-pending': state.pending ?? 'none', 'data-access': accessOf(state), 'data-role': link?.role }}
    >
      {!state.loaded && <p className={styles.words}>Reading the link…</p>}
      {state.loaded && (
        <div className={styles.access}>
          <Picker
            label="General access"
            testId="share-pop-access"
            value={accessOf(state)}
            options={ACCESS_OPTIONS}
            disabled={busy}
            onChange={chooseAccess}
          />
          {link && (
            <Picker
              label="Anyone with the link is"
              testId="share-pop-role"
              value={link.role}
              options={ROLE_OPTIONS}
              disabled={busy}
              onChange={(value) => isRole(value) && setRole(value)}
            />
          )}
        </div>
      )}
      {link && (
        <div className={styles.row}>
          <p className={styles.address} data-testid="share-pop-url">
            {link.address}
          </p>
          <IconButton
            icon={icons.copy}
            label="Copy link"
            tone="accent"
            testId="share-pop-copy"
            disabled={busy}
            onClick={() => void copy(link.address)}
          />
        </div>
      )}
      {state.loaded && !link && !busy && (
        <p className={styles.words} data-testid="share-pop-off">
          Only you can open it. Choose anyone with the link to share it.
        </p>
      )}
      {state.copied && (
        <p className={styles.words} role="status" data-testid="share-pop-copied">
          {COPIED_WORDS}
        </p>
      )}
      {state.refusal && <RefusalLine refusal={state.refusal} />}
    </ShareCard>
  );
}

export function SharePop(props: Props): JSX.Element {
  const linkList = shareHost().linkList;
  return linkList ? <ShareLinksPop {...props} calls={linkList} /> : <SingleLinkPop {...props} />;
}

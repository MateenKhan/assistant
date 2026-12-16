import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { ShareAnswer, SharedItem, ShareLinkListCalls, ShareLinkRole } from './host-port';
import { shareHost } from './host-port';
import { linkKindTable } from './link-kinds';
import { ALL_LINKS, INITIAL_LINK_LIST_STATE, type LinkRow, linkListStep, removeRequest, roleRequest, rowsOf } from './link-list-state';
import { RefusalLine, type ShareAnchor, ShareCard } from './ShareCard';
import styles from './share.module.css';

type Props = {
  readonly item: SharedItem;
  readonly anchor: ShareAnchor | null;
  readonly onClose: () => void;
  readonly calls: ShareLinkListCalls;
};

const COPIED_WORDS = 'Link copied.';

export function ShareLinksPop({ item, anchor, onClose, calls }: Props): JSX.Element {
  const host = shareHost();
  const { IconButton, Picker, icons } = host.parts();
  const [state, dispatch] = useReducer(linkListStep, INITIAL_LINK_LIST_STATE);
  const kinds = useMemo(() => linkKindTable(host.linkKinds), [host]);
  const [newRole, setNewRole] = useState<ShareLinkRole>(() => (kinds.has('view') ? 'view' : kinds.firstRole));
  const live = useRef(true);

  const settle = useCallback(
    <T,>(answer: ShareAnswer<T>, done: (value: T) => void): boolean => {
      if (!live.current) return false;
      if (answer.ok) {
        done(answer.value);
        return true;
      }
      dispatch({ type: 'refused', refusal: answer.refusal });
      if (answer.refusal.kind === 'needs-plan') host.openPlan(answer.refusal.offer);
      return false;
    },
    [host],
  );

  useEffect(() => {
    live.current = true;
    dispatch({ type: 'read' });
    void calls.list(item).then((answer) => settle(answer, (reading) => dispatch({ type: 'loaded', reading })));
    return () => {
      live.current = false;
    };
  }, [calls, item, settle]);

  const refuseEdit = (): void => {
    if (state.editRefusal?.kind === 'needs-plan') host.openPlan(state.editRefusal.offer);
  };

  const create = (): void => {
    const next = roleRequest(state, newRole);
    dispatch({ type: 'create', role: newRole });
    if (next === 'refuse') refuseEdit();
    if (next !== 'call') return;
    void calls.create(item, newRole).then((answer) => settle(answer, (link) => dispatch({ type: 'created', link })));
  };

  const change = (row: LinkRow, role: ShareLinkRole): void => {
    const next = roleRequest(state, role, row.role);
    dispatch({ type: 'change', id: row.id, role });
    if (next === 'refuse') refuseEdit();
    if (next !== 'call') return;
    void calls.change(item, row.id, role).then((answer) => settle(answer, (link) => dispatch({ type: 'changed', link })));
  };

  const removeEach = async (ids: readonly string[]): Promise<void> => {
    for (const id of ids) {
      const answer = await calls.remove(item, id);
      if (!settle(answer, () => dispatch({ type: 'removed', id }))) return;
    }
  };

  const remove = (id: string): void => {
    const next = removeRequest(state, id);
    if (next === 'arm') return dispatch({ type: 'arm-remove', id });
    if (next !== 'call') return;
    dispatch({ type: 'remove', id });
    void removeEach(id === ALL_LINKS ? state.links.map((link) => link.id) : [id]);
  };

  const copy = async (id: string, address: string): Promise<void> => {
    const copied = await host.copy(address);
    if (!live.current) return;
    if (copied) dispatch({ type: 'copied', id });
    host.notice(copied ? `${COPIED_WORDS} ${address}` : `The link is ${address}`);
  };

  const busy = state.pending !== null;
  const rows = rowsOf(state);
  const refOf = (id: string) => state.links.find((link) => link.id === id)?.ref;
  const removeIcon = icons.remove ?? icons.close;
  const confirmIcon = icons.confirm ?? removeIcon;
  return (
    <ShareCard
      item={item}
      anchor={anchor}
      onClose={onClose}
      marks={{
        'data-pending': state.pending?.kind ?? 'none',
        'data-access': rows.length > 0 ? 'anyone' : 'only-you',
        'data-links': String(rows.length),
      }}
    >
      {!state.loaded && <p className={styles.words}>Reading the links…</p>}
      {state.loaded && (
        <div className={styles.row}>
          <Picker
            label="New link"
            testId="share-links-new-role"
            value={newRole}
            options={kinds.options}
            disabled={busy}
            onChange={(value) => kinds.has(value) && setNewRole(value)}
          />
          <IconButton
            icon={icons.add ?? icons.copy}
            label={`Make a new ${kinds.of(newRole).caption.toLowerCase()} link: it ${kinds.of(newRole).lets}`}
            tone="accent"
            testId="share-links-new"
            disabled={busy}
            onClick={create}
          />
        </div>
      )}
      {rows.length > 0 && (
        <ul className={styles.links} data-testid="share-links">
          {rows.map((row) => {
            const ref = refOf(row.id);
            if (!ref) return null;
            const kind = kinds.of(row.role);
            const address = calls.address(ref, kind.page);
            return (
              <li key={row.id} className={styles.link} data-testid="share-link" data-link-id={row.id} data-role={row.role}>
                <p className={styles.address} data-testid="share-link-url">
                  {address}
                </p>
                <div className={styles.linkActions}>
                  <Picker
                    label="Right"
                    testId="share-link-role"
                    value={row.role}
                    options={kinds.options}
                    disabled={busy}
                    onChange={(value) => kinds.has(value) && change(row, value)}
                  />
                  <IconButton
                    icon={icons[kind.icon] ?? icons.copy}
                    label={`Copy ${kind.caption.toLowerCase()} link: it ${kind.lets}`}
                    testId="share-link-copy"
                    disabled={row.busy}
                    onClick={() => void copy(row.id, address)}
                  />
                  <IconButton
                    icon={row.armed ? confirmIcon : removeIcon}
                    label={row.armed ? 'Press again to remove this link' : 'Remove this link'}
                    tone={row.armed ? 'accent' : undefined}
                    testId="share-link-remove"
                    disabled={busy}
                    onClick={() => remove(row.id)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > 0 && (
        <div className={styles.row}>
          <p className={styles.words}>
            {state.armed === ALL_LINKS ? 'Press again: every link stops working.' : 'Only you: remove every link.'}
          </p>
          <IconButton
            icon={state.armed === ALL_LINKS ? confirmIcon : removeIcon}
            label={state.armed === ALL_LINKS ? 'Press again to remove every link' : 'Only you: remove every link'}
            tone={state.armed === ALL_LINKS ? 'accent' : undefined}
            testId="share-links-only-you"
            disabled={busy}
            onClick={() => remove(ALL_LINKS)}
          />
        </div>
      )}
      {state.loaded && rows.length === 0 && !busy && (
        <p className={styles.words} data-testid="share-pop-off">
          Only you can open it. Make a new link to share it.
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

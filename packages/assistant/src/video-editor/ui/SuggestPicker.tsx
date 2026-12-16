import {
  type ComponentType,
  Fragment,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { IconButton } from '../components/IconButton';
import { IconClose } from '../components/icons';
import { installedHost } from '../cutting-room/host/current';
import { HighlightWhenLoaded, rankSearchWhenLoaded, useRankSearchLoaded } from '../search/deferred-rank';
import type { Ranked } from '../search/rank';
import { placePopover, placeSheet, showOnTopLayer, wantsSheet } from './place-popover';
import { currentPointerKind, usePointerKind } from './pointerKind';
import { PICKER_CSS } from './suggestStyles';
import { focusCameFromTab } from './tab-focus';
import { followTouchTap, isFingerPress } from './touch-tap';
import { useSheetDismiss } from './use-sheet-dismiss';

type GlossaryProps = { readonly term: string };

function HostGlossary({ term }: Readonly<GlossaryProps>): JSX.Element | null {
  const Glossary = installedHost()?.help?.Glossary as ComponentType<GlossaryProps> | undefined;
  return Glossary ? <Glossary term={term} /> : null;
}

export type Thumbnail =
  | { kind: 'color'; value: string }
  | { kind: 'image'; src: string }
  | { kind: 'icon'; render: (props: { size?: number }) => JSX.Element };

export type SuggestOption = {
  value: string;
  label: string;
  group?: string;
  hint?: string;
  keywords?: string;
  thumbnail?: Thumbnail;
  disabled?: boolean;
};

const LABEL_FIELD = 0;
const HINT_FIELD = 1;

export function optionFields(option: SuggestOption): string[] {
  return [option.label, option.hint ?? '', option.keywords ?? '', option.group ?? '', option.value];
}

function Chip({ thumbnail }: Readonly<{ thumbnail?: Thumbnail }>) {
  if (!thumbnail) return null;
  if (thumbnail.kind === 'color') {
    return <span className="sp-chip" style={{ background: thumbnail.value }} />;
  }
  if (thumbnail.kind === 'image') {
    return <span className="sp-chip" style={{ backgroundImage: `url(${thumbnail.src})` }} />;
  }
  const Icon = thumbnail.render;
  return (
    <span className="sp-chip sp-chip--icon">
      <Icon size={15} />
    </span>
  );
}

function qualified(option: SuggestOption | null): string {
  if (!option) return '';
  return option.group ? `${option.group} · ${option.label}` : option.label;
}

function closedText(option: SuggestOption | null, nameOnly: boolean): string {
  return nameOnly ? (option?.label ?? '') : qualified(option);
}

function activeDescendantId(open: boolean, baseId: string, active: number, present: boolean): string | undefined {
  return open && present ? `${baseId}-opt-${active}` : undefined;
}

function browsedValueOf(open: boolean, browsed: boolean, disabled: boolean, option: SuggestOption | undefined): string | null {
  if (!open || !browsed || disabled || !option || option.disabled) return null;
  return option.value;
}

function SearchBox({
  testId,
  label,
  listId,
  activeDescendant,
  query,
  coarse,
  sheet,
  onQuery,
  onKeyDown,
}: Readonly<{
  testId: string;
  label: string;
  listId: string;
  activeDescendant: string | undefined;
  query: string;
  coarse: boolean;
  sheet: boolean;
  onQuery: (value: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}>): JSX.Element | null {
  if (!coarse && !sheet) return null;
  return (
    <div className="sp-search">
      <input
        type="search"
        className="sp-search-input"
        data-testid={`${testId}-search`}
        aria-label={`Search ${label}`}
        aria-controls={listId}
        aria-activedescendant={activeDescendant}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        placeholder="Type to search"
        value={query}
        onChange={(event) => onQuery(event.target.value)}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}

function OptionList({
  listId,
  baseId,
  testId,
  listRef,
  query,
  filtered,
  value,
  active,
  tapCommits,
  onCommit,
  onBrowse,
}: Readonly<{
  listId: string;
  baseId: string;
  testId: string;
  listRef: RefObject<HTMLUListElement>;
  query: string;
  filtered: Ranked<SuggestOption>[];
  value: string;
  active: number;
  tapCommits: boolean;
  onCommit: (option: SuggestOption) => void;
  onBrowse: (index: number) => void;
}>): JSX.Element {
  return (
    <ul className="sp-list" id={listId} role="listbox" ref={listRef}>
      {filtered.length === 0 && (
        <li className="sp-empty" role="presentation">
          No match for “{query}”
        </li>
      )}
      {filtered.map(({ item: option, ranges }, i) => (
        <Fragment key={option.value}>
          {option.group && option.group !== filtered[i - 1]?.item.group && (
            <li className="sp-group" role="presentation">
              {option.group}
            </li>
          )}
          <li
            id={`${baseId}-opt-${i}`}
            role="option"
            aria-selected={option.value === value}
            aria-label={qualified(option)}
            aria-disabled={option.disabled}
            data-active={i === active}
            data-testid={`${testId}-option-${option.value}`}
            className="sp-option"
            onMouseDown={
              tapCommits
                ? undefined
                : (event) => {
                    event.preventDefault();
                    onCommit(option);
                  }
            }
            onClick={tapCommits ? () => onCommit(option) : undefined}
            onMouseEnter={() => onBrowse(i)}
          >
            <Chip thumbnail={option.thumbnail} />
            <span className="sp-option-text">
              <span className="sp-option-label">
                <HighlightWhenLoaded text={option.label} ranges={ranges} field={LABEL_FIELD} markClass="sp-hit" />
              </span>
              {option.hint && (
                <span className="sp-hint">
                  <HighlightWhenLoaded text={option.hint} ranges={ranges} field={HINT_FIELD} markClass="sp-hit" />
                </span>
              )}
            </span>
          </li>
        </Fragment>
      ))}
    </ul>
  );
}

function FitBox({
  sizedBy,
  nameOnly,
  children,
}: Readonly<{ sizedBy: SuggestOption[] | null; nameOnly: boolean; children: ReactNode }>): JSX.Element {
  if (!sizedBy) return <>{children}</>;
  return (
    <span className="sp-fit">
      {sizedBy.map((option) => (
        <span key={option.value} className="sp-fit-size" aria-hidden="true">
          {closedText(option, nameOnly)}
        </span>
      ))}
      {children}
    </span>
  );
}

const SAME_PRESS_MS = 300;

function pickerMode(coarse: boolean): 'dropdown' | 'suggest' {
  return coarse ? 'dropdown' : 'suggest';
}

function labelClass(hideLabel: boolean): string {
  return hideLabel ? 'sp-label sp-label--hidden' : 'sp-label';
}

function triggerClass(wrapValue: boolean): string {
  return wrapValue ? 'sp-input sp-trigger sp-trigger--wrap' : 'sp-input sp-trigger';
}

export function SuggestPicker({
  label,
  hideLabel = false,
  infoBeside = false,
  options,
  value,
  onChange,
  testId,
  placeholder,
  help,
  glossary,
  info,
  clearOnSelect = false,
  emptyLabel = '',
  disabled = false,
  compact = false,
  wrapValue = false,
  fitOptions = false,
  closedShowsNameOnly = false,
  createAction,
  onBrowse,
}: Readonly<{
  label: string;
  hideLabel?: boolean;
  infoBeside?: boolean;
  options: SuggestOption[];
  value: string;
  onChange: (value: string) => void;
  testId: string;
  placeholder?: string;
  help?: string;
  glossary?: string;
  info?: string;
  clearOnSelect?: boolean;
  emptyLabel?: string;
  disabled?: boolean;
  compact?: boolean;
  wrapValue?: boolean;
  fitOptions?: boolean;
  closedShowsNameOnly?: boolean;
  createAction?: (props: { toggle: () => void; expanded: boolean }) => ReactNode;
  onBrowse?: (value: string | null) => void;
}>): JSX.Element {
  const baseId = useId();
  const listId = `${baseId}-list`;
  const [open, setOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const controlRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const pressedWhileOpen = useRef(false);
  const openedByPressAt = useRef(0);
  const [sheet, setSheet] = useState(false);
  const coarse = usePointerKind() === 'coarse' || wrapValue;
  const tapCommits = coarse || sheet;

  const show = useCallback(() => {
    if (!openRef.current) setSheet(!compact && wantsSheet(currentPointerKind() === 'coarse'));
    setOpen(true);
  }, [compact]);
  const close = useCallback(() => setOpen(false), []);
  const toggle = () => (open ? close() : show());

  useSheetDismiss(open && !disabled && sheet, close, () => document.getElementById(`${baseId}-input`));

  const selected = options.find((o) => o.value === value) ?? null;
  const displayValue = clearOnSelect ? emptyLabel : closedText(selected, closedShowsNameOnly);
  const rankLoaded = useRankSearchLoaded();
  const filtered: Ranked<SuggestOption>[] = useMemo(
    () => rankSearchWhenLoaded(options, open ? query : '', optionFields),
    [open, options, query, rankLoaded],
  );

  useEffect(() => {
    setQuery('');
  }, [coarse]);

  useLayoutEffect(() => {
    if (coarse || !openRef.current) return;
    document.getElementById(`${baseId}-input`)?.focus({ preventScroll: true });
  }, [coarse, baseId]);

  useEffect(() => {
    setActive((i) => (i >= filtered.length ? 0 : i));
  }, [filtered.length]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const root = rootRef.current;
    if (!root) return undefined;
    const onEscape = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      setQuery('');
    };
    root.addEventListener('keydown', onEscape, true);
    return () => root.removeEventListener('keydown', onEscape, true);
  }, [open]);

  const place = useCallback(() => {
    if (sheetRef.current) {
      placeSheet(sheetRef.current);
      return;
    }
    const pop = popRef.current;
    const list = listRef.current;
    const control = controlRef.current;
    if (!pop || !list || !control) return;
    placePopover(control.getBoundingClientRect(), pop, list, compact);
  }, [compact]);

  useLayoutEffect(() => {
    if (!open || disabled) return;
    const dialog = sheetRef.current;
    if (dialog && !dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
    if (popRef.current) showOnTopLayer(popRef.current);
    place();
  }, [open, disabled, sheet, filtered, place]);

  useEffect(() => {
    if (!open) return;
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && popRef.current?.contains(event.target)) return;
      place();
    };
    const vv = window.visualViewport;
    window.addEventListener('resize', place);
    window.addEventListener('scroll', onScroll, true);
    vv?.addEventListener('resize', place);
    vv?.addEventListener('scroll', place);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', onScroll, true);
      vv?.removeEventListener('resize', place);
      vv?.removeEventListener('scroll', place);
    };
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector(`[data-active="true"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const browsed = useRef(false);
  const browseTo = useCallback((i: number) => {
    browsed.current = true;
    setActive(i);
  }, []);
  const browsedValue = browsedValueOf(open, browsed.current, disabled, filtered[active]?.item);
  const onBrowseRef = useRef(onBrowse);
  onBrowseRef.current = onBrowse;
  useEffect(() => {
    if (browsedValue !== null) onBrowseRef.current?.(browsedValue);
  }, [browsedValue]);
  useEffect(() => {
    if (open || !browsed.current) return;
    browsed.current = false;
    onBrowseRef.current?.(null);
  }, [open]);

  const commit = useCallback(
    (option: SuggestOption) => {
      if (option.disabled) return;
      onChange(option.value);
      setOpen(false);
      setQuery('');
      if (clearOnSelect) setActive(0);
    },
    [onChange, clearOnSelect],
  );

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return show();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      browsed.current = true;
      setActive((i) => (i + step + filtered.length) % Math.max(filtered.length, 1));
    } else if (event.key === 'Home' && open) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End' && open) {
      event.preventDefault();
      setActive(Math.max(filtered.length - 1, 0));
    } else if (event.key === 'Enter') {
      if (open && filtered[active]) {
        event.preventDefault();
        commit(filtered[active].item);
      }
    }
  };

  const activeDescendant = activeDescendantId(open, baseId, active, filtered[active] !== undefined);

  const searchBox = (
    <SearchBox
      testId={testId}
      label={label}
      listId={listId}
      activeDescendant={activeDescendant}
      query={query}
      coarse={coarse}
      sheet={sheet}
      onQuery={setQuery}
      onKeyDown={onKeyDown}
    />
  );

  const optionList = (
    <OptionList
      listId={listId}
      baseId={baseId}
      testId={testId}
      listRef={listRef}
      query={query}
      filtered={filtered}
      value={value}
      active={active}
      tapCommits={tapCommits}
      onCommit={commit}
      onBrowse={browseTo}
    />
  );

  const trailing = () => {
    if (createAction) {
      return (
        <span className="sp-action">
          {createAction({
            toggle: () => {
              if (!disabled) toggle();
            },
            expanded: open,
          })}
        </span>
      );
    }
    if (compact) {
      return (
        <span className="sp-caret sp-caret--glyph" aria-hidden="true">
          ▾
        </span>
      );
    }
    return (
      <button type="button" className="sp-caret" tabIndex={-1} aria-hidden="true" disabled={disabled} onClick={toggle}>
        ▾
      </button>
    );
  };

  return (
    <div
      className="sp"
      ref={rootRef}
      data-testid={`${testId}-root`}
      data-mode={pickerMode(coarse)}
      data-info-beside={infoBeside ? 'true' : undefined}
      data-fit={fitOptions ? 'true' : undefined}
    >
      <style>{PICKER_CSS}</style>

      <div className="sp-labelRow">
        <label id={`${baseId}-label`} className={labelClass(hideLabel)} htmlFor={`${baseId}-input`}>
          {label}
        </label>
        {glossary && <HostGlossary term={glossary} />}
        {info && (
          <button
            type="button"
            className="sp-info-btn"
            data-testid={`${testId}-info`}
            aria-label={`About ${label}`}
            aria-expanded={infoOpen}
            aria-controls={`${baseId}-info`}
            onClick={() => setInfoOpen((v) => !v)}
          >
            ?
          </button>
        )}
      </div>

      <div
        className="sp-control"
        ref={controlRef}
        onClick={(event) => {
          if (event.target !== event.currentTarget || disabled) return;
          document.getElementById(`${baseId}-input`)?.focus({ preventScroll: true });
          if (!openRef.current) show();
        }}
      >
        {!open && <Chip thumbnail={selected?.thumbnail} />}
        <FitBox sizedBy={fitOptions ? options : null} nameOnly={closedShowsNameOnly}>
          {coarse ? (
            <button
              type="button"
              id={`${baseId}-input`}
              data-testid={testId}
              className={triggerClass(wrapValue)}
              role="combobox"
              disabled={disabled}
              aria-expanded={open}
              aria-controls={listId}
              aria-haspopup="listbox"
              aria-labelledby={`${baseId}-label ${baseId}-input`}
              aria-activedescendant={activeDescendant}
              data-empty={displayValue ? undefined : 'true'}
              onClick={() => {
                if (open && performance.now() - openedByPressAt.current < SAME_PRESS_MS) return;
                toggle();
              }}
              onKeyDown={onKeyDown}
            >
              {displayValue || placeholder || ''}
            </button>
          ) : (
            <input
              id={`${baseId}-input`}
              data-testid={testId}
              className="sp-input"
              role="combobox"
              disabled={disabled}
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeDescendant}
              autoComplete="off"
              spellCheck={false}
              placeholder={placeholder}
              value={open ? query : displayValue}
              onPointerDown={(event) => {
                pressedWhileOpen.current = openRef.current;
                if (!isFingerPress(event)) return;
                event.preventDefault();
                if (openRef.current) return;
                followTouchTap(event, () => {
                  openedByPressAt.current = performance.now();
                  show();
                });
              }}
              onFocus={() => {
                if (!focusCameFromTab()) show();
              }}
              onClick={() => (pressedWhileOpen.current ? close() : show())}
              onChange={(event) => {
                setQuery(event.target.value);
                show();
              }}
              onKeyDown={onKeyDown}
            />
          )}
        </FitBox>
        {trailing()}
      </div>

      {open &&
        !disabled &&
        (sheet ? (
          <dialog
            ref={sheetRef}
            className="sp-pop sp-sheet"
            data-mode="dropdown"
            data-testid={`${testId}-sheet`}
            aria-labelledby={`${baseId}-sheet-title`}
            onCancel={(event) => {
              event.preventDefault();
              close();
            }}
            onClickCapture={(event) => {
              if (performance.now() - openedByPressAt.current >= SAME_PRESS_MS) return;
              event.stopPropagation();
              event.preventDefault();
            }}
            onClick={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <div className="sp-sheet-head">
              <h2 className="sp-sheet-title" id={`${baseId}-sheet-title`}>
                {label}
              </h2>
              <IconButton icon={IconClose} label={`Close ${label}`} tooltip={false} testId={`${testId}-close`} onClick={close} />
            </div>
            {searchBox}
            {optionList}
          </dialog>
        ) : (
          <div className="sp-pop" ref={popRef} data-mode={pickerMode(coarse)}>
            {searchBox}
            {optionList}
          </div>
        ))}

      {help && <p className="sp-help">{help}</p>}

      {info && infoOpen && (
        <p className="sp-info" id={`${baseId}-info`} data-testid={`${testId}-info-text`}>
          {info}
        </p>
      )}
    </div>
  );
}

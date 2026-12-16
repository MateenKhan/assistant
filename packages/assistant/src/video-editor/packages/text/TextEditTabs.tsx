import { useState } from 'react';
import { IconButton } from '../../components/IconButton';
import {
  type CaptionItem,
  type CaptionStyleRow,
  type Placement,
  type StylePart,
  type TextItem,
  type TextPiece,
  textKit,
  textParts,
} from './host-port';
import { MotionPicker } from './MotionPicker';
import { PlacementRows } from './PlacementRows';
import { SectionPicker } from './SectionPicker';
import { TemplatesBlock } from './TemplatesBlock';
import styles from './text.module.css';
import { captionSections, FIRST_SECTION, FIRST_STYLE_PART, styleParts, type TextSectionId, textSections } from './text-sections';
import { applyTextFilm, currentTextFilm, newTextId } from './text-store';

const SPLIT_LABEL = 'Split into captions at sentence ends or every few words';
const SPLIT_UNAVAILABLE = 'These words already fit one caption, or the caption is too short to share';
const KEEP = (): void => undefined;

const remembered: { section: TextSectionId; stylePart: StylePart } = { section: FIRST_SECTION, stylePart: FIRST_STYLE_PART };

function setContent(pieceId: string, content: TextItem): void {
  applyTextFilm(textKit().setTextContent(currentTextFilm(), pieceId, content));
}

function setTemplate(pieceId: string, content: TextItem, placement: Placement): void {
  const kit = textKit();
  applyTextFilm(kit.setTextPlacement(kit.setTextContent(currentTextFilm(), pieceId, content), pieceId, placement));
}

function WordsArea({
  prefix,
  value,
  onWords,
}: Readonly<{
  prefix: string;
  value: string;
  onWords: (words: string) => void;
}>): JSX.Element {
  return (
    <textarea
      className={textParts().classes.words}
      data-testid={`${prefix}-words`}
      aria-label="Words"
      rows={2}
      value={value}
      onChange={(event) => onWords(event.target.value)}
    />
  );
}

function LettersPart({ value, change }: Readonly<{ value: TextItem; change: (next: TextItem) => void }>): JSX.Element {
  const { SwatchRow, AlignRow, StyleControls, ColourPicker, LineStyleRows } = textParts();
  const patch = (part: Partial<TextItem>): void => change({ ...value, ...part });
  return (
    <>
      <span className={textParts().classes.label}>Colour</span>
      <SwatchRow
        label="Colour"
        testId="animate-text-colour"
        value={value.colour}
        ColourPicker={ColourPicker}
        onPick={(colour) => patch({ colour })}
      />
      <AlignRow testId="animate-text-align" value={value.align} onPick={(align) => patch({ align })} />
      <StyleControls value={value} onChange={change} onDone={KEEP} ColourPicker={ColourPicker} part="letters" />
      {LineStyleRows && <LineStyleRows value={value} onChange={change} ColourPicker={ColourPicker} />}
    </>
  );
}

function StyleSection({ value, change }: Readonly<{ value: TextItem; change: (next: TextItem) => void }>): JSX.Element {
  const [part, setPart] = useState<StylePart>(remembered.stylePart);
  const { StyleControls, ColourPicker } = textParts();
  const choose = (next: StylePart): void => {
    remembered.stylePart = next;
    setPart(next);
  };
  return (
    <SectionPicker
      label="Style part"
      level="child"
      testId="animate-text-style-parts"
      sections={styleParts(textKit().icons)}
      value={part}
      onChange={choose}
    >
      {part === 'letters' ? (
        <LettersPart value={value} change={change} />
      ) : (
        <StyleControls value={value} onChange={change} onDone={KEEP} ColourPicker={ColourPicker} part={part} />
      )}
    </SectionPicker>
  );
}

function TextSection({ section, piece, value }: Readonly<{ section: TextSectionId; piece: TextPiece; value: TextItem }>): JSX.Element {
  const { TitleTiles, FontList } = textParts();
  const change = (next: TextItem): void => setContent(piece.id, next);
  if (section === 'looks')
    return (
      <>
        <TitleTiles value={value} onTemplate={(content, placement) => setTemplate(piece.id, content, placement)} onDone={KEEP} />
        <TemplatesBlock pieceId={piece.id} />
      </>
    );
  if (section === 'font')
    return <FontList testId="animate-text-fonts" value={value.fontId} onPick={(fontId) => change({ ...value, fontId })} />;
  if (section === 'style') return <StyleSection value={value} change={change} />;
  return <MotionPicker prefix="animate-text" value={value} spoken={false} onChange={change} />;
}

function CaptionSection({
  section,
  piece,
  value,
}: Readonly<{ section: TextSectionId; piece: TextPiece; value: CaptionItem }>): JSX.Element {
  const kit = textKit();
  const { SwatchRow, AlignRow, FontList, CaptionStyleTile } = textParts();
  const change = (next: CaptionItem): void => setContent(piece.id, next);
  const patch = (part: Partial<CaptionItem>): void => change({ ...value, ...part });
  const chooseStyle = (row: CaptionStyleRow): void =>
    change({
      ...value,
      colour: row.colour,
      fontId: row.fontId ?? value.fontId,
      caption: { styleId: row.id, highlight: row.highlight },
      motion: row.motion,
    });
  if (section === 'colours')
    return (
      <>
        <span className={textParts().classes.label}>Text colour</span>
        <SwatchRow label="Text colour" testId="animate-caption-colour" value={value.colour} onPick={(colour) => patch({ colour })} />
        <span className={textParts().classes.label}>Highlight colour</span>
        <SwatchRow
          label="Highlight colour"
          testId="animate-caption-highlight"
          value={value.caption.highlight}
          onPick={(highlight) => patch({ caption: { ...value.caption, highlight } })}
        />
        <AlignRow testId="animate-caption-align" value={value.align} onPick={(align) => patch({ align })} />
      </>
    );
  if (section === 'looks')
    return (
      <div className={textParts().classes.tiles} role="group" aria-label="Caption style" data-testid="animate-caption-styles">
        {kit.captionStyles.map((row) => (
          <CaptionStyleTile
            key={row.id}
            row={row}
            fontId={value.fontId}
            chosen={value.caption.styleId === row.id}
            onChoose={() => chooseStyle(row)}
          />
        ))}
      </div>
    );
  if (section === 'font') return <FontList testId="animate-caption-fonts" value={value.fontId} onPick={(fontId) => patch({ fontId })} />;
  return <MotionPicker prefix="animate-caption" value={value} spoken onChange={(next) => change({ ...next, caption: value.caption })} />;
}

function CaptionSplit({ piece }: Readonly<{ piece: TextPiece }>): JSX.Element {
  const kit = textKit();
  const splitReason = kit.canSplitCaption(piece) ? null : SPLIT_UNAVAILABLE;
  return (
    <div className={textParts().classes.actions}>
      <IconButton
        icon={kit.icons.split}
        label={splitReason ?? SPLIT_LABEL}
        disabled={splitReason !== null}
        testId="animate-caption-split"
        onClick={() => applyTextFilm(kit.splitCaption(currentTextFilm(), piece.id, newTextId))}
      />
    </div>
  );
}

export function TextEditTabs({ piece }: Readonly<{ piece: TextPiece }>): JSX.Element {
  const [section, setSection] = useState<TextSectionId>(remembered.section);
  const kit = textKit();
  const content = piece.content;
  const caption = kit.isCaption(content);
  const sections = caption ? captionSections(kit.icons) : textSections(kit.icons);
  const shown = sections.some((each) => each.id === section) ? section : FIRST_SECTION;
  const prefix = caption ? 'animate-caption' : 'animate-text';
  const choose = (next: TextSectionId): void => {
    remembered.section = next;
    setSection(next);
  };
  const body = (): JSX.Element => {
    if (shown === 'place') return <PlacementRows piece={piece} />;
    if (kit.isCaption(content)) return <CaptionSection section={shown} piece={piece} value={content} />;
    return <TextSection section={shown} piece={piece} value={content} />;
  };
  return (
    <div className={`${styles.panel} ${styles.compact} ${textParts().classes.tokens}`} data-testid="animate-text-edit" data-tab={shown}>
      <WordsArea prefix={prefix} value={content.words} onWords={(words) => setContent(piece.id, { ...content, words })} />
      {caption && <CaptionSplit piece={piece} />}
      <SectionPicker label="Text tools" level="parent" testId="animate-text-sections" sections={sections} value={shown} onChange={choose}>
        {body()}
      </SectionPicker>
    </div>
  );
}

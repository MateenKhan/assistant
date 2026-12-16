export type FilmCodec = {
  readonly current: () => unknown;
  readonly apply: (data: unknown) => boolean;
  readonly open: (data: unknown) => Promise<boolean>;
  readonly fileName: () => string;
  readonly saveFile: (text: string, fileName: string) => void;
  readonly watch: (changed: () => void) => readonly (() => void)[];
};

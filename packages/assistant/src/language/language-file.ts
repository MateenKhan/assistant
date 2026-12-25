export type TextDirection = 'ltr' | 'rtl';

export type LanguageFile = {
  readonly version: number;
  readonly language: string;
  readonly direction?: string;
  readonly strings: Readonly<Record<string, string>>;
};

export type TextValues = Readonly<Record<string, string | number>>;

export type TextByKey = { readonly key: string; readonly values?: TextValues };

export type Text = string | TextByKey;

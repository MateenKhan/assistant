export type TextDirection = 'ltr' | 'rtl';

export type LanguageFile = {
  readonly version: 1;
  readonly language: string;
  readonly direction?: TextDirection;
  readonly strings: Readonly<Record<string, string>>;
};

export type TextValues = Readonly<Record<string, string | number>>;

export type TextByKey = { readonly key: string; readonly values?: TextValues };

export type Text = string | TextByKey;

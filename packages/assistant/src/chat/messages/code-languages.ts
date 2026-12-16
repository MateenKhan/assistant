import type { Grammar, TokenRule } from './highlight';

export type CodeLanguage = {
  readonly id: string;
  readonly label: string;
  readonly aliases: readonly string[];
  readonly grammar: Grammar;
};

const words = (list: string): string => String.raw`\b(?:${list.trim().split(/\s+/).join('|')})\b`;

const SLASH_COMMENTS: TokenRule = { role: 'comment', source: String.raw`\/\/[^\n]*|\/\*[\s\S]*?\*\/` };
const BLOCK_COMMENTS: TokenRule = { role: 'comment', source: String.raw`\/\*[\s\S]*?\*\/` };
const MARKUP_COMMENTS: TokenRule = { role: 'comment', source: String.raw`<!--[\s\S]*?-->` };
const QUOTED: TokenRule = { role: 'string', source: String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'` };
const TEMPLATE: TokenRule = { role: 'string', source: String.raw`\`(?:\\.|[^\`\\])*\`` };
const TAGS: TokenRule = { role: 'keyword', source: String.raw`<\/?[A-Za-z][\w.-]*|\/?>` };

const JS_WORDS = `break case catch class const continue debugger default delete do else export extends finally for
  function if import in instanceof let new return super switch this throw try typeof var void while with yield async
  await of from as static get set null undefined true false`;
const TS_WORDS = `${JS_WORDS} interface type enum implements namespace declare readonly private protected public
  abstract keyof infer is satisfies unknown never any string number boolean`;
const JAVA_WORDS = `abstract boolean break byte case catch char class const continue default do double else enum
  extends final finally float for if implements import instanceof int interface long new package private protected
  public return short static super switch this throw throws try void volatile while null true false var record`;
const SQL_WORDS = `select from where insert into values update set delete create table alter drop index join left
  right inner outer on group by order having limit offset as and or not null is in like between distinct union all
  case when then else end primary key foreign references default`;
const SHELL_WORDS = `if then else elif fi for while until do done case esac function in return export local readonly
  echo cd exit set unset source`;

const JS: Grammar = { rules: [SLASH_COMMENTS, QUOTED, TEMPLATE, { role: 'keyword', source: words(JS_WORDS) }] };
const TS: Grammar = { rules: [SLASH_COMMENTS, QUOTED, TEMPLATE, { role: 'keyword', source: words(TS_WORDS) }] };
const TSX: Grammar = { rules: [...TS.rules, TAGS] };

export const CODE_LANGUAGES: readonly CodeLanguage[] = [
  { id: 'typescript', label: 'TypeScript', aliases: ['ts', 'typescript', 'mts', 'cts'], grammar: TS },
  { id: 'javascript', label: 'JavaScript', aliases: ['js', 'javascript', 'mjs', 'cjs'], grammar: JS },
  { id: 'tsx', label: 'React', aliases: ['tsx', 'jsx', 'react'], grammar: TSX },
  {
    id: 'json',
    label: 'JSON',
    aliases: ['json', 'jsonc'],
    grammar: { rules: [SLASH_COMMENTS, QUOTED, { role: 'keyword', source: words('true false null') }] },
  },
  {
    id: 'css',
    label: 'CSS',
    aliases: ['css', 'scss'],
    grammar: {
      rules: [BLOCK_COMMENTS, QUOTED, { role: 'keyword', source: String.raw`@[\w-]+|!important|-?-?[a-z][\w-]*(?=\s*:[^:{]*;)` }],
    },
  },
  {
    id: 'html',
    label: 'HTML',
    aliases: ['html', 'xml', 'svg'],
    grammar: { rules: [MARKUP_COMMENTS, QUOTED, TAGS] },
  },
  {
    id: 'java',
    label: 'Java',
    aliases: ['java'],
    grammar: { rules: [SLASH_COMMENTS, QUOTED, { role: 'keyword', source: words(JAVA_WORDS) }] },
  },
  {
    id: 'sql',
    label: 'SQL',
    aliases: ['sql'],
    grammar: {
      rules: [{ role: 'comment', source: String.raw`--[^\n]*|\/\*[\s\S]*?\*\/` }, QUOTED, { role: 'keyword', source: words(SQL_WORDS) }],
      flags: 'i',
    },
  },
  {
    id: 'markdown',
    label: 'Markdown',
    aliases: ['md', 'markdown'],
    grammar: {
      rules: [
        MARKUP_COMMENTS,
        { role: 'string', source: String.raw`\`[^\`\n]*\`` },
        { role: 'keyword', source: String.raw`^#{1,6} [^\n]*|^\s*(?:[-*+]|\d+\.)(?= )|\*\*[^*\n]+\*\*` },
      ],
      flags: 'm',
    },
  },
  {
    id: 'shell',
    label: 'Shell',
    aliases: ['sh', 'shell', 'bash', 'zsh', 'console'],
    grammar: { rules: [{ role: 'comment', source: String.raw`#[^\n]*` }, QUOTED, { role: 'keyword', source: words(SHELL_WORDS) }] },
  },
];

const BY_ALIAS = new Map<string, CodeLanguage>(
  CODE_LANGUAGES.flatMap((language) => language.aliases.map((alias) => [alias, language] as const)),
);

export function findCodeLanguage(tag: string): CodeLanguage | undefined {
  return BY_ALIAS.get(tag.trim().toLowerCase());
}

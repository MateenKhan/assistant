export type FontKind = 'cursive' | 'serif' | 'sans' | 'display';

export type FontLicence = 'SIL Open Font License 1.1' | 'Apache License 2.0';

export const ALLOWED_FONT_LICENCES: readonly FontLicence[] = ['SIL Open Font License 1.1', 'Apache License 2.0'];

type FileAddress = () => Promise<{ default: string }>;

export interface FontRow {
  readonly id: string;
  readonly name: string;
  readonly family: string;
  readonly kind: FontKind;
  readonly licence: FontLicence;
  readonly packageName: string;
  readonly fileAddress: FileAddress;
}

const OFL: FontLicence = 'SIL Open Font License 1.1';
const APACHE: FontLicence = 'Apache License 2.0';

export const FONT_CATALOGUE: readonly FontRow[] = [
  { id: 'great-vibes', name: 'Great Vibes', family: 'Great Vibes', kind: 'cursive', licence: OFL, packageName: '@fontsource/great-vibes', fileAddress: () => import('@fontsource/great-vibes/files/great-vibes-latin-400-normal.woff2?url') },
  { id: 'dancing-script', name: 'Dancing Script', family: 'Dancing Script', kind: 'cursive', licence: OFL, packageName: '@fontsource/dancing-script', fileAddress: () => import('@fontsource/dancing-script/files/dancing-script-latin-400-normal.woff2?url') },
  { id: 'pacifico', name: 'Pacifico', family: 'Pacifico', kind: 'cursive', licence: OFL, packageName: '@fontsource/pacifico', fileAddress: () => import('@fontsource/pacifico/files/pacifico-latin-400-normal.woff2?url') },
  { id: 'sacramento', name: 'Sacramento', family: 'Sacramento', kind: 'cursive', licence: OFL, packageName: '@fontsource/sacramento', fileAddress: () => import('@fontsource/sacramento/files/sacramento-latin-400-normal.woff2?url') },
  { id: 'allura', name: 'Allura', family: 'Allura', kind: 'cursive', licence: OFL, packageName: '@fontsource/allura', fileAddress: () => import('@fontsource/allura/files/allura-latin-400-normal.woff2?url') },
  { id: 'parisienne', name: 'Parisienne', family: 'Parisienne', kind: 'cursive', licence: OFL, packageName: '@fontsource/parisienne', fileAddress: () => import('@fontsource/parisienne/files/parisienne-latin-400-normal.woff2?url') },
  { id: 'satisfy', name: 'Satisfy', family: 'Satisfy', kind: 'cursive', licence: APACHE, packageName: '@fontsource/satisfy', fileAddress: () => import('@fontsource/satisfy/files/satisfy-latin-400-normal.woff2?url') },
  { id: 'kaushan-script', name: 'Kaushan Script', family: 'Kaushan Script', kind: 'cursive', licence: OFL, packageName: '@fontsource/kaushan-script', fileAddress: () => import('@fontsource/kaushan-script/files/kaushan-script-latin-400-normal.woff2?url') },
  { id: 'playfair-display', name: 'Playfair Display', family: 'Playfair Display', kind: 'serif', licence: OFL, packageName: '@fontsource/playfair-display', fileAddress: () => import('@fontsource/playfair-display/files/playfair-display-latin-400-normal.woff2?url') },
  { id: 'cormorant-garamond', name: 'Cormorant Garamond', family: 'Cormorant Garamond', kind: 'serif', licence: OFL, packageName: '@fontsource/cormorant-garamond', fileAddress: () => import('@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff2?url') },
  { id: 'montserrat', name: 'Montserrat', family: 'Montserrat', kind: 'sans', licence: OFL, packageName: '@fontsource/montserrat', fileAddress: () => import('@fontsource/montserrat/files/montserrat-latin-400-normal.woff2?url') },
  { id: 'bebas-neue', name: 'Bebas Neue', family: 'Bebas Neue', kind: 'display', licence: OFL, packageName: '@fontsource/bebas-neue', fileAddress: () => import('@fontsource/bebas-neue/files/bebas-neue-latin-400-normal.woff2?url') },
  { id: 'inter', name: 'Inter', family: 'Inter', kind: 'sans', licence: OFL, packageName: '@fontsource/inter', fileAddress: () => import('@fontsource/inter/files/inter-latin-400-normal.woff2?url') },
];

export const FIRST_FONT: FontRow = FONT_CATALOGUE[0];

const FONT_BY_ID = new Map(FONT_CATALOGUE.map((row) => [row.id, row]));

export function fontRow(id: string): FontRow | undefined {
  return FONT_BY_ID.get(id);
}

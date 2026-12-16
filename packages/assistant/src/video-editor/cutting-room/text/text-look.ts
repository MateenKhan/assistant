export interface TextOutline {
  readonly colour: string;
  readonly widthPerBaseSize: number;
}

export interface TextShadow {
  readonly colour: string;
  readonly blurPerBaseSize: number;
  readonly dropPerBaseSize: number;
}

export interface BoxBorder {
  readonly colour: string;
  readonly widthPerBaseSize: number;
}

export interface TextBox {
  readonly colour: string;
  readonly paddingPerBaseSize: number;
  readonly radiusPerBaseSize: number;
  readonly opacityShare?: number;
  readonly roundnessShare?: number;
  readonly border?: BoxBorder | null;
}

export interface WordBox {
  readonly ink: string;
  readonly paddingPerBaseSize: number;
  readonly radiusPerBaseSize: number;
}

export interface TextLook {
  readonly upperCase: boolean;
  readonly bold: boolean;
  readonly outline: TextOutline | null;
  readonly shadow: TextShadow | null;
  readonly box: TextBox | null;
  readonly wordBox: WordBox | null;
}

export const PLAIN_LOOK: TextLook = { upperCase: false, bold: false, outline: null, shadow: null, box: null, wordBox: null };

import type { EditorAccount } from './contract';
import { filmSecondsLimit, passGate, useFilmSecondsLimit, useGateLocked } from './account';

export const ACCOUNT_GATE: EditorAccount = { passGate, useGateLocked, filmSecondsLimit, useFilmSecondsLimit };

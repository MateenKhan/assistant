import { create } from 'zustand';
import type { EditorGateId } from './contract';
import { editorHost } from './current';
import { lockedMark, OPEN_MARK, PAID_FILM_SECONDS as PLAN_FILM_SECONDS } from './plan';

export { PAID_FILM_SECONDS, FREE_FILM_SECONDS } from './plan';
export { useSessionStore, type SessionState, type SessionView } from './session';

export const VIDEO_FEATURE = 'capability.video';

export type Prompt = { readonly kind: string; readonly feature: string; readonly gate?: EditorGateId };

type GateStore = {
  readonly prompt: Prompt | null;
  readonly show: (prompt: Prompt) => void;
  readonly hide: () => void;
};

type PromptRoute = (prompt: Prompt, keep: (prompt: Prompt) => void) => void;

const keepPrompt: PromptRoute = (prompt, keep) => keep(prompt);

const PROMPT_ROUTES: Readonly<Record<string, PromptRoute>> = {
  'sign-in': () => editorHost().user?.signIn(),
};

export const useGateStore = create<GateStore>((set) => ({
  prompt: null,
  show: (prompt) => (PROMPT_ROUTES[prompt.kind] ?? keepPrompt)(prompt, (kept) => set({ prompt: kept })),
  hide: () => set({ prompt: null }),
}));

export function passGate(id: EditorGateId): boolean {
  return editorHost().plan.passGate(id);
}

export function useGateLocked(id: EditorGateId): boolean {
  return editorHost().plan.useGateLocked(id);
}

export function filmSecondsLimit(): number {
  return editorHost().plan.filmSecondsLimit();
}

export function useFilmSecondsLimit(): number {
  return editorHost().plan.useFilmSecondsLimit();
}

export function useGateMark(id: EditorGateId) {
  return editorHost().plan.useMark(id);
}

export function lengthMark(limitSeconds: number) {
  return limitSeconds < PLAN_FILM_SECONDS ? lockedMark(editorHost().lockedLink) : OPEN_MARK;
}

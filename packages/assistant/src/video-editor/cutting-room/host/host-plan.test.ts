import { describe, expect, it, vi } from 'vitest';
import type { EditorGateId, EditorPlan } from './contract';
import { editorHost, installEditorHost } from './current';
import { FREE_FILM_SECONDS, LOCKED_PLAN, lockedPlan, OPEN_PLAN, PAID_FILM_SECONDS } from './plan';
import { STANDALONE_HOST } from './standalone';

const PAID_GATES: readonly EditorGateId[] = ['film-hfr-export', 'film-event-list', 'film-music-maker'];
const OPEN_GATES: readonly EditorGateId[] = ['film-editor', 'film-export'];
const ZELVA_LINK = 'https://zelva.jugaaadi.com/app/video-editor/project?from=assistant-library';

describe('default host plan', () => {
  it('locks the three paid gates with the Zelva tooltip and link', () => {
    const plan = installEditorHost(STANDALONE_HOST).plan;
    for (const id of PAID_GATES) {
      const mark = plan.useMark(id);
      expect(mark.locked).toBe(true);
      expect(mark.href).toBe(ZELVA_LINK);
      expect(mark.tooltip).toContain('open-source');
      expect(mark.tooltip).toContain('Zelva');
      expect(plan.useGateLocked(id)).toBe(true);
    }
  });

  it('keeps the film editor and export open', () => {
    const plan = installEditorHost(STANDALONE_HOST).plan;
    for (const id of OPEN_GATES) {
      expect(plan.useMark(id)).toEqual({ locked: false, tooltip: null, href: null });
      expect(plan.passGate(id)).toBe(true);
    }
  });

  it('limits films to ten minutes', () => {
    installEditorHost(STANDALONE_HOST);
    expect(editorHost().plan.filmSecondsLimit()).toBe(600);
    expect(editorHost().plan.useFilmSecondsLimit()).toBe(FREE_FILM_SECONDS);
  });

  it('opens the link once when a locked gate is pressed', () => {
    const open = vi.fn();
    const host = installEditorHost({ name: 'app', lockedLink: { open } });
    expect(host.plan.passGate('film-hfr-export')).toBe(false);
    expect(open).toHaveBeenCalledWith(ZELVA_LINK);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('gives no link when the link is hidden', () => {
    const open = vi.fn();
    const host = installEditorHost({ name: 'app', lockedLink: { show: false, open } });
    for (const id of PAID_GATES) {
      const mark = host.plan.useMark(id);
      expect(mark.locked).toBe(true);
      expect(mark.href).toBeNull();
      expect(mark.tooltip).not.toContain('Zelva');
    }
    host.plan.onLocked('film-event-list');
    expect(open).not.toHaveBeenCalled();
  });

  it('unlocks everything with the open plan', () => {
    const host = installEditorHost({ name: 'app', plan: OPEN_PLAN });
    for (const id of [...PAID_GATES, ...OPEN_GATES]) {
      expect(host.plan.useMark(id).locked).toBe(false);
      expect(host.plan.passGate(id)).toBe(true);
    }
    expect(host.plan.filmSecondsLimit()).toBe(PAID_FILM_SECONDS);
    expect(PAID_FILM_SECONDS).toBe(3600);
  });

  it('still takes an account as the plan', () => {
    const host = installEditorHost({
      name: 'app',
      account: { passGate: () => true, useGateLocked: () => false, filmSecondsLimit: () => 42, useFilmSecondsLimit: () => 42 },
    });
    expect(host.plan.filmSecondsLimit()).toBe(42);
    expect(host.account).toBe(host.plan);
    expect(host.plan.useMark('film-music-maker').locked).toBe(false);
  });

  it('takes the host link on the default plan and on a host plan', () => {
    const own = { url: 'https://mine.example/pro', text: 'Mine has it.' };
    for (const shape of [{}, STANDALONE_HOST, { plan: LOCKED_PLAN }, { plan: lockedPlan() }]) {
      const open = vi.fn();
      const host = installEditorHost({ ...shape, name: 'app', lockedLink: { ...own, open } });
      for (const id of PAID_GATES) expect(host.plan.useMark(id)).toEqual({ locked: true, tooltip: own.text, href: own.url });
      for (const id of OPEN_GATES) expect(host.plan.useMark(id)).toEqual({ locked: false, tooltip: null, href: null });
      expect(host.plan.passGate('film-music-maker')).toBe(false);
      expect(open).toHaveBeenCalledWith(own.url);
      expect(open).toHaveBeenCalledTimes(1);
    }
  });

  it('hides the link on a host plan when the host link is hidden', () => {
    for (const shape of [STANDALONE_HOST, { plan: LOCKED_PLAN }]) {
      const open = vi.fn();
      const host = installEditorHost({ ...shape, name: 'app', lockedLink: { show: false, hiddenText: 'Not here.', open } });
      for (const id of PAID_GATES) expect(host.plan.useMark(id)).toEqual({ locked: true, tooltip: 'Not here.', href: null });
      expect(host.plan.passGate('film-event-list')).toBe(false);
      host.plan.onLocked('film-event-list');
      expect(open).not.toHaveBeenCalled();
    }
  });

  it('puts the host link on the locked marks of a plan the host wrote itself', () => {
    const own: EditorPlan = {
      ...OPEN_PLAN,
      useGateLocked: (id) => id === 'film-export',
      useMark: (id) => (id === 'film-export' ? { locked: true, tooltip: 'Own words', href: 'https://own.example/' } : { locked: false, tooltip: null, href: null }),
    };
    expect(installEditorHost({ name: 'app', plan: own }).plan.useMark('film-export').href).toBe('https://own.example/');
    const linked = installEditorHost({ name: 'app', plan: own, lockedLink: { url: 'https://mine.example/', text: 'Mine.' } }).plan;
    expect(linked.useMark('film-export')).toEqual({ locked: true, tooltip: 'Mine.', href: 'https://mine.example/' });
    expect(linked.useMark('film-editor')).toEqual({ locked: false, tooltip: null, href: null });
    const hidden = installEditorHost({ name: 'app', plan: own, lockedLink: { show: false } }).plan;
    expect(hidden.useMark('film-export')).toEqual({ locked: true, tooltip: 'Not in the open-source version.', href: null });
  });

  it('fills storage and file defaults', () => {
    const host = installEditorHost({ name: 'app', storage: { keyPrefix: 'mine:' } });
    expect(host.storage).toEqual({ databaseName: 'airtajal-video-editor', keyPrefix: 'mine:' });
    expect(host.fileExtension).toBe('.avef');
    expect(host.fileKind).toBe('film');
    expect(host.closable).toBe(false);
    expect(host.soundLibraryUrl).toBeUndefined();
    expect(host.share).toBeUndefined();
  });
});

import { type ComposerHost, composerHost, setComposerHost } from '../packages/composer/host-port';
import { installedTextHost, installTextHost, type TextHost } from '../packages/text/host-port';
import { setTimelineHost, type TimelineHost, timelineHost } from '../packages/timeline/host-port';
import { raiseLayerTarget } from './editor-root';

export type AppHosts = {
  readonly timeline: TimelineHost;
  readonly composer: ComposerHost;
  readonly text: TextHost | null;
  readonly layer: HTMLElement;
};

const ACTIVATING_EVENTS = ['pointerdown', 'keydown', 'focusin'] as const;
const scopes: AppHosts[] = [];

export function captureHosts(layer: HTMLElement): AppHosts {
  return { timeline: timelineHost(), composer: composerHost(), text: installedTextHost(), layer };
}

function install(hosts: AppHosts): void {
  setTimelineHost(hosts.timeline);
  setComposerHost(hosts.composer);
  if (hosts.text) installTextHost(hosts.text);
  raiseLayerTarget(hosts.layer);
}

function activate(hosts: AppHosts): void {
  const at = scopes.indexOf(hosts);
  if (at >= 0) scopes.splice(at, 1);
  scopes.push(hosts);
  install(hosts);
}

export function followHosts(hosts: AppHosts): () => void {
  const onUse = (): void => activate(hosts);
  activate(hosts);
  for (const name of ACTIVATING_EVENTS) hosts.layer.addEventListener(name, onUse, true);
  return () => {
    for (const name of ACTIVATING_EVENTS) hosts.layer.removeEventListener(name, onUse, true);
    const at = scopes.indexOf(hosts);
    if (at < 0) return;
    scopes.splice(at, 1);
    const top = scopes.at(-1);
    if (top) install(top);
  };
}

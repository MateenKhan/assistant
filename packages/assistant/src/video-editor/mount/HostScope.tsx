import type { ReactNode } from 'react';
import { ComposerHostContext } from '../packages/composer/host-scope';
import { TimelineHostContext } from '../packages/timeline/host-scope';
import type { AppHosts } from './active-hosts';

export function HostScope({ hosts, children }: Readonly<{ hosts: AppHosts; children: ReactNode }>) {
  return (
    <TimelineHostContext.Provider value={hosts.timeline}>
      <ComposerHostContext.Provider value={hosts.composer}>{children}</ComposerHostContext.Provider>
    </TimelineHostContext.Provider>
  );
}

import { useEffect, useState } from 'react';
import styles from './build-probe.module.css';
import { runBuildProbe, type BuildProbeResult, type ProbeCheck } from './run-build-probe';

function describe(check: ProbeCheck | undefined): string {
  if (!check) return 'waiting';
  return check.ok ? `ok: ${check.detail}` : `failed: ${check.detail}`;
}

export function BuildProbe() {
  const [result, setResult] = useState<BuildProbeResult | null>(null);

  useEffect(() => {
    let live = true;
    void runBuildProbe().then((next) => {
      if (live) setResult(next);
    });
    return () => {
      live = false;
    };
  }, []);

  return (
    <section className={styles.probe} data-testid="build-probe">
      <p className={styles.row} data-testid="build-probe-font">
        {describe(result?.font)}
      </p>
      <p className={styles.row} data-testid="build-probe-worker">
        {describe(result?.worker)}
      </p>
      <p className={styles.row} data-testid="build-probe-worklet">
        {describe(result?.worklet)}
      </p>
      <p className={styles.sample} data-testid="build-probe-sample">
        Aa
      </p>
    </section>
  );
}

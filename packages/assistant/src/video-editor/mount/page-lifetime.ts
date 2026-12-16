export type PageRelease = () => void;

let held = 0;

function releaseAll(releases: readonly PageRelease[]): void {
  for (const release of releases) {
    try {
      release();
    } catch {
      continue;
    }
  }
}

export function holdPage(releases: readonly PageRelease[]): () => void {
  held += 1;
  let holding = true;
  return () => {
    if (!holding) return;
    holding = false;
    held -= 1;
    if (held === 0) releaseAll(releases);
  };
}

export function pageHolders(): number {
  return held;
}

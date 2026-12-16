type SecondsAt = (clientX: number) => number | null;

let secondsAtImpl: SecondsAt = () => null;

export function provideTimelineSecondsAt(impl: SecondsAt): () => void {
  secondsAtImpl = impl;
  return () => {
    if (secondsAtImpl === impl) secondsAtImpl = () => null;
  };
}

export function timelineSecondsAt(clientX: number): number | null {
  return secondsAtImpl(clientX);
}

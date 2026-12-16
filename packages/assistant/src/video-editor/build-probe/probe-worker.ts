const scope = self as unknown as {
  onmessage: ((event: MessageEvent<number>) => void) | null;
  postMessage: (message: number) => void;
};

scope.onmessage = (event) => {
  scope.postMessage(event.data * 2);
};

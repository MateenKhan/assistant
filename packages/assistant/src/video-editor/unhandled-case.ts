export function unhandledCase(value: never): never {
  return value;
}

export function expectNoCaseLeft(value: never): void {
  void value;
}

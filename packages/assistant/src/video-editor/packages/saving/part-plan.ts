export type PlannedPart = {
  readonly partNumber: number;
  readonly startByte: number;
  readonly endByte: number;
  readonly sizeBytes: number;
};

export type PartPlan = { readonly ok: true; readonly parts: readonly PlannedPart[] } | { readonly ok: false; readonly problem: string };

const FIRST_PART_NUMBER = 1;

const wholePositive = (value: number): boolean => Number.isSafeInteger(value) && value > 0;

function refused(problem: string): PartPlan {
  return { ok: false, problem };
}

export function planParts(sizeBytes: number, partSizeBytes: number, partCount: number): PartPlan {
  if (!wholePositive(sizeBytes)) return refused(`file size ${sizeBytes} is not a whole number of bytes above zero`);
  if (!wholePositive(partSizeBytes)) return refused(`part size ${partSizeBytes} is not a whole number of bytes above zero`);
  if (!wholePositive(partCount)) return refused(`part count ${partCount} is not a whole number above zero`);
  const needed = Math.ceil(sizeBytes / partSizeBytes);
  if (needed !== partCount)
    return refused(`${sizeBytes} bytes in parts of ${partSizeBytes} need ${needed} parts, storage said ${partCount}`);
  const parts = Array.from({ length: partCount }, (_, index): PlannedPart => {
    const startByte = index * partSizeBytes;
    const endByte = Math.min(startByte + partSizeBytes, sizeBytes);
    return { partNumber: index + FIRST_PART_NUMBER, startByte, endByte, sizeBytes: endByte - startByte };
  });
  return { ok: true, parts };
}

export function partsStillToSend(parts: readonly PlannedPart[], finished: ReadonlySet<number>): readonly number[] {
  return parts.filter((part) => !finished.has(part.partNumber)).map((part) => part.partNumber);
}

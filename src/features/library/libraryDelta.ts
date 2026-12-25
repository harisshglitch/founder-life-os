export interface BookPageDeltaResult {
  nextBookPages: number;
  nextDailyReadingPages: number;
  actualDelta: number;
  newlyFinished: boolean;
}

export function applyBookPageDelta(
  currentPages: number,
  totalPages: number,
  requestedDelta: number,
  currentDailyReadingPages: number
): BookPageDeltaResult {
  const safeTotal = Math.max(1, Math.round(totalPages));
  const safeCur = Math.min(safeTotal, Math.max(0, Math.round(currentPages)));
  const nextBookPages = Math.min(safeTotal, Math.max(0, safeCur + Math.round(requestedDelta)));
  const actualDelta = nextBookPages - safeCur;
  const nextDailyReadingPages = Math.max(0, Math.round(currentDailyReadingPages) + actualDelta);
  const newlyFinished = safeCur < safeTotal && nextBookPages >= safeTotal;
  return {
    nextBookPages,
    nextDailyReadingPages,
    actualDelta,
    newlyFinished,
  };
}

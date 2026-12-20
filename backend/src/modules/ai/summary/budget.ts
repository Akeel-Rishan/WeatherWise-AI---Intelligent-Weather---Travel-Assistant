export function createSummaryBudget(max: number, clock = Date.now) {
  let calls: number[] = [];
  return {
    take() {
      const now = clock();
      calls = calls.filter((at) => at > now - 3_600_000);
      if (calls.length >= max) return false;
      calls.push(now);
      return true;
    },
  };
}

export function createSummaryGate(max: number) {
  let active = 0;
  return {
    acquire() {
      if (active >= max) return null;
      active++;
      return () => {
        active--;
      };
    },
  };
}

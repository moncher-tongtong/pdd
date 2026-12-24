const FORMAT = new Intl.DateTimeFormat('ko', { dateStyle: 'medium', timeStyle: 'short', hourCycle: 'h23' });

/** `at`은 1970년부터 센 초예요. */
export const timeText = (at: number): string => FORMAT.format(at * 1000);

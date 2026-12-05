import { browser } from '$app/environment';
import { DAY_MS, utcDayStart } from './dates';

/**
 * A clock that rolls over at UTC midnight, so day-boundary values (event
 * countdown, pack availability, remaining earning days) stay correct in a
 * long-lived tab. Call `start()` once from the app root.
 */
class CurrentTime {
  now = $state(new Date());

  private started = false;

  start(): void {
    if (!browser || this.started) {
      return;
    }

    this.started = true;
    this.scheduleNextRollover();
    document.addEventListener('visibilitychange', this.refresh);
  }

  private scheduleNextRollover(): void {
    const nextRollover = utcDayStart(new Date()) + DAY_MS + 1_000;
    setTimeout(() => {
      this.refresh();
      this.scheduleNextRollover();
    }, nextRollover - Date.now());
  }

  // Consumers only care about the UTC day, so a refresh within the same day
  // (e.g. on every tab switch) must not invalidate them.
  private refresh = (): void => {
    const now = new Date();
    if (utcDayStart(now) !== utcDayStart(this.now)) {
      this.now = now;
    }
  };
}

export const currentTime = new CurrentTime();

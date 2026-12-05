import { onMount } from 'svelte';
import { readDisclosureOpen, writeDisclosureOpen } from './persistent-ui-state';

/**
 * A `<details>` fold whose open state survives reloads. Bind `open` to the
 * element and pass `onToggle` to its `ontoggle`. Call during component
 * initialization.
 */
export function createPersistedDisclosure(
  key: string,
  fallback = false
): {
  open: boolean;
  onToggle: (event: Event) => void;
} {
  let open = $state(fallback);
  let ready = $state(false);

  onMount(() => {
    open = readDisclosureOpen(key, open);
    ready = true;
  });

  return {
    get open(): boolean {
      return open;
    },
    set open(value: boolean) {
      open = value;
    },
    onToggle(event: Event): void {
      if (!ready) {
        return;
      }

      writeDisclosureOpen(
        key,
        (event.currentTarget as HTMLDetailsElement).open
      );
    }
  };
}

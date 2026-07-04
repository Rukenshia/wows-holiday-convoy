import type { Plan } from './model';

class ShareUiState {
  plan = $state<Plan | null>(null);

  open(plan: Plan): void {
    this.plan = plan;
  }

  close(): void {
    this.plan = null;
  }
}

export const shareUi = new ShareUiState();

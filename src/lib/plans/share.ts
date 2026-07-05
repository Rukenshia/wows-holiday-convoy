import { sanitizePlan, type Plan, type PlanInputs } from './model';

interface SharedPlanPayloadV1 {
  v: 1;
  name: string;
  inputs: PlanInputs;
}

export function encodePlanForSharing(plan: Plan): string {
  const payload: SharedPlanPayloadV1 = {
    v: 1,
    name: plan.name,
    inputs: {
      dailyBattles: plan.dailyBattles,
      battleStyle: plan.battleStyle,
      paceMode: plan.paceMode,
      daysPerWeek: plan.daysPerWeek,
      totalDays: plan.totalDays,
      coal: plan.coal,
      steel: plan.steel,
      researchPoints: plan.researchPoints,
      ownedCoal: plan.ownedCoal,
      ownedSteel: plan.ownedSteel,
      ownedResearchPoints: plan.ownedResearchPoints,
      includeDoubloonPacks: plan.includeDoubloonPacks,
      doubloonPacks: plan.doubloonPacks,
      selectedShipIds: plan.selectedShipIds
    }
  };

  return base64UrlEncode(JSON.stringify(payload));
}

export function buildShareUrl(plan: Plan): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('shared', encodePlanForSharing(plan));
  return url.toString();
}

export function decodeSharedPlan(
  encoded: string
): { name: string; inputs: PlanInputs } | null {
  let json: string;
  try {
    json = base64UrlDecode(encoded);
  } catch {
    return null;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(json);
  } catch {
    return null;
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    (payload as { v?: unknown }).v !== 1
  ) {
    return null;
  }

  const raw = payload as Record<string, unknown>;
  const sanitized = sanitizePlan({
    id: 'shared-plan',
    colorIndex: 0,
    name:
      typeof raw.name === 'string' && raw.name !== ''
        ? raw.name
        : 'Shared plan',
    ...(typeof raw.inputs === 'object' && raw.inputs !== null ? raw.inputs : {})
  });

  if (sanitized === null) {
    return null;
  }

  const inputs: PlanInputs = {
    dailyBattles: sanitized.dailyBattles,
    battleStyle: sanitized.battleStyle,
    paceMode: sanitized.paceMode,
    daysPerWeek: sanitized.daysPerWeek,
    totalDays: sanitized.totalDays,
    coal: sanitized.coal,
    steel: sanitized.steel,
    researchPoints: sanitized.researchPoints,
    ownedCoal: sanitized.ownedCoal,
    ownedSteel: sanitized.ownedSteel,
    ownedResearchPoints: sanitized.ownedResearchPoints,
    includeDoubloonPacks: sanitized.includeDoubloonPacks,
    doubloonPacks: sanitized.doubloonPacks,
    selectedShipIds: sanitized.selectedShipIds
  };
  return { name: sanitized.name, inputs };
}

function base64UrlEncode(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

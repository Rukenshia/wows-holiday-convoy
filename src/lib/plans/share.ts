import { base64UrlDecode, base64UrlEncode } from './base64url';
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
      doubloonPackChoices: { ...plan.doubloonPackChoices },
      selectedShipIds: plan.selectedShipIds
    }
  };

  return base64UrlEncode(JSON.stringify(payload));
}

export function buildShareUrl(plan: Plan): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('share', encodePlanForSharing(plan));
  return url.toString();
}

/** Share links are tiny; anything larger is not one of ours. */
const MAX_SHARED_PAYLOAD_LENGTH = 4096;

export function decodeSharedPlan(
  encoded: string
): { name: string; inputs: PlanInputs } | null {
  if (encoded.length > MAX_SHARED_PAYLOAD_LENGTH) {
    return null;
  }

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
  const sharedInputs =
    typeof raw.inputs === 'object' &&
    raw.inputs !== null &&
    !Array.isArray(raw.inputs)
      ? raw.inputs
      : {};
  // Identity fields come last so a payload cannot rename or re-id the plan.
  const sanitized = sanitizePlan({
    ...sharedInputs,
    id: 'shared-plan',
    colorIndex: 0,
    name:
      typeof raw.name === 'string' && raw.name !== '' ? raw.name : 'Shared plan'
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
    doubloonPackChoices: sanitized.doubloonPackChoices,
    selectedShipIds: sanitized.selectedShipIds
  };
  return { name: sanitized.name, inputs };
}

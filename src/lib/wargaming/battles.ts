import { WargamingClient } from 'wgapi';
import type { JsonValue } from 'wgapi';

export const WARGAMING_APPLICATION_ID = '80aa6f7e1d5df049c79d9141dd0826ae';

export const battlePeriodOptions = [30, 60, 90, 180] as const;
export type BattlePeriodDays = (typeof battlePeriodOptions)[number];

export const wowsRealmOptions = [
  { value: 'eu', label: 'Europe' },
  { value: 'na', label: 'North America' },
  { value: 'asia', label: 'Asia' }
] as const;
export type WowsRealm = (typeof wowsRealmOptions)[number]['value'];

export interface WargamingSession {
  accessToken: string;
  accountId: number;
  nickname?: string;
  expiresAt?: number;
}

export interface AverageBattlesResult {
  averageBattlesPerDay: number;
  totalBattles: number;
  days: number;
  datesRequested: string[];
  datesReturned: string[];
}

const authParamNames = [
  'status',
  'access_token',
  'account_id',
  'nickname',
  'expires_at'
];

type AuthLocationPayload = {
  readonly location?: unknown;
};

type BattleSlice = {
  readonly date?: string;
  readonly battles?: number | string;
};

const WOWS_BASE_URL_BY_REALM: Record<WowsRealm, string> = {
  eu: 'https://api.worldofwarships.eu/wows/',
  na: 'https://api.worldofwarships.com/wows/',
  asia: 'https://api.worldofwarships.asia/wows/'
};

const WOT_BASE_URL_BY_REALM: Record<WowsRealm, string> = {
  eu: 'https://api.worldoftanks.eu/wot/',
  na: 'https://api.worldoftanks.com/wot/',
  asia: 'https://api.worldoftanks.asia/wot/'
};

export function createWowsClient(realm: WowsRealm): WargamingClient {
  return new WargamingClient({
    applicationId: WARGAMING_APPLICATION_ID,
    realm,
    language: 'en',
    baseUrlOverride: WOWS_BASE_URL_BY_REALM[realm]
  });
}

export function createAuthClient(realm: WowsRealm): WargamingClient {
  return new WargamingClient({
    applicationId: WARGAMING_APPLICATION_ID,
    realm,
    language: 'en',
    baseUrlOverride: WOT_BASE_URL_BY_REALM[realm]
  });
}

export async function createWargamingLoginUrl({
  realm,
  redirectUri
}: {
  realm: WowsRealm;
  redirectUri: string;
}): Promise<string> {
  const client = createAuthClient(realm);
  const payload = (await client.wot.auth.login({
    redirect_uri: redirectUri,
    nofollow: 1,
    expires_at: 14 * 24 * 60 * 60
  })) as AuthLocationPayload;

  if (typeof payload.location !== 'string') {
    throw new Error('Wargaming did not return a login URL.');
  }

  return payload.location;
}

export async function fetchAverageBattlesPerDay({
  accountId,
  accessToken,
  periodDays,
  realm
}: {
  accountId: number;
  accessToken: string;
  periodDays: BattlePeriodDays;
  realm: WowsRealm;
}): Promise<AverageBattlesResult> {
  const client = createWowsClient(realm);
  const datesRequested = getRecentCompleteDateKeys(periodDays);
  const chunks = chunkDateKeys(datesRequested, 10);
  const slices: BattleSlice[] = [];

  for (const dates of chunks) {
    const payload = await client.wows.account.statsbydate({
      account_id: accountId,
      access_token: accessToken,
      dates,
      extra: 'pve',
      fields: ['pvp.date', 'pvp.battles', 'pve.date', 'pve.battles']
    });

    slices.push(...extractBattleSlices(payload, accountId));
  }

  const datesReturned = [
    ...new Set(slices.map((slice) => slice.date).filter(isString))
  ].sort();
  const totalBattles = slices.reduce(
    (total, slice) => total + toNumber(slice.battles),
    0
  );

  return {
    averageBattlesPerDay: totalBattles / periodDays,
    totalBattles,
    days: periodDays,
    datesRequested,
    datesReturned
  };
}

export function parseWargamingSessionFromUrl(
  url: URL
): WargamingSession | null {
  const params = url.searchParams;
  const accessToken = params.get('access_token');
  const accountId = Number(params.get('account_id'));

  if (!accessToken || !Number.isFinite(accountId) || accountId <= 0) {
    return null;
  }

  const expiresAt = Number(params.get('expires_at'));
  const nickname = params.get('nickname') ?? undefined;

  return {
    accessToken,
    accountId,
    ...(nickname ? { nickname } : {}),
    ...(Number.isFinite(expiresAt) ? { expiresAt } : {})
  };
}

export function parseWargamingSessionFromHref(
  href: string
): WargamingSession | null {
  return parseWargamingSessionFromUrl(new URL(href));
}

export function cleanWargamingAuthUrl(href: string): string {
  const url = new URL(href);
  for (const paramName of authParamNames) {
    url.searchParams.delete(paramName);
  }
  url.hash = '';
  return url.toString();
}

export function isWargamingSessionValid(
  session: WargamingSession | null,
  now = Date.now()
): session is WargamingSession {
  if (session === null) {
    return false;
  }

  if (session.expiresAt === undefined) {
    return true;
  }

  return session.expiresAt * 1000 > now;
}

export function getRecentCompleteDateKeys(
  days: number,
  now = new Date()
): string[] {
  const end = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() - 1
  );

  return Array.from({ length: days }, (_, index) => {
    const date = new Date(end - (days - index - 1) * 24 * 60 * 60 * 1000);
    return formatDateKey(date);
  });
}

export function chunkDateKeys<T>(values: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}

export function extractBattleSlices(
  payload: JsonValue,
  accountId: number
): BattleSlice[] {
  const accountPayload =
    isRecord(payload) && payload[String(accountId)] !== undefined
      ? payload[String(accountId)]
      : payload;

  return [
    ...collectBattleSlices(getRecordValue(accountPayload, 'pvp')),
    ...collectBattleSlices(getRecordValue(accountPayload, 'pve'))
  ];
}

function collectBattleSlices(value: JsonValue | undefined): BattleSlice[] {
  if (value === undefined || value === null) {
    return [];
  }

  if (Array.isArray(value)) {
    return value.flatMap(collectBattleSlices);
  }

  if (!isRecord(value)) {
    return [];
  }

  const battles = value.battles;
  if (
    (typeof battles === 'number' || typeof battles === 'string') &&
    (value.date === undefined || typeof value.date === 'string')
  ) {
    return [{ date: value.date, battles }];
  }

  return Object.values(value).flatMap(collectBattleSlices);
}

function getRecordValue(value: JsonValue, key: string): JsonValue | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  return value[key];
}

function isRecord(value: JsonValue): value is Record<string, JsonValue> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function toNumber(value: number | string | undefined): number {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    const numeric = Number(value);
    return Number.isFinite(numeric) ? numeric : 0;
  }

  return 0;
}

function formatDateKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}${month}${day}`;
}

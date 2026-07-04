import { describe, expect, it } from 'vitest';
import { createPlan, defaultPlanInputs } from './model';
import { decodeSharedPlan, encodePlanForSharing } from './share';

const beforeEvent = new Date('2026-06-20T12:00:00Z');

describe('sharing a plan', () => {
  it('round-trips a plan through encode/decode', () => {
    const plan = createPlan('Weekend push', 2, {
      ...defaultPlanInputs(beforeEvent),
      dailyBattles: 3,
      coal: 5000,
      selectedShipIds: []
    });

    const encoded = encodePlanForSharing(plan);
    const decoded = decodeSharedPlan(encoded);

    expect(decoded).not.toBeNull();
    expect(decoded?.name).toBe('Weekend push');
    expect(decoded?.inputs.dailyBattles).toBe(3);
    expect(decoded?.inputs.coal).toBe(5000);
  });

  it('clamps tampered out-of-range values on decode', () => {
    const plan = createPlan('Aggressive', 0, defaultPlanInputs(beforeEvent));
    const encoded = encodePlanForSharing(plan);
    const json = JSON.parse(
      Buffer.from(
        encoded.replace(/-/g, '+').replace(/_/g, '/'),
        'base64'
      ).toString('utf-8')
    );
    json.inputs.dailyBattles = 500;
    json.inputs.doubloonPacks = 42;
    const tampered = base64UrlEncode(JSON.stringify(json));

    const decoded = decodeSharedPlan(tampered);
    expect(decoded?.inputs.dailyBattles).toBe(99);
    expect(decoded?.inputs.doubloonPacks).toBeLessThan(42);
  });

  it('rejects garbage and malformed input', () => {
    expect(decodeSharedPlan('not-base64!!!')).toBeNull();
    expect(decodeSharedPlan(base64UrlEncode('not json'))).toBeNull();
    expect(decodeSharedPlan(base64UrlEncode(JSON.stringify({})))).toBeNull();
  });

  it('rejects unsupported payload versions', () => {
    const payload = { v: 2, name: 'x', inputs: defaultPlanInputs(beforeEvent) };
    expect(decodeSharedPlan(base64UrlEncode(JSON.stringify(payload)))).toBeNull();
  });
});

function base64UrlEncode(value: string): string {
  return Buffer.from(value, 'utf-8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

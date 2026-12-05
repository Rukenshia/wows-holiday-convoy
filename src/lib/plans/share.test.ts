import { describe, expect, it } from 'vitest';
import { base64UrlDecode, base64UrlEncode } from './base64url';
import { createPlan, defaultPlanInputs, MAX_PLAN_NAME_LENGTH } from './model';
import { decodeSharedPlan, encodePlanForSharing } from './share';

const beforeEvent = new Date('2026-06-20T12:00:00Z');

function encodePayload(payload: unknown): string {
  return base64UrlEncode(JSON.stringify(payload));
}

describe('base64url codec', () => {
  it('round-trips text that needs escaping and padding', () => {
    const value = 'a+b/c?== ünïcode 🚢';
    const encoded = base64UrlEncode(value);

    expect(encoded).not.toMatch(/[+/=]/);
    expect(base64UrlDecode(encoded)).toBe(value);
  });
});

describe('sharing a plan', () => {
  it('round-trips a plan through encode/decode', () => {
    const plan = createPlan('Weekend push', 2, {
      ...defaultPlanInputs(beforeEvent),
      dailyBattles: 3,
      coal: 5000,
      ownedCoal: 86000,
      selectedShipIds: []
    });

    const decoded = decodeSharedPlan(encodePlanForSharing(plan));

    expect(decoded).not.toBeNull();
    expect(decoded?.name).toBe('Weekend push');
    expect(decoded?.inputs.dailyBattles).toBe(3);
    expect(decoded?.inputs.coal).toBe(5000);
    expect(decoded?.inputs.ownedCoal).toBe(86000);
  });

  it('defaults missing owned fields from partial v1 share links', () => {
    const decoded = decodeSharedPlan(
      encodePayload({
        v: 1,
        name: 'Partial link',
        inputs: {
          ...defaultPlanInputs(beforeEvent),
          ownedCoal: undefined,
          ownedSteel: undefined,
          ownedResearchPoints: undefined
        }
      })
    );

    expect(decoded?.inputs.ownedCoal).toBeNull();
    expect(decoded?.inputs.ownedSteel).toBeNull();
    expect(decoded?.inputs.ownedResearchPoints).toBeNull();
  });

  it('clamps tampered out-of-range values on decode', () => {
    const plan = createPlan('Aggressive', 0, defaultPlanInputs(beforeEvent));
    const json = JSON.parse(base64UrlDecode(encodePlanForSharing(plan)));
    json.inputs.dailyBattles = 500;
    json.inputs.doubloonPackChoices = { '15.7': 'planned', nope: 'bought' };

    const decoded = decodeSharedPlan(encodePayload(json));

    expect(decoded?.inputs.dailyBattles).toBe(99);
    expect(decoded?.inputs.doubloonPackChoices).toEqual({ '15.7': 'planned' });
  });

  it('ignores identity fields smuggled into the shared inputs', () => {
    const decoded = decodeSharedPlan(
      encodePayload({
        v: 1,
        name: 'Real name',
        inputs: { ...defaultPlanInputs(beforeEvent), name: 'Spoofed', id: 'x' }
      })
    );

    expect(decoded?.name).toBe('Real name');
  });

  it('truncates over-long plan names', () => {
    const decoded = decodeSharedPlan(
      encodePayload({
        v: 1,
        name: 'x'.repeat(MAX_PLAN_NAME_LENGTH + 20),
        inputs: defaultPlanInputs(beforeEvent)
      })
    );

    expect(decoded?.name).toHaveLength(MAX_PLAN_NAME_LENGTH);
  });

  it('rejects oversized payloads before decoding them', () => {
    const huge = base64UrlEncode(
      JSON.stringify({ v: 1, name: 'x', inputs: { padding: 'y'.repeat(8192) } })
    );

    expect(decodeSharedPlan(huge)).toBeNull();
  });

  it('rejects garbage and malformed input', () => {
    expect(decodeSharedPlan('not-base64!!!')).toBeNull();
    expect(decodeSharedPlan(base64UrlEncode('not json'))).toBeNull();
    expect(decodeSharedPlan(encodePayload({}))).toBeNull();
  });

  it('rejects unsupported payload versions', () => {
    expect(
      decodeSharedPlan(
        encodePayload({
          v: 2,
          name: 'x',
          inputs: defaultPlanInputs(beforeEvent)
        })
      )
    ).toBeNull();
  });
});

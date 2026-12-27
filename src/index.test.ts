import type * as zodModule from 'zod';
import type * as indexModule from './index.ts';

import { vi, test, expect, describe } from 'vitest';

import { ERROR_MESSAGES } from './utils/getMessage.ts';

type IndexModule = typeof indexModule;

const STRING_VALIDATOR_CASES = [
  ['zMelliCode', 'melliCode'],
  ['zShenaseMelli', 'shenaseMelli'],
  ['zPassport', 'passport'],
  ['zCardNumber', 'cardNumber'],
  ['zIranianMobile', 'mobile'],
  ['zSheba', 'sheba'],
  ['zPostalCode', 'postalCode'],
  ['zLandline', 'landline'],
  ['zBillId', 'billId'],
  ['zPaymentId', 'paymentId'],
  ['zPlateNumber', 'plateNumber'],
  ['zJalaliDate', 'date'],
  ['zFinancial', 'financial'],
  ['zCrypto', 'crypto'],
] as const;

const NANO_VALID_ADDR =
  'nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3';

const EXPECTED_CURRENCY_OUTCOMES = {
  tomanCustom: 'Custom currency',
  tomanFa: ERROR_MESSAGES.fa.currency,
  tomanMin: ERROR_MESSAGES.en.currencyMin,
  tomanMax: ERROR_MESSAGES.en.currencyMax,
  tomanValid: 2_500_000,
  richBad: ERROR_MESSAGES.en.currency,
};

function getIssueMessage(result: {
  success: boolean,
  error?: { issues: { message?: string }[] },
}) {
  if (result.success) {
    return undefined;
  }

  return result.error?.issues[0]?.message;
}

function collectStringValidatorMismatches(mod: IndexModule) {
  const mismatches: string[] = [];

  for (const [factoryName, messageKey] of STRING_VALIDATOR_CASES) {
    const factory = mod[factoryName];
    const customMsg = `Custom error for ${factoryName}`;

    const customResult = factory({ message: customMsg }).safeParse('123');
    if (customResult.success || getIssueMessage(customResult) !== customMsg) {
      mismatches.push(`${factoryName}:custom`);
    }

    const faResult = factory().safeParse('123');
    if (faResult.success || getIssueMessage(faResult) !== ERROR_MESSAGES.fa[messageKey]) {
      mismatches.push(`${factoryName}:fa`);
    }

    const enResult = factory({ locale: 'en' }).safeParse('123');
    if (enResult.success || getIssueMessage(enResult) !== ERROR_MESSAGES.en[messageKey]) {
      mismatches.push(`${factoryName}:en`);
    }
  }

  return mismatches;
}

function collectCurrencyOutcomes(mod: IndexModule) {
  return {
    tomanCustom: getIssueMessage(mod.zToman({ message: 'Custom currency' }).safeParse('abc')),
    tomanFa: getIssueMessage(mod.zToman().safeParse('abc')),
    tomanMin: getIssueMessage(mod.zToman({ min: 1000, locale: 'en' }).safeParse(500)),
    tomanMax: getIssueMessage(mod.zRial({ max: 1000, locale: 'en' }).safeParse(2000)),
    tomanValid: mod.zToman().safeParse('2 میلیون و پانصد هزار').data,
    richBad: getIssueMessage(mod.zCurrencyRich({ locale: 'en' }).safeParse('abc')),
  };
}

async function withZodVersion<T>(
  useV3: boolean,
  run: (mod: IndexModule) => T,
): Promise<T> {
  vi.resetModules();

  if (useV3) {
    vi.doMock<typeof zodModule>(
      import('zod'),

      /* @ts-expect-error zod/v3 implements the runtime API tested here. */
      async () => {
        const z3 = await import('zod/v3');
        return z3;
      },
    );
  } else {
    vi.doUnmock('zod');
  }

  try {
    const mod = await import('./index.ts');
    return run(mod);
  } finally {
    vi.doUnmock('zod');
    vi.resetModules();
  }
}

describe('zod v4 compatibility', () => {
  test('exposes issue.message on all string validators', async () => {
    expect.hasAssertions();
    const mismatches = await withZodVersion(false, collectStringValidatorMismatches);
    expect(mismatches).toStrictEqual([]);
  });

  test('exposes issue.message on currency validators', async () => {
    expect.hasAssertions();
    const outcomes = await withZodVersion(false, collectCurrencyOutcomes);
    expect(outcomes).toStrictEqual(EXPECTED_CURRENCY_OUTCOMES);
  });

  test('supports XNO in zCrypto', async () => {
    expect.hasAssertions();
    const ok = await withZodVersion(
      false,
      (mod) => mod.zCrypto({ ticker: 'XNO' }).safeParse(NANO_VALID_ADDR).success,
    );
    expect(ok).toBeTruthy();
  });
});

describe('zod v3 compatibility', () => {
  test('exposes issue.message on all string validators', async () => {
    expect.hasAssertions();
    const mismatches = await withZodVersion(true, collectStringValidatorMismatches);
    expect(mismatches).toStrictEqual([]);
  });

  test('exposes issue.message on currency validators', async () => {
    expect.hasAssertions();
    const outcomes = await withZodVersion(true, collectCurrencyOutcomes);
    expect(outcomes).toStrictEqual(EXPECTED_CURRENCY_OUTCOMES);
  });

  test('supports XNO in zCrypto', async () => {
    expect.hasAssertions();
    const ok = await withZodVersion(
      true,
      (mod) => mod.zCrypto({ ticker: 'XNO' }).safeParse(NANO_VALID_ADDR).success,
    );
    expect(ok).toBeTruthy();
  });
});

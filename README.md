<div align="center">
  <img src="./assets/images/zod-ir-logo.svg" width="96" height="96" alt="zod-ir logo" />

  <h1>zod-ir — The Ultimate Zod Utility for Iranian Data Structures</h1>
  <p>
    Type-safe validation, Persian/Arabic normalization &amp; rich metadata extraction for Zod v3 and v4.
    <br />
    Zero Dependencies • Isomorphic (Node.js &amp; Browser) • Built-in <code>fa</code> / <code>en</code> Locales.
  </p>

  <p>
    <a href="https://zod-ir.ir">Documentation &amp; Playground (zod-ir.ir)</a> ·
    <a href="https://www.npmjs.com/package/zod-ir">npm Package</a> ·
    <a href="https://paasta.cloud">Sponsored by Paasta Cloud</a>
  </p>

  <div>
    <a href="https://www.npmjs.com/package/zod-ir">
      <img src="https://img.shields.io/npm/v/zod-ir?style=flat-square&color=3b82f6" alt="npm version" />
    </a>
    <a href="https://bundlephobia.com/result?p=zod-ir">
      <img src="https://img.shields.io/bundlephobia/minzip/zod-ir?style=flat-square&color=10b981" alt="bundle size" />
    </a>
    <a href="https://github.com/Reza-kh80/zod-ir/blob/main/LICENSE">
      <img src="https://img.shields.io/npm/l/zod-ir?style=flat-square&color=f59e0b" alt="license" />
    </a>
    <a href="https://github.com/Reza-kh80/zod-ir/stargazers">
      <img src="https://img.shields.io/github/stars/Reza-kh80/zod-ir?style=flat-square&label=stars&color=eab308" alt="GitHub stars" />
    </a>
    <a href="https://github.com/Reza-kh80/zod-ir/actions">
      <img src="https://img.shields.io/badge/tests-passing-2ea44f?style=flat-square" alt="Tests" />
    </a>
    <a href="https://zod.dev/?id=ecosystem">
      <img src="https://img.shields.io/badge/featured%20in-zod%20docs-3068b7?style=flat-square&logo=zod&logoColor=white" alt="Zod Ecosystem" />
    </a>
  </div>
</div>

<br />

## Why `zod-ir`?

Building forms and backend pipelines for Iranian applications often requires validating local identifiers (National ID, Sheba IBAN, Shetab bank cards, license plates, Jalali dates, utility bills) alongside normalizing Persian/Arabic keyboard numerals. `zod-ir` integrates directly with **Zod (`^3.0.0 || ^4.0.0`)** and also exports every validator, boolean guard, formatter, and metadata extractor as standalone functions.

### Highlights

- **Zero Runtime Dependencies:** Built-in SHA-256, Keccak-256, BLAKE2b, Mod-97 `BigInt`, Luhn Mod-10, Mod-11, Bech32/Bech32m, and 33-year Jalali math. Tree-shakeable ESM + CJS.
- **Metadata Beyond Booleans:** Extract bank branding & official SVG logos across 32 BINs / 29 Sheba codes, detect mobile carriers (MCI, Irancell, Rightel, Shatel, Taliya), resolve provincial landlines (31 area codes), postal ranges, license plate cities, utility bill amounts, and Jalali leap years.
- **Built-in `fa` & `en` Locales:** Configure `locale: 'fa' | 'en'` (defaults to `'fa'`) or custom `message` strings on any schema factory.
- **Persian & Arabic Auto-Normalization:** Use standalone functions directly or wrap schemas with `preprocessNumber()` / `verifyAndNormalize()` to convert Unicode digits (`۰-۹`, `٠-٩`) and Arabic `ي`/`ك` before validation.

---

## Installation

```bash
pnpm add zod zod-ir
# or
npm install zod zod-ir
# or
yarn add zod zod-ir
# or
bun add zod zod-ir
```

---

## Standalone Mode (Without Zod)

Every rule and metadata extractor is exported directly for backend helpers, database hooks, or non-Zod flows:

```typescript
import {
  isMelliCode,
  getBankInfo,
  getLandlineInfo,
  verifyAndNormalize,
} from 'zod-ir';

verifyAndNormalize('۰۰۸۴۵۷۵۹۴۸ ك ي'); // "0084575948 ک ی"

if (isMelliCode('0084575948')) {
  console.log('Valid national code');
}

const bank = getBankInfo('6219861012345673');
// { name: "Saman", label: "سامان", color: "#006DB6", logo: ".../saman.svg", formatted: "6219-8610-1234-5673" }

const location = getLandlineInfo('02122334455');
// { province: "Tehran", city: "Tehran", province_fa: "تهران", city_fa: "تهران" }
```

---

## Zod Schema Examples

### 1. Identity, Contact & Address

```typescript
import * as z from 'zod';
import {
  zMelliCode,
  zShenaseMelli,
  zPassport,
  zIranianMobile,
  zLandline,
  zPostalCode,
  getMobileOperator,
  getPostalCodeInfo,
  preprocessNumber,
} from 'zod-ir';

const UserSchema = z.object({
  nationalId: preprocessNumber(zMelliCode({ locale: 'en' })),
  companyId: zShenaseMelli({ locale: 'en' }),
  passport: zPassport(),
  mobile: zIranianMobile({ strictZero: true }),
  phone: zLandline({ message: 'Invalid landline number.' }),
  postalCode: zPostalCode(),
});

const carrier = getMobileOperator('09123456789');
// { name: "MCI", label: "همراه اول", logo: "https://cdn.jsdelivr.net/.../mci.svg" }

const zipInfo = getPostalCodeInfo('5133112345');
// { province: { name: "آذربایجان شرقی", slug: "East_Azerbaijan" }, city: { name_fa: "تبریز", name_en: "Tabriz" } }
```

### 2. Banking & Unified Financial Validation

```typescript
import * as z from 'zod';
import {
  zCardNumber,
  zSheba,
  zFinancial,
  getFinancialInfo,
} from 'zod-ir';

const PaymentSchema = z.object({
  card: zCardNumber({ locale: 'en' }),
  iban: zSheba({ locale: 'en' }),
  destination: zFinancial({ message: 'Invalid card number or Sheba IBAN.' }),
});

const info = getFinancialInfo('IR820540102680020817909002');
// { type: "sheba", isValid: true, bank: { name: "Parsian", label: "پارسیان", color: "#B3282D", logo: ".../parsian.svg", formatted: "IR820540102680020817909002" } }
```

### 3. Smart Currency & Persian Text Numerals

```typescript
import {
  zToman,
  zRial,
  zCurrencyRich,
  transformToCurrency,
  numberToText,
  formatCurrency,
} from 'zod-ir';

const priceSchema = zToman({ min: 1_000, max: 50_000_000, locale: 'en' });
const rialSchema = zRial({ min: 10_000 });
const richSchema = zCurrencyRich({ min: 1_000 });

priceSchema.parse('2 میلیون و پانصد هزار'); // 2500000
richSchema.parse(1_500_000);
// { value: 1500000, formatted: "1,500,000", text: "یک میلیون و پانصد هزار" }

transformToCurrency('سی صد'); // 300
numberToText(2_500_000); // "دو میلیون و پانصد هزار"
formatCurrency(2_500_000); // "2,500,000"
```

### 4. Cryptocurrency Address Checksums (`BTC`, `ETH`, `TRX`, `XNO`)

Zero-dependency cryptographic checksum verification supporting Bitcoin (`Base58Check` P2PKH/P2SH, `Bech32` SegWit v0, `Bech32m` Taproot `bc1p...` BIP-350), Ethereum (`EIP-55` Keccak-256), Tron (`TRC20` Base58Check), and Nano (`XNO` BLAKE2b):

```typescript
import * as z from 'zod';
import { zCrypto, isCryptoAddress, getCryptoInfo } from 'zod-ir';

const WalletSchema = z.object({
  anyWallet: zCrypto(),
  usdtTrc20: zCrypto({
    ticker: 'TRX',
    message: 'Only TRC20 addresses are allowed.',
  }),
});

getCryptoInfo('bc1p5d7rjq7g6rdk2yhzks9smlaqtedr4dekq08ge8ztwac72sfr9rusxg3297');
// { ticker: "BTC", network: "BITCOIN", isValid: true }

getCryptoInfo('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045');
// { ticker: "ETH", network: "ERC20", isValid: true, warning: "Checksummed" }

getCryptoInfo('nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3');
// { ticker: "XNO", network: "NANO", isValid: true }

isCryptoAddress('TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t', 'TRX'); // true
```

### 5. Utility Bills, Vehicle Plates & Jalali Calendar

```typescript
import {
  zBillId,
  zPaymentId,
  isPaymentIdValid,
  getBillInfo,
  zPlateNumber,
  getPlateInfo,
  zJalaliDate,
  getJalaliDateInfo,
} from 'zod-ir';

zBillId().safeParse('4172403661147'); // { success: true, ... }
isPaymentIdValid('10141616', '4172403661147'); // true
getBillInfo('4172403661147', '10141616');
// { type: { label: "تلفن ثابت", slug: "phone", color: "#273c75", logo: ".../phone.svg" }, amount: 101000, isValid: true }

zPlateNumber().safeParse('12ب345-11');
getPlateInfo('12ب345-11');
// { province: "تهران", city: "تهران (شهر)", isValid: true }

zJalaliDate().safeParse('1403/12/30'); // valid leap year
zJalaliDate().safeParse('1402/12/30'); // invalid non-leap year
getJalaliDateInfo('1403/12/30');
// { year: 1403, month: 12, day: 30, isValid: true, isLeap: true }
```

---

## Complete API Index

### Zod Schema Factories (`17`)

| Export | Description | Options |
| :--- | :--- | :--- |
| `zMelliCode` | 10-digit National ID (Mod-11) | `BaseOptions` |
| `zShenaseMelli` | 11-digit Legal Entity ID (positional Mod-11) | `BaseOptions` |
| `zPassport` | Iranian passport (`[A-Za-z][0-9]{8,9}`) | `BaseOptions` |
| `zIranianMobile` | Iranian mobile number (`09xx`, `+989xx`, `9xx`) | `BaseOptions & { strictZero?: boolean \| 'optional' }` |
| `zLandline` | 11-digit provincial landline (31 area codes) | `BaseOptions` |
| `zPostalCode` | 10-digit non-zero-start postal code | `BaseOptions` |
| `zCardNumber` | 16-digit Shetab card (Luhn Mod-10) | `BaseOptions` |
| `zSheba` | 26-char `IR` IBAN (ISO 7064 Mod-97 `BigInt`) | `BaseOptions` |
| `zFinancial` | Unified Card number or Sheba IBAN validator | `BaseOptions` |
| `zToman` | Parses numbers, commas, and Persian words | `BaseOptions & { min?: number; max?: number }` |
| `zRial` | Exported alias of `zToman` | `BaseOptions & { min?: number; max?: number }` |
| `zCurrencyRich` | Transforms amount to `{ value, formatted, text }` | `BaseOptions & { min?: number; max?: number }` |
| `zCrypto` | Native `BTC`, `ETH`, `TRX`, and `XNO` wallet validation | `BaseOptions & { ticker?: 'BTC' \| 'ETH' \| 'TRX' \| 'XNO' }` |
| `zBillId` | 6–13 digit utility Bill ID (Mod-11) | `BaseOptions` |
| `zPaymentId` | 6–13 digit Payment ID | `BaseOptions` |
| `zPlateNumber` | Iranian vehicle plate validation | `BaseOptions` |
| `zJalaliDate` | Jalali date & 33-year leap cycle check | `BaseOptions` |

### Standalone Validators (`14`), Metadata Extractors (`9`) & Helpers (`5`)

- **Boolean Guards:** `isMelliCode`, `isShenaseMelli`, `isPassport`, `isIranianMobile`, `isLandline`, `isPostalCode`, `isCardNumber`, `isSheba`, `isFinancialValue`, `isCryptoAddress`, `isBillIdValid`, `isPaymentIdValid`, `isPlateNumber`, `isJalaliDate`
- **Metadata Extractors:** `getBankInfo`, `getFinancialInfo`, `getMobileOperator`, `getLandlineInfo`, `getPostalCodeInfo`, `getCryptoInfo`, `getBillInfo`, `getPlateInfo`, `getJalaliDateInfo`
- **Normalizers & Formatters:** `preprocessNumber`, `verifyAndNormalize`, `transformToCurrency`, `numberToText`, `formatCurrency`
- **TypeScript Types (`10`):** `BaseOptions`, `BankInfo`, `FinancialInfo`, `OperatorInfo`, `PostalCodeInfo`, `LandlineInfo`, `CryptoInfo`, `BillInfo`, `PlateInfo`, `JalaliDateInfo`

---

## Versioning Policy

This project adheres to [Semantic Versioning](https://semver.org).

## Contributing

Contributions are always welcome! Please review [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits & Sponsor

- Bank, utility bill, and mobile operator SVGs are courtesy of [Zegond's Logos Project](https://github.com/zegond).
- Infrastructure & documentation hosting sponsored by **[Paasta Cloud](https://paasta.cloud)**.

<p>
  <a href="https://paasta.cloud" target="_blank" rel="noopener noreferrer">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./assets/images/paasta-cloud-logo-light.png" />
      <source media="(prefers-color-scheme: light)" srcset="./assets/images/paasta-cloud-logo.png" />
      <img src="./assets/images/paasta-cloud-logo.png" height="28" alt="Paasta Cloud — پاستا کلود" />
    </picture>
  </a>
</p>

## Funding

`zod-ir` is free and open-source software. If it saves you engineering time and you wish to support maintenance:

- **USDT (TRC20) / TRX:** `TWtnFa4xpvH9BvciSzw4hqXUDCibWhcYxX`
- **Bitcoin:** `bc1qf2ry7mpnvncwapgu0al3wkxm4jxecac3s3pmf0`

## License

[MIT](LICENSE) © 2026-PRESENT — [Reza Kheradmandi](https://rezakh.ir)

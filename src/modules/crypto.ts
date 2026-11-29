const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const ALPHABET_MAP: Record<string, number> = {};
for (let i = 0; i < ALPHABET.length; i++) ALPHABET_MAP[ALPHABET.charAt(i)] = i;

function fromBase58(string: string): Uint8Array | null {
  if (string.length === 0) return new Uint8Array(0);
  const bytes = [0];
  for (let i = 0; i < string.length; i++) {
    const char = string[i];
    if (!(char in ALPHABET_MAP)) return null;
    const value = ALPHABET_MAP[char];
    for (let j = 0; j < bytes.length; j++) {
      bytes[j] *= 58;
    }
    bytes[0] += value;
    let carry = 0;
    for (let j = 0; j < bytes.length; j++) {
      bytes[j] += carry;
      carry = bytes[j] >> 8;
      bytes[j] &= 0xff;
    }
    while (carry) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (let i = 0; i < string.length && string[i] === "1"; i++) {
    bytes.push(0);
  }
  return new Uint8Array(bytes.reverse());
}

function getSha256Constants(): { K: Uint32Array; H: Uint32Array } {
  const K = new Uint32Array(64);
  const H = new Uint32Array(8);
  let kIdx = 0;
  let hIdx = 0;
  let n = 2;
  while (kIdx < 64) {
    let isPrime = true;
    for (let d = 2; d * d <= n; d++) {
      if (n % d === 0) {
        isPrime = false;
        break;
      }
    }
    if (isPrime) {
      if (hIdx < 8) {
        const frac = Math.sqrt(n) - Math.floor(Math.sqrt(n));
        H[hIdx++] = (frac * 0x100000000) >>> 0;
      }
      const frac = Math.cbrt(n) - Math.floor(Math.cbrt(n));
      K[kIdx++] = (frac * 0x100000000) >>> 0;
    }
    n++;
  }
  return { K, H };
}

const { K: SHA256_K, H: SHA256_H } = getSha256Constants();

export function sha256(data: Uint8Array): Uint8Array {
  const len = data.length;
  const bitLen = len * 8;
  const wordCount = ((len + 9 + 63) >> 6) << 4;
  const words = new Uint32Array(wordCount);
  for (let i = 0; i < len; i++) {
    words[i >> 2] |= data[i] << (24 - (i & 3) * 8);
  }
  words[len >> 2] |= 0x80 << (24 - (len & 3) * 8);
  words[wordCount - 1] = bitLen >>> 0;
  words[wordCount - 2] = Math.floor(bitLen / 0x100000000) >>> 0;

  const w = new Uint32Array(64);
  let a = SHA256_H[0];
  let b = SHA256_H[1];
  let c = SHA256_H[2];
  let d = SHA256_H[3];
  let e = SHA256_H[4];
  let f = SHA256_H[5];
  let g = SHA256_H[6];
  let h = SHA256_H[7];

  for (let i = 0; i < wordCount; i += 16) {
    for (let j = 0; j < 16; j++) {
      w[j] = words[i + j];
    }
    for (let j = 16; j < 64; j++) {
      const s0 =
        ((w[j - 15] >>> 7) | (w[j - 15] << 25)) ^
        ((w[j - 15] >>> 18) | (w[j - 15] << 14)) ^
        (w[j - 15] >>> 3);
      const s1 =
        ((w[j - 2] >>> 17) | (w[j - 2] << 15)) ^
        ((w[j - 2] >>> 19) | (w[j - 2] << 13)) ^
        (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }

    let ca = a;
    let cb = b;
    let cc = c;
    let cd = d;
    let ce = e;
    let cf = f;
    let cg = g;
    let ch = h;

    for (let j = 0; j < 64; j++) {
      const S1 =
        ((ce >>> 6) | (ce << 26)) ^
        ((ce >>> 11) | (ce << 21)) ^
        ((ce >>> 25) | (ce << 7));
      const chVal = (ce & cf) ^ (~ce & cg);
      const temp1 = (ch + S1 + chVal + SHA256_K[j] + w[j]) >>> 0;
      const S0 =
        ((ca >>> 2) | (ca << 30)) ^
        ((ca >>> 13) | (ca << 19)) ^
        ((ca >>> 22) | (ca << 10));
      const maj = (ca & cb) ^ (ca & cc) ^ (cb & cc);
      const temp2 = (S0 + maj) >>> 0;

      ch = cg;
      cg = cf;
      cf = ce;
      ce = (cd + temp1) >>> 0;
      cd = cc;
      cc = cb;
      cb = ca;
      ca = (temp1 + temp2) >>> 0;
    }

    a = (a + ca) >>> 0;
    b = (b + cb) >>> 0;
    c = (c + cc) >>> 0;
    d = (d + cd) >>> 0;
    e = (e + ce) >>> 0;
    f = (f + cf) >>> 0;
    g = (g + cg) >>> 0;
    h = (h + ch) >>> 0;
  }

  const out = new Uint8Array(32);
  const state = [a, b, c, d, e, f, g, h];
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (state[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (state[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (state[i] >>> 8) & 0xff;
    out[i * 4 + 3] = state[i] & 0xff;
  }
  return out;
}

function verifyBase58Check(decoded: Uint8Array): boolean {
  if (decoded.length !== 25) return false;
  const payload = decoded.subarray(0, 21);
  const hash = sha256(sha256(payload));
  return (
    hash[0] === decoded[21] &&
    hash[1] === decoded[22] &&
    hash[2] === decoded[23] &&
    hash[3] === decoded[24]
  );
}

function getKeccakConstants(): BigUint64Array {
  const RC = new BigUint64Array(24);
  let lfsr = 1;
  for (let i = 0; i < 24; i++) {
    let rc = 0n;
    for (let j = 0; j < 7; j++) {
      if (lfsr & 1) {
        rc |= 1n << BigInt((1 << j) - 1);
      }
      const b7 = (lfsr & 0x80) !== 0;
      lfsr = (lfsr << 1) & 0xff;
      if (b7) {
        lfsr ^= 0x71;
      }
    }
    RC[i] = rc;
  }
  return RC;
}

const KECCAK_RC = getKeccakConstants();
const KECCAK_ROTS: readonly (readonly number[])[] = [
  [0, 36, 3, 41, 18],
  [1, 44, 10, 45, 2],
  [62, 6, 43, 15, 61],
  [28, 55, 25, 21, 56],
  [27, 20, 39, 8, 14],
];

export function keccak256Ascii(str: string): Uint8Array {
  const data = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    data[i] = str.charCodeAt(i);
  }

  const state = new BigUint64Array(25);
  const blockSize = 136;
  const paddedLen = Math.ceil((data.length + 1) / blockSize) * blockSize;
  const padded = new Uint8Array(paddedLen);
  padded.set(data);
  padded[data.length] = 0x01;
  padded[paddedLen - 1] |= 0x80;

  const view = new DataView(padded.buffer);
  for (let offset = 0; offset < paddedLen; offset += blockSize) {
    for (let i = 0; i < 17; i++) {
      state[i] ^= view.getBigUint64(offset + i * 8, true);
    }

    for (let round = 0; round < 24; round++) {
      const C = new BigUint64Array(5);
      for (let x = 0; x < 5; x++) {
        C[x] =
          state[x] ^
          state[x + 5] ^
          state[x + 10] ^
          state[x + 15] ^
          state[x + 20];
      }

      const D = new BigUint64Array(5);
      for (let x = 0; x < 5; x++) {
        const cRight = C[(x + 1) % 5];
        const rot = ((cRight << 1n) | (cRight >> 63n)) & 0xffffffffffffffffn;
        D[x] = C[(x + 4) % 5] ^ rot;
      }

      for (let i = 0; i < 25; i++) {
        state[i] ^= D[i % 5];
      }

      const B = new BigUint64Array(25);
      for (let x = 0; x < 5; x++) {
        for (let y = 0; y < 5; y++) {
          const shift = BigInt(KECCAK_ROTS[x][y]);
          const val = state[x + 5 * y];
          B[y + 5 * ((2 * x + 3 * y) % 5)] =
            shift === 0n
              ? val
              : (((val << shift) | (val >> (64n - shift))) &
                0xffffffffffffffffn);
        }
      }

      for (let x = 0; x < 5; x++) {
        for (let y = 0; y < 5; y++) {
          state[x + 5 * y] =
            B[x + 5 * y] ^
            (~B[((x + 1) % 5) + 5 * y] & B[((x + 2) % 5) + 5 * y]);
        }
      }

      state[0] ^= KECCAK_RC[round];
    }
  }

  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 4; i++) {
    outView.setBigUint64(i * 8, state[i], true);
  }
  return out;
}

function verifyEip55Checksum(address: string): boolean {
  const addr = address.slice(2);
  const lower = addr.toLowerCase();
  const hash = keccak256Ascii(lower);
  for (let i = 0; i < addr.length; i++) {
    const byte = hash[i >> 1];
    const nibble = i % 2 === 0 ? byte >> 4 : byte & 0x0f;
    const char = addr[i];
    if (nibble >= 8) {
      if (char !== lower[i].toUpperCase()) return false;
    } else {
      if (char !== lower[i]) return false;
    }
  }
  return true;
}

const BECH32_ALPHABET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const BECH32_MAP: Record<string, number> = {};
for (let i = 0; i < BECH32_ALPHABET.length; i++) {
  BECH32_MAP[BECH32_ALPHABET.charAt(i)] = i;
}

const BECH32_CONST = 1;
const BECH32M_CONST = 0x2bc830a3;
const BECH32_GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

function bech32Polymod(values: number[]): number {
  let chk = 1;
  for (const v of values) {
    const b = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) {
      if ((b >> i) & 1) {
        chk ^= BECH32_GEN[i];
      }
    }
  }
  return chk;
}

function hrpExpand(hrp: string): number[] {
  const ret: number[] = [];
  for (let i = 0; i < hrp.length; i++) {
    ret.push(hrp.charCodeAt(i) >> 5);
  }
  ret.push(0);
  for (let i = 0; i < hrp.length; i++) {
    ret.push(hrp.charCodeAt(i) & 31);
  }
  return ret;
}

function convertBits(
  data: number[],
  fromBits: number,
  toBits: number,
  pad: boolean
): number[] | null {
  let acc = 0;
  let bits = 0;
  const result: number[] = [];
  const maxv = (1 << toBits) - 1;
  const maxAcc = (1 << (fromBits + toBits - 1)) - 1;
  for (const value of data) {
    if (value < 0 || (value >> fromBits) !== 0) return null;
    acc = ((acc << fromBits) | value) & maxAcc;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      result.push((acc >> bits) & maxv);
    }
  }
  if (pad) {
    if (bits > 0) {
      result.push((acc << (toBits - bits)) & maxv);
    }
  } else if (bits >= fromBits || ((acc << (toBits - bits)) & maxv)) {
    return null;
  }
  return result;
}

function verifyBtcSegwit(address: string): boolean {
  if (address.length < 14 || address.length > 90) return false;
  if (!address.startsWith("bc1")) return false;
  const dataPart = address.slice(3);
  const data: number[] = [];
  for (let i = 0; i < dataPart.length; i++) {
    const c = dataPart[i];
    if (!(c in BECH32_MAP)) return false;
    data.push(BECH32_MAP[c]);
  }
  if (data.length < 7) return false;

  const chk = bech32Polymod(hrpExpand("bc").concat(data));
  const version = data[0];
  const program = convertBits(data.slice(1, -6), 5, 8, false);
  if (!program) return false;

  if (version === 0) {
    if (chk !== BECH32_CONST) return false;
    if (program.length !== 20 && program.length !== 32) return false;
    if (program.length === 20 && address.length !== 42) return false;
    if (program.length === 32 && address.length !== 62) return false;
    return true;
  }
  if (version >= 1 && version <= 16) {
    if (chk !== BECH32M_CONST) return false;
    if (program.length < 2 || program.length > 40) return false;
    return true;
  }
  return false;
}

export type CryptoInfo = {
  ticker: "TRX" | "ETH" | "BTC" | "UNKNOWN";
  network: "TRC20" | "ERC20" | "BITCOIN" | "UNKNOWN";
  isValid: boolean;
  warning?: string;
} | null;

export function getCryptoInfo(address: string): CryptoInfo {
  if (!address || typeof address !== "string") return null;

  if (address.startsWith("T") && address.length === 34) {
    const decoded = fromBase58(address);
    if (
      decoded &&
      decoded.length === 25 &&
      decoded[0] === 0x41 &&
      verifyBase58Check(decoded)
    ) {
      return { ticker: "TRX", network: "TRC20", isValid: true };
    }
  }

  if (address.startsWith("0x") && address.length === 42) {
    if (/^0x[0-9a-fA-F]{40}$/.test(address)) {
      const isLowercase = /^0x[0-9a-f]{40}$/.test(address);
      const isUppercase = /^0x[0-9A-F]{40}$/.test(address);
      if (isLowercase || isUppercase) {
        return {
          ticker: "ETH",
          network: "ERC20",
          isValid: true,
        };
      }
      if (verifyEip55Checksum(address)) {
        return {
          ticker: "ETH",
          network: "ERC20",
          isValid: true,
          warning: "Checksummed",
        };
      }
      return { ticker: "UNKNOWN", network: "UNKNOWN", isValid: false };
    }
  }

  if (/^(1|3)[a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address)) {
    const decoded = fromBase58(address);
    if (
      decoded &&
      decoded.length === 25 &&
      ((address.startsWith("1") && decoded[0] === 0x00) ||
        (address.startsWith("3") && decoded[0] === 0x05)) &&
      verifyBase58Check(decoded)
    ) {
      return { ticker: "BTC", network: "BITCOIN", isValid: true };
    }
  }

  if (verifyBtcSegwit(address)) {
    return { ticker: "BTC", network: "BITCOIN", isValid: true };
  }

  return { ticker: "UNKNOWN", network: "UNKNOWN", isValid: false };
}

export function isCryptoAddress(
  address: string,
  ticker?: "TRX" | "ETH" | "BTC"
): boolean {
  const info = getCryptoInfo(address);
  if (!info || !info.isValid) return false;
  if (ticker && info.ticker !== ticker) return false;
  return true;
}

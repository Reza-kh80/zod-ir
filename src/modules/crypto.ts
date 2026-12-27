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

const U64_MASK = 0xffffffffffffffffn;

const BLAKE2B_IV = new BigUint64Array([
  0x6a09e667f3bcc908n,
  0xbb67ae8584caa73bn,
  0x3c6ef372fe94f82bn,
  0xa54ff53a5f1d36f1n,
  0x510e527fade682d1n,
  0x9b05688c2b3e6c1fn,
  0x1f83d9abfb41bd6bn,
  0x5be0cd19137e2179n,
]);

const BLAKE2B_SIGMA: readonly (readonly number[])[] = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
  [11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4],
  [7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8],
  [9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13],
  [2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9],
  [12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11],
  [13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10],
  [6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5],
  [10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
];

function rotr64(x: bigint, n: bigint): bigint {
  return ((x >> n) | (x << (64n - n))) & U64_MASK;
}

function blake2bG(
  v: BigUint64Array,
  a: number,
  b: number,
  c: number,
  d: number,
  x: bigint,
  y: bigint
): void {
  v[a] = (v[a] + v[b] + x) & U64_MASK;
  v[d] = rotr64(v[d] ^ v[a], 32n);
  v[c] = (v[c] + v[d]) & U64_MASK;
  v[b] = rotr64(v[b] ^ v[c], 24n);
  v[a] = (v[a] + v[b] + y) & U64_MASK;
  v[d] = rotr64(v[d] ^ v[a], 16n);
  v[c] = (v[c] + v[d]) & U64_MASK;
  v[b] = rotr64(v[b] ^ v[c], 63n);
}

export function blake2b(data: Uint8Array, outLen: number): Uint8Array {
  const h = new BigUint64Array(BLAKE2B_IV);
  h[0] ^= 0x01010000n ^ BigInt(outLen);

  const blockCount = Math.max(1, Math.ceil(data.length / 128));
  const m = new BigUint64Array(16);
  const v = new BigUint64Array(16);

  for (let blockIdx = 0; blockIdx < blockCount; blockIdx++) {
    const start = blockIdx * 128;
    const end = Math.min(data.length, start + 128);
    const block = new Uint8Array(128);
    block.set(data.subarray(start, end));
    const view = new DataView(block.buffer);
    for (let i = 0; i < 16; i++) {
      m[i] = view.getBigUint64(i * 8, true);
    }

    const t = BigInt(end);
    const isLast = blockIdx === blockCount - 1;

    for (let i = 0; i < 8; i++) {
      v[i] = h[i];
      v[i + 8] = BLAKE2B_IV[i];
    }
    v[12] ^= t & U64_MASK;
    v[13] ^= t >> 64n;
    if (isLast) {
      v[14] ^= U64_MASK;
    }

    for (let r = 0; r < 12; r++) {
      const s = BLAKE2B_SIGMA[r];
      blake2bG(v, 0, 4, 8, 12, m[s[0]], m[s[1]]);
      blake2bG(v, 1, 5, 9, 13, m[s[2]], m[s[3]]);
      blake2bG(v, 2, 6, 10, 14, m[s[4]], m[s[5]]);
      blake2bG(v, 3, 7, 11, 15, m[s[6]], m[s[7]]);
      blake2bG(v, 0, 5, 10, 15, m[s[8]], m[s[9]]);
      blake2bG(v, 1, 6, 11, 12, m[s[10]], m[s[11]]);
      blake2bG(v, 2, 7, 8, 13, m[s[12]], m[s[13]]);
      blake2bG(v, 3, 4, 9, 14, m[s[14]], m[s[15]]);
    }

    for (let i = 0; i < 8; i++) {
      h[i] ^= v[i] ^ v[i + 8];
    }
  }

  const full = new Uint8Array(64);
  const outView = new DataView(full.buffer);
  for (let i = 0; i < 8; i++) {
    outView.setBigUint64(i * 8, h[i], true);
  }
  return full.slice(0, outLen);
}

const NANO_ALPHABET = "13456789abcdefghijkmnopqrstuwxyz";
const NANO_MAP: Record<string, number> = {};
for (let i = 0; i < NANO_ALPHABET.length; i++) {
  NANO_MAP[NANO_ALPHABET.charAt(i)] = i;
}

const NANO_REGEX = /^(nano|xrb)_[13][13456789abcdefghijkmnopqrstuwxyz]{59}$/;

function decodeNanoBase32(
  input: string,
  outLen: number,
  skipLeadingBits: number
): Uint8Array {
  const out = new Uint8Array(outLen);
  let acc = 0;
  let bits = -skipLeadingBits;
  let idx = 0;
  for (let i = 0; i < input.length; i++) {
    const value = NANO_MAP[input[i]];
    acc = (acc << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out[idx++] = (acc >> bits) & 0xff;
    }
    if (bits > 0) {
      acc &= (1 << bits) - 1;
    } else {
      acc = 0;
    }
  }
  return out;
}

function verifyNanoAddress(address: string): boolean {
  if (!NANO_REGEX.test(address)) return false;
  const body = address.slice(address.indexOf("_") + 1);
  const publicKey = decodeNanoBase32(body.slice(0, 52), 32, 4);
  const checksum = decodeNanoBase32(body.slice(52), 5, 0);
  const hash = blake2b(publicKey, 5);
  for (let i = 0; i < 5; i++) {
    if (hash[4 - i] !== checksum[i]) return false;
  }
  return true;
}

export type CryptoInfo = {
  ticker: "TRX" | "ETH" | "BTC" | "XNO" | "UNKNOWN";
  network: "TRC20" | "ERC20" | "BITCOIN" | "NANO" | "UNKNOWN";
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

  if (verifyNanoAddress(address)) {
    return { ticker: "XNO", network: "NANO", isValid: true };
  }

  return { ticker: "UNKNOWN", network: "UNKNOWN", isValid: false };
}

export function isCryptoAddress(
  address: string,
  ticker?: "TRX" | "ETH" | "BTC" | "XNO"
): boolean {
  const info = getCryptoInfo(address);
  if (!info || !info.isValid) return false;
  if (ticker && info.ticker !== ticker) return false;
  return true;
}

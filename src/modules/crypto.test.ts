import { describe, it, expect } from "vitest";
import { isCryptoAddress, getCryptoInfo } from "./crypto.ts";
import { zCrypto } from "../index.ts";

describe("Crypto Validations", () => {
  it("should validate TRC20 (Tron) addresses correctly", () => {
    const validTrx = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";
    expect(isCryptoAddress(validTrx)).toBe(true);
    expect(isCryptoAddress(validTrx, "TRX")).toBe(true);
    expect(isCryptoAddress(validTrx, "ETH")).toBe(false);

    const info = getCryptoInfo(validTrx);
    expect(info?.ticker).toBe("TRX");
    expect(info?.network).toBe("TRC20");
    expect(info?.isValid).toBe(true);

    const invalidChecksumTrx = "TR7NHqjeKQaGTCi8q8ZY4pL8otSzgjLj6t";
    expect(isCryptoAddress(invalidChecksumTrx)).toBe(false);
    expect(isCryptoAddress(invalidChecksumTrx, "TRX")).toBe(false);
    expect(getCryptoInfo(invalidChecksumTrx)?.isValid).toBe(false);
  });

  it("should validate ERC20 (Ethereum) addresses correctly", () => {
    const validChecksumEth = "0xdAC17F958D2ee523a2206206994597C13D831ec7";
    expect(isCryptoAddress(validChecksumEth)).toBe(true);
    expect(isCryptoAddress(validChecksumEth, "ETH")).toBe(true);
    const checksumInfo = getCryptoInfo(validChecksumEth);
    expect(checksumInfo?.ticker).toBe("ETH");
    expect(checksumInfo?.network).toBe("ERC20");
    expect(checksumInfo?.isValid).toBe(true);
    expect(checksumInfo?.warning).toBe("Checksummed");

    const validMixedCaseEth = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
    expect(isCryptoAddress(validMixedCaseEth)).toBe(true);
    expect(isCryptoAddress(validMixedCaseEth, "ETH")).toBe(true);
    const mixedInfo = getCryptoInfo(validMixedCaseEth);
    expect(mixedInfo?.isValid).toBe(true);
    expect(mixedInfo?.warning).toBe("Checksummed");

    const validLowerEth = "0xdac17f958d2ee523a2206206994597c13d831ec7";
    expect(isCryptoAddress(validLowerEth)).toBe(true);
    expect(isCryptoAddress(validLowerEth, "ETH")).toBe(true);
    const lowerInfo = getCryptoInfo(validLowerEth);
    expect(lowerInfo?.isValid).toBe(true);
    expect(lowerInfo?.warning).toBeUndefined();

    const validUpperEth = "0xDAC17F958D2EE523A2206206994597C13D831EC7";
    expect(isCryptoAddress(validUpperEth)).toBe(true);
    expect(isCryptoAddress(validUpperEth, "ETH")).toBe(true);
    const upperInfo = getCryptoInfo(validUpperEth);
    expect(upperInfo?.isValid).toBe(true);
    expect(upperInfo?.warning).toBeUndefined();

    const invalidMixedCaseEth = "0x5aaeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
    expect(isCryptoAddress(invalidMixedCaseEth)).toBe(false);
    expect(isCryptoAddress(invalidMixedCaseEth, "ETH")).toBe(false);
    expect(getCryptoInfo(invalidMixedCaseEth)?.isValid).toBe(false);
  });

  it("should validate Bitcoin addresses correctly", () => {
    const validBtcLegacy = "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa";
    const validBtcSegwit = "3J98t1WpEZ73CNmQviecrnyiWrnqRhWNLy";
    const validBtcP2wpkh = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh";
    const validBtcTaproot = "bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0";
    const validBtcP2wsh = "bc1qrp33g0q5c5txsprsjtd8d7kuyxjsgn3da5etc43ezgdqupqlzc3srrjwz9";

    expect(isCryptoAddress(validBtcLegacy)).toBe(true);
    expect(isCryptoAddress(validBtcSegwit)).toBe(true);
    expect(isCryptoAddress(validBtcP2wpkh)).toBe(true);
    expect(isCryptoAddress(validBtcTaproot)).toBe(true);
    expect(isCryptoAddress(validBtcP2wsh)).toBe(true);

    expect(isCryptoAddress(validBtcLegacy, "BTC")).toBe(true);
    expect(isCryptoAddress(validBtcTaproot, "BTC")).toBe(true);
    expect(isCryptoAddress(validBtcP2wsh, "BTC")).toBe(true);

    const legacyInfo = getCryptoInfo(validBtcLegacy);
    expect(legacyInfo?.ticker).toBe("BTC");
    expect(legacyInfo?.network).toBe("BITCOIN");
    expect(legacyInfo?.isValid).toBe(true);

    const taprootInfo = getCryptoInfo(validBtcTaproot);
    expect(taprootInfo?.ticker).toBe("BTC");
    expect(taprootInfo?.network).toBe("BITCOIN");
    expect(taprootInfo?.isValid).toBe(true);

    const p2wshInfo = getCryptoInfo(validBtcP2wsh);
    expect(p2wshInfo?.ticker).toBe("BTC");
    expect(p2wshInfo?.network).toBe("BITCOIN");
    expect(p2wshInfo?.isValid).toBe(true);

    const invalidLegacyBtc = "1A1zP1eP5Qaefi2DMPTfTL5SLmv7DivfNa";
    expect(isCryptoAddress(invalidLegacyBtc)).toBe(false);
    expect(isCryptoAddress(invalidLegacyBtc, "BTC")).toBe(false);
    expect(getCryptoInfo(invalidLegacyBtc)?.isValid).toBe(false);

    const invalidBech32Btc = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wla";
    expect(isCryptoAddress(invalidBech32Btc)).toBe(false);
    expect(isCryptoAddress(invalidBech32Btc, "BTC")).toBe(false);
    expect(getCryptoInfo(invalidBech32Btc)?.isValid).toBe(false);

    const invalidCharsetBech32 = "bc1" + "o".repeat(39);
    expect(isCryptoAddress(invalidCharsetBech32)).toBe(false);
    expect(isCryptoAddress(invalidCharsetBech32, "BTC")).toBe(false);
    expect(getCryptoInfo(invalidCharsetBech32)?.isValid).toBe(false);

    const invalidLength39 = "bc1" + "q".repeat(36);
    const invalidLength40 = "bc1" + "q".repeat(37);
    const invalidLength41 = "bc1" + "q".repeat(38);
    expect(isCryptoAddress(invalidLength39)).toBe(false);
    expect(isCryptoAddress(invalidLength40)).toBe(false);
    expect(isCryptoAddress(invalidLength41)).toBe(false);
  });

  it("should validate Nano (XNO) addresses correctly", () => {
    const validNanoGenesis =
      "nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3";
    const validNanoBurn =
      "nano_1111111111111111111111111111111111111111111111111111hifc8npp";
    const validXrbGenesis =
      "xrb_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3";

    expect(isCryptoAddress(validNanoGenesis)).toBe(true);
    expect(isCryptoAddress(validNanoGenesis, "XNO")).toBe(true);
    expect(isCryptoAddress(validNanoGenesis, "BTC")).toBe(false);
    expect(isCryptoAddress(validNanoBurn)).toBe(true);
    expect(isCryptoAddress(validNanoBurn, "XNO")).toBe(true);
    expect(isCryptoAddress(validXrbGenesis)).toBe(true);
    expect(isCryptoAddress(validXrbGenesis, "XNO")).toBe(true);

    const genesisInfo = getCryptoInfo(validNanoGenesis);
    expect(genesisInfo?.ticker).toBe("XNO");
    expect(genesisInfo?.network).toBe("NANO");
    expect(genesisInfo?.isValid).toBe(true);

    const xrbInfo = getCryptoInfo(validXrbGenesis);
    expect(xrbInfo?.ticker).toBe("XNO");
    expect(xrbInfo?.network).toBe("NANO");
    expect(xrbInfo?.isValid).toBe(true);

    const invalidChecksumNano =
      "nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr4";
    expect(isCryptoAddress(invalidChecksumNano)).toBe(false);
    expect(isCryptoAddress(invalidChecksumNano, "XNO")).toBe(false);
    expect(getCryptoInfo(invalidChecksumNano)?.isValid).toBe(false);

    const invalidKeyCharNano =
      "nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3".replace(
        "t6k",
        "t7k"
      );
    expect(isCryptoAddress(invalidKeyCharNano)).toBe(false);
    expect(getCryptoInfo(invalidKeyCharNano)?.isValid).toBe(false);

    const invalidFirstCharNano =
      "nano_4111111111111111111111111111111111111111111111111111hifc8npp";
    expect(isCryptoAddress(invalidFirstCharNano)).toBe(false);

    const invalidAlphabetNano =
      "nano_111111111111111111111111111111111111111111111111111lhifc8npp";
    expect(isCryptoAddress(invalidAlphabetNano)).toBe(false);

    const invalidUppercaseNano = validNanoGenesis.toUpperCase();
    expect(isCryptoAddress(invalidUppercaseNano)).toBe(false);
  });

  it("should reject invalid addresses", () => {
    expect(isCryptoAddress("InvalidAddress123")).toBe(false);
    expect(isCryptoAddress("T123456")).toBe(false);
    expect(isCryptoAddress("0x123")).toBe(false);
    expect(isCryptoAddress("nano_123")).toBe(false);
    expect(isCryptoAddress("")).toBe(false);
    expect(getCryptoInfo("")).toBeNull();
  });

  it("should work with zCrypto schema validator", () => {
    const generalSchema = zCrypto();
    const trxSchema = zCrypto({ ticker: "TRX" });
    const ethSchema = zCrypto({ ticker: "ETH" });
    const btcSchema = zCrypto({ ticker: "BTC" });
    const xnoSchema = zCrypto({ ticker: "XNO" });

    const validTrx = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t";
    const invalidTrx = "TR7NHqjeKQaGTCi8q8ZY4pL8otSzgjLj6t";
    const validEth = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
    const invalidEth = "0x5aaeb6053F3E94C9b9A09f33669435E7Ef1BeAed";
    const validBtc = "bc1p0xlxvlhemja6c4dqv22uapctqupfhlxm9h8z3k2e72q4k9hcz7vqzk5jj0";
    const invalidBtc = "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wla";
    const validXno =
      "nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3";
    const invalidXno =
      "nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr4";

    expect(generalSchema.safeParse(validTrx).success).toBe(true);
    expect(generalSchema.safeParse(validEth).success).toBe(true);
    expect(generalSchema.safeParse(validBtc).success).toBe(true);
    expect(generalSchema.safeParse(validXno).success).toBe(true);
    expect(generalSchema.safeParse(invalidTrx).success).toBe(false);
    expect(generalSchema.safeParse(invalidEth).success).toBe(false);
    expect(generalSchema.safeParse(invalidBtc).success).toBe(false);
    expect(generalSchema.safeParse(invalidXno).success).toBe(false);

    expect(trxSchema.safeParse(validTrx).success).toBe(true);
    expect(trxSchema.safeParse(validEth).success).toBe(false);
    expect(trxSchema.safeParse(invalidTrx).success).toBe(false);

    expect(ethSchema.safeParse(validEth).success).toBe(true);
    expect(ethSchema.safeParse(validBtc).success).toBe(false);
    expect(ethSchema.safeParse(invalidEth).success).toBe(false);

    expect(btcSchema.safeParse(validBtc).success).toBe(true);
    expect(btcSchema.safeParse(validTrx).success).toBe(false);
    expect(btcSchema.safeParse(invalidBtc).success).toBe(false);

    expect(xnoSchema.safeParse(validXno).success).toBe(true);
    expect(xnoSchema.safeParse(validBtc).success).toBe(false);
    expect(xnoSchema.safeParse(invalidXno).success).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import {
  CODE_ALPHABET,
  generateInvitationCode,
  normalizeInvitationCode,
} from "@/features/invitations/code";

const DB_PATTERN = /^MYC-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/;

describe("generateInvitationCode", () => {
  it("matches the database format", () => {
    for (let i = 0; i < 500; i++) {
      expect(generateInvitationCode()).toMatch(DB_PATTERN);
    }
  });

  it("produces different codes", () => {
    const codes = new Set(Array.from({ length: 200 }, () => generateInvitationCode()));
    expect(codes.size).toBe(200);
  });

  it("discards biased bytes (rejection sampling)", () => {
    // 248 is the first value >= the unbiased limit for a 31-char alphabet.
    let call = 0;
    const fake = (length: number) => {
      call++;
      return new Uint8Array(length).fill(call === 1 ? 255 : 0);
    };
    expect(generateInvitationCode(fake)).toBe(`MYC-${CODE_ALPHABET[0].repeat(4)}-${CODE_ALPHABET[0].repeat(4)}`);
    expect(call).toBe(2);
  });
});

describe("normalizeInvitationCode", () => {
  it.each([
    ["MYC-7K4P-Q2XD", "MYC-7K4P-Q2XD"],
    ["myc-7k4p-q2xd", "MYC-7K4P-Q2XD"],
    ["  myc 7k4p q2xd ", "MYC-7K4P-Q2XD"],
    ["7K4PQ2XD", "MYC-7K4P-Q2XD"],
    ["MYC7K4PQ2XD", "MYC-7K4P-Q2XD"],
  ])("normalizes %j", (input, expected) => {
    expect(normalizeInvitationCode(input)).toBe(expected);
  });

  it.each(["", "MYC-7K4P", "MYC-7K4P-Q2XDZ", "MYC-0K4P-Q2XD", "MYC-IK4P-Q2XD", "ABC-7K4P-Q2X!"])(
    "rejects %j",
    (input) => {
      expect(normalizeInvitationCode(input)).toBeNull();
    },
  );
});

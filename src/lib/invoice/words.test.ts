import { describe, it, expect } from "vitest";
import { amountInWords, numberToIndianWords } from "./words";

describe("amountInWords", () => {
  it.each([
    [0, "Rupees Zero Only"],
    [100, "Rupees One Only"],
    [12345, "Rupees One Hundred Twenty Three and Forty Five Paise Only"],
    [11800, "Rupees One Hundred Eighteen Only"],
    [123400, "Rupees One Thousand Two Hundred Thirty Four Only"],
    [10000000, "Rupees One Lakh Only"],
    [1234567800, "Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only"],
  ])("%i paise", (paise, words) => expect(amountInWords(paise as number)).toBe(words));
  it("rejects negatives and fractions", () => {
    expect(() => amountInWords(-1)).toThrow(RangeError);
    expect(() => amountInWords(1.5)).toThrow(RangeError);
  });
  it("handles round numbers in words", () => {
    expect(numberToIndianWords(100000)).toBe("One Lakh");
    expect(numberToIndianWords(20)).toBe("Twenty");
  });
});

import { describe, expect, it } from "vitest";
import { parseContactsImport } from "./contacts";
import type { SavedContact } from "./store";

const ADA = "AdaS7QmK9p2XvRt4wYz8BnC3dF6gHjL5sAxK9p";
const LOOKALIKE_44 = "AdaS3WnM8q1ZtYu5xCv7BdE2fG9hJkL4mN6xK9p";
const OTHER = "ZzZz11111111111111111111111111111111111111";

const existing: SavedContact[] = [{ address: ADA, name: "Ada's Shop" }];

describe("parseContactsImport", () => {
  it("imports valid rows and reports the count", () => {
    const r = parseContactsImport(JSON.stringify([{ name: "Bola", address: OTHER }]), existing);
    expect(r.imported).toBe(1);
    expect(r.skipped).toBe(0);
    expect(r.flagged).toHaveLength(0);
    expect(r.contacts[0].name).toBe("Bola");
  });
  it("skips rows with no name, a bad address, or a duplicate", () => {
    const r = parseContactsImport(JSON.stringify([
      { name: "", address: OTHER },
      { name: "Bad", address: "not-an-address" },
      { name: "Ada again", address: ADA },
      { name: "Bola", address: OTHER },
      { name: "Bola twice", address: OTHER },
    ]), existing);
    expect(r.imported).toBe(1);
    expect(r.skipped).toBe(4);
  });
  it("flags a lookalike of an existing contact but still imports it", () => {
    const r = parseContactsImport(JSON.stringify([{ name: "Ada's Shop?", address: LOOKALIKE_44 }]), existing);
    expect(r.imported).toBe(1);
    expect(r.flagged).toHaveLength(1);
    expect(r.flagged[0].resembles).toBe("Ada's Shop");
    expect(r.flagged[0].rule).toContain("first 4 and last 4");
  });
  it("rejects a file that is not JSON, or not a list", () => {
    expect(() => parseContactsImport("not json", existing)).toThrow("not valid JSON");
    expect(() => parseContactsImport(JSON.stringify({ name: "Bola" }), existing)).toThrow("not a contacts list");
  });
});

import { describe, expect, it } from "vitest";
import { originAllowed } from "../src/config";

const listed = ["https://localhost", "http://localhost", "capacitor://localhost"];

describe("origins", () => {
  it("allows the Android WebView and refuses the public site in production", () => {
    expect(originAllowed("https://localhost", listed, "production")).toBe(true);
    expect(originAllowed("http://localhost", listed, "production")).toBe(true);
    expect(originAllowed("capacitor://localhost", listed, "production")).toBe(true);
    expect(originAllowed("https://robinwebc.github.io", ["https://robinwebc.github.io"], "production")).toBe(false);
    expect(originAllowed("http://localhost:5173", listed, "production")).toBe(false);
    expect(originAllowed("https://example.com", ["*"], "production")).toBe(false);
  });

  it("allows the local dev server only outside production", () => {
    expect(originAllowed("http://localhost:5173", [], "development")).toBe(true);
    expect(originAllowed("http://127.0.0.1:5173", [], "test")).toBe(true);
    expect(originAllowed("https://robinwebc.github.io", ["https://robinwebc.github.io"], "development")).toBe(true);
  });
});

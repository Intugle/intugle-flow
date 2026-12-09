import { renderHook } from "@testing-library/react";
import { formatDocumentTitle, useDocumentTitle } from "../use-document-title";

describe("formatDocumentTitle", () => {
  it("brands the page title", () => {
    expect(formatDocumentTitle("Flows")).toBe("Flows | Intugle Flow");
  });

  it("does not double-brand a title that already names the product", () => {
    expect(formatDocumentTitle("Intugle Flow API Keys")).toBe("Intugle Flow API Keys");
  });

  it("falls back to the product name for an empty title", () => {
    expect(formatDocumentTitle(undefined)).toBe("Intugle Flow");
    expect(formatDocumentTitle(null)).toBe("Intugle Flow");
    expect(formatDocumentTitle("   ")).toBe("Intugle Flow");
  });
});

describe("useDocumentTitle", () => {
  it("sets the document title while mounted and resets it on unmount", () => {
    const { unmount } = renderHook(() => useDocumentTitle("Global Variables"));
    expect(document.title).toBe("Global Variables | Intugle Flow");

    unmount();
    expect(document.title).toBe("Intugle Flow");
  });

  it("follows a title that resolves after the first render", () => {
    const { rerender } = renderHook(
      ({ title }: { title?: string }) => useDocumentTitle(title),
      { initialProps: { title: undefined } },
    );
    expect(document.title).toBe("Intugle Flow");

    rerender({ title: "My Flow" });
    expect(document.title).toBe("My Flow | Intugle Flow");
  });
});

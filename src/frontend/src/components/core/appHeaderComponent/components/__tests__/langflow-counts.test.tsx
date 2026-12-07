import { render, screen } from "@testing-library/react";
import { axe } from "@/utils/a11y-test";
import { LangflowCounts } from "../langflow-counts";

type DarkStoreState = {
  stars: number;
  discordCount: number;
};

let mockDarkStoreState: DarkStoreState = {
  stars: 0,
  discordCount: 0,
};

jest.mock("@/stores/darkStore", () => ({
  useDarkStore: (selector: (state: Record<string, unknown>) => unknown) =>
    selector({
      refreshStars: jest.fn(),
      refreshDiscordCount: jest.fn(),
      ...mockDarkStoreState,
    }),
}));

describe("LangflowCounts", () => {
  beforeEach(() => {
    mockDarkStoreState = { stars: 0, discordCount: 0 };
  });

  it("should_have_no_axe_violations with zero counts", async () => {
    const { container } = render(<LangflowCounts />);

    expect(await axe(container)).toHaveNoViolations();
  });

  it("should_have_no_axe_violations with non-zero counts", async () => {
    mockDarkStoreState = { stars: 42000, discordCount: 1234 };
    const { container } = render(<LangflowCounts />);

    expect(await axe(container)).toHaveNoViolations();
  });

  it("renders nothing when community links are disabled", () => {
    const { container } = render(<LangflowCounts />);

    expect(container).toBeEmptyDOMElement();
  });
});

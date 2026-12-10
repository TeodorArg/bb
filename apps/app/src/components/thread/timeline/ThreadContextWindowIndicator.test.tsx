// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ThreadContextWindowCard } from "./ThreadContextWindowIndicator";

const usage = {
  usedTokens: 87_361,
  modelContextWindow: 258_400,
  estimated: false,
};

afterEach(cleanup);

describe("reported context and next-turn model", () => {
  it("updates the selected model without inventing a new provider measurement", () => {
    const { rerender } = render(
      <ThreadContextWindowCard usage={usage} nextTurnModelLabel="Astra 6.2" />,
    );
    expect(screen.getByText("Last reported context window")).toBeTruthy();
    expect(screen.getByText("Astra 6.2")).toBeTruthy();
    expect(screen.getByText("34% used")).toBeTruthy();
    expect(screen.getByText(/258k tokens/)).toBeTruthy();

    rerender(
      <ThreadContextWindowCard usage={usage} nextTurnModelLabel="Sol 6.2" />,
    );
    expect(screen.queryByText("Astra 6.2")).toBeNull();
    expect(screen.getByText("Sol 6.2")).toBeTruthy();
    expect(screen.getByText("Next turn model")).toBeTruthy();
    expect(screen.getByText("34% used")).toBeTruthy();
    expect(screen.getByText(/258k tokens/)).toBeTruthy();

    rerender(
      <ThreadContextWindowCard
        usage={{ ...usage, modelContextWindow: 475_000 }}
        nextTurnModelLabel="Sol 6.2"
      />,
    );
    expect(screen.getByText("18% used")).toBeTruthy();
    expect(screen.getByText(/475k tokens/)).toBeTruthy();
  });
});

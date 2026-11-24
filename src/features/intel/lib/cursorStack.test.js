import { describe, expect, it } from "vitest";
import { CursorStack } from "./cursorStack";

describe("CursorStack", () => {
  it("pushes, pops, peeks and clears cursors", () => {
    const stack = new CursorStack();
    expect(stack.hasPrev()).toBe(false);
    expect(stack.depth()).toBe(0);

    stack.push("cursor1");
    stack.push("cursor2");

    expect(stack.hasPrev()).toBe(true);
    expect(stack.depth()).toBe(2);
    expect(stack.peek()).toBe("cursor2");

    expect(stack.pop()).toBe("cursor2");
    expect(stack.depth()).toBe(1);
    expect(stack.peek()).toBe("cursor1");

    stack.clear();
    expect(stack.hasPrev()).toBe(false);
    expect(stack.depth()).toBe(0);
  });
});

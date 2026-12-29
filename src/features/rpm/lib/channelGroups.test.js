import { describe, expect, it } from "vitest";
import { applyGroupRename, groupIndex, matchesChannel } from "./channelGroups";

describe("channel groups helpers", () => {
  it("indexes raw keys to their group", () => {
    const ix = groupIndex([{ id: 1, slug: "vl", name: "ValueLeaf", members: [{ key: "valueleaf" }, { key: "vl" }] }]);
    expect(ix.vl).toEqual({ id: 1, slug: "vl", name: "ValueLeaf" });
    expect(ix.other).toBeUndefined();
  });
  it("searches key, label, spellings and group", () => {
    const r = { key: "valueleaf", label: "ValueLeaf", variants: ["Value_Leaf"], group: "VL" };
    expect(matchesChannel(r, "value_l")).toBe(true);
    expect(matchesChannel(r, "vl")).toBe(true);
    expect(matchesChannel(r, "credit")).toBe(false);
    expect(matchesChannel(r, "")).toBe(true);
  });
  it("re-points the filter after a rename", () => {
    expect(applyGroupRename(["group:a", "x"], "a", "b")).toEqual(["group:b", "x"]);
  });
});

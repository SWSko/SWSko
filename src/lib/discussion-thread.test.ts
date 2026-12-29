import { expect, it } from "vitest";
import { replyCount } from "./discussion-thread";

it("spočíta odpovede vo všetkých úrovniach", () => {
  const posts = [
    { id: "a", parent_id: null },
    { id: "b", parent_id: "a" },
    { id: "c", parent_id: "b" },
    { id: "d", parent_id: null },
  ];
  expect(replyCount(posts, "a")).toBe(2);
  expect(replyCount(posts, "d")).toBe(0);
});

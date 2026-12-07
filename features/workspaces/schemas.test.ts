import assert from "node:assert/strict";
import test from "node:test";

import { addMemberSchema, createWorkspaceSchema } from "./schemas";

test("trims valid workspace names and enforces name limits", () => {
  assert.deepEqual(createWorkspaceSchema.parse({ name: "  Product Team  " }), {
    name: "Product Team",
  });
  assert.equal(createWorkspaceSchema.safeParse({ name: "x" }).success, false);
  assert.equal(createWorkspaceSchema.safeParse({ name: "x".repeat(61) }).success, false);
});

test("normalizes invited member details and accepts supported roles", () => {
  assert.deepEqual(
    addMemberSchema.parse({
      name: "  Amina Khan ",
      email: " AMINA@example.com ",
      role: "MEMBER",
    }),
    { name: "Amina Khan", email: "amina@example.com", role: "MEMBER" },
  );
  assert.equal(
    addMemberSchema.safeParse({
      name: "Amina Khan",
      email: "amina@example.com",
      role: "OWNER",
    }).success,
    false,
  );
});

test("rejects invalid member names and email addresses", () => {
  const valid = { name: "Amina Khan", email: "amina@example.com", role: "ADMIN" };
  assert.equal(addMemberSchema.safeParse({ ...valid, name: " " }).success, false);
  assert.equal(addMemberSchema.safeParse({ ...valid, email: "invalid" }).success, false);
});

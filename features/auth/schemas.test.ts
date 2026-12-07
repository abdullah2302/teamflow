import assert from "node:assert/strict";
import test from "node:test";

import {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "./schemas";

test("normalizes sign-up names and email addresses", () => {
  assert.deepEqual(
    signUpSchema.parse({
      name: "  Amina Khan ",
      email: "  AMINA@example.com ",
      password: "password123",
    }),
    {
      name: "Amina Khan",
      email: "amina@example.com",
      password: "password123",
    },
  );
});

test("rejects invalid sign-up names, email addresses, and password lengths", () => {
  const valid = {
    name: "Amina Khan",
    email: "amina@example.com",
    password: "password123",
  };
  assert.equal(signUpSchema.safeParse({ ...valid, name: "A" }).success, false);
  assert.equal(
    signUpSchema.safeParse({ ...valid, email: "not-an-email" }).success,
    false,
  );
  assert.equal(signUpSchema.safeParse({ ...valid, password: "short" }).success, false);
  assert.equal(
    signUpSchema.safeParse({ ...valid, password: "p".repeat(73) }).success,
    false,
  );
});

test("validates sign-in and forgot-password email input", () => {
  assert.deepEqual(signInSchema.parse({ email: " USER@example.com ", password: "x" }), {
    email: "user@example.com",
    password: "x",
  });
  assert.equal(signInSchema.safeParse({ email: "bad", password: "" }).success, false);
  assert.equal(forgotPasswordSchema.safeParse({ email: "bad" }).success, false);
  assert.equal(
    forgotPasswordSchema.safeParse({ email: "user@example.com" }).success,
    true,
  );
});

test("requires matching valid passwords when resetting a password", () => {
  assert.equal(
    resetPasswordSchema.safeParse({
      password: "password123",
      confirmPassword: "password123",
    }).success,
    true,
  );
  assert.equal(
    resetPasswordSchema.safeParse({
      password: "password123",
      confirmPassword: "different",
    }).success,
    false,
  );
  assert.equal(
    resetPasswordSchema.safeParse({
      password: "short",
      confirmPassword: "short",
    }).success,
    false,
  );
});

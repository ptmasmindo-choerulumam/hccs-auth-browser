import test from "node:test";
import assert from "node:assert/strict";

import { createClient } from "../src/index.js";

function createRuntime(overrides = {}) {
  const runtime = {
    localStorage: {
      getItem: () => "",
    },
    location: {
      href: "",
    },
    fetch: async () => new Response("ok", { status: 200 }),
  };
  return { ...runtime, ...overrides };
}

test("appURL normalizes path with basePath", () => {
  const client = createClient({ basePath: "/app-contractor" }, createRuntime());
  assert.equal(client.appURL("/api/employees"), "/app-contractor/api/employees");
});

test("apiFetch sends bearer token when available", async () => {
  let capturedAuthorization = "";
  const runtime = createRuntime({
    localStorage: { getItem: () => "valid-token" },
    fetch: async (_url, options) => {
      const headers = new Headers(options.headers);
      capturedAuthorization = headers.get("Authorization");
      return new Response("ok", { status: 200 });
    },
  });

  const client = createClient({ basePath: "/", useHccsMiddleware: true }, runtime);
  const response = await client.apiFetch("/api/auth/me");

  assert.equal(response.status, 200);
  assert.equal(capturedAuthorization, "Bearer valid-token");
});

test("apiFetch redirects to login when token is missing", async () => {
  const runtime = createRuntime();
  const client = createClient({ useHccsMiddleware: true, loginPath: "/auth/sign-in" }, runtime);

  await assert.rejects(() => client.apiFetch("/api/auth/me"), {
    message: "Token login HCCS tidak ditemukan.",
  });
  assert.equal(runtime.location.href, "/auth/sign-in");
});

test("apiFetch handles unauthorized response", async () => {
  const runtime = createRuntime({
    localStorage: { getItem: () => "invalid-token" },
    fetch: async () => new Response("invalid credential", { status: 401 }),
  });
  const client = createClient({ useHccsMiddleware: true, loginPath: "/auth/sign-in" }, runtime);

  await assert.rejects(() => client.apiFetch("/api/auth/me"), {
    message: "Credential HCCS tidak valid atau sudah kedaluwarsa.",
  });
  assert.equal(runtime.location.href, "/auth/sign-in");
});

test("checkPageAccess hits has-access endpoint once", async () => {
  const calls = [];
  const runtime = createRuntime({
    localStorage: { getItem: () => "valid-token" },
    fetch: async (url) => {
      calls.push(String(url));
      return new Response("ok", { status: 200 });
    },
  });
  const client = createClient({
    basePath: "http://example.test/",
    useHccsMiddleware: true,
    pageName: "admin",
  }, runtime);

  const response = await client.checkPageAccess();
  assert.equal(response.status, 200);
  assert.deepEqual(calls, ["http://example.test/api/auth/has-access-to-page?page=admin"]);
});

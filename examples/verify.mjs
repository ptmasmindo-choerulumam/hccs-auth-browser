import { createClient } from "../src/index.js";

const runtime = {
  localStorage: {
    getItem: () => "valid-token",
  },
  location: {
    href: "",
  },
  fetch: globalThis.fetch,
};

const client = createClient(
  {
    basePath: "http://mock-hccs:8080",
    useHccsMiddleware: true,
    loginPath: "/auth/sign-in",
  },
  runtime
);

const response = await client.apiFetch("/api/auth/me");
if (!response.ok) {
  throw new Error(`expected status 200, got ${response.status}`);
}

runtime.localStorage.getItem = () => "";
let missingTokenError = "";
try {
  await client.apiFetch("/api/auth/me");
} catch (error) {
  missingTokenError = error instanceof Error ? error.message : String(error);
}

if (!missingTokenError.includes("Token login HCCS tidak ditemukan.")) {
  throw new Error("expected missing token error");
}

process.stdout.write("browser auth helper verified\n");

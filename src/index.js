function normalizeBasePath(basePath) {
  const trimmed = String(basePath || "/").trim();
  if (!trimmed) {
    return "/";
  }
  return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
}

export function createClient(config = {}, runtime = window) {
  const settings = {
    basePath: normalizeBasePath(config.basePath),
    useHccsMiddleware: Boolean(config.useHccsMiddleware),
    accessTokenStorageKey: config.accessTokenStorageKey || "accessToken",
    loginPath: config.loginPath || "/auth/sign-in",
  };

  function appURL(path) {
    const normalized = String(path || "").replace(/^\/+/, "");
    return `${settings.basePath}${normalized}`;
  }

  function getAccessToken() {
    return (runtime.localStorage.getItem(settings.accessTokenStorageKey) || "").trim();
  }

  function redirectToLogin() {
    if (!settings.useHccsMiddleware) {
      return;
    }
    runtime.location.href = settings.loginPath;
  }

  async function apiFetch(path, options = {}) {
    const token = getAccessToken();
    if (settings.useHccsMiddleware && !token) {
      redirectToLogin();
      throw new Error("Token login HCCS tidak ditemukan.");
    }

    const headers = new Headers(options.headers || {});
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const response = await runtime.fetch(appURL(path), {
      ...options,
      headers,
    });

    if (settings.useHccsMiddleware && (response.status === 401 || response.status === 403)) {
      redirectToLogin();
      throw new Error("Credential HCCS tidak valid atau sudah kedaluwarsa.");
    }

    if (settings.useHccsMiddleware && response.status === 502) {
      const errorMessage = (await response.clone().text()).toLowerCase();
      if (
        errorMessage.includes("hccs credential check failed") ||
        errorMessage.includes("failed to validate credential")
      ) {
        redirectToLogin();
        throw new Error("Validasi credential ke HCCS gagal.");
      }
    }

    return response;
  }

  return {
    appURL,
    apiFetch,
    getAccessToken,
    redirectToLogin,
  };
}

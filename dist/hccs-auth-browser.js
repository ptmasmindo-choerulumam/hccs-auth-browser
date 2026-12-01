(function (global) {
  function normalizeBasePath(basePath) {
    const trimmed = (basePath || "/").trim();
    if (!trimmed) {
      return "/";
    }
    return trimmed.endsWith("/") ? trimmed : `${trimmed}/`;
  }

  function createClient(config) {
    const settings = {
      basePath: normalizeBasePath(config?.basePath),
      useHccsMiddleware: Boolean(config?.useHccsMiddleware),
      accessTokenStorageKey: config?.accessTokenStorageKey || "accessToken",
      loginPath: config?.loginPath || "/auth/sign-in",
      hasAccessPath: config?.hasAccessPath || "api/auth/has-access-to-page",
      pageName: config?.pageName || config?.appName || "",
    };

    function appURL(path) {
      const normalized = String(path || "").replace(/^\/+/, "");
      return `${settings.basePath}${normalized}`;
    }

    function getAccessToken() {
      return (global.localStorage.getItem(settings.accessTokenStorageKey) || "").trim();
    }

    function redirectToLogin() {
      if (!settings.useHccsMiddleware) {
        return;
      }
      global.location.href = settings.loginPath;
    }

    async function apiFetch(path, options) {
      const token = getAccessToken();
      if (settings.useHccsMiddleware && !token) {
        redirectToLogin();
        throw new Error("Token login HCCS tidak ditemukan.");
      }

      const headers = new Headers(options?.headers || {});
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }

      const response = await global.fetch(appURL(path), {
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

    async function checkPageAccess(options) {
      const pageName = String(options?.pageName || options?.appName || settings.pageName).trim();
      if (!pageName) {
        throw new Error("pageName atau appName wajib diisi.");
      }

      const separator = settings.hasAccessPath.includes("?") ? "&" : "?";
      const path = `${settings.hasAccessPath}${separator}page=${encodeURIComponent(pageName)}`;
      const response = await apiFetch(path, options?.fetchOptions || {});
      if (!response.ok) {
        throw new Error("Akses ke halaman tidak diizinkan.");
      }
      return response;
    }

    return {
      appURL,
      apiFetch,
      checkPageAccess,
      getAccessToken,
      redirectToLogin,
    };
  }

  global.HccsAuthBrowser = {
    createClient,
  };
})(window);

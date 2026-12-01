# hccs-auth-browser

Library JavaScript untuk web browser.

## Contoh pakai

```html
<script src="/static/hccs-auth-browser.js"></script>
<script>
  const client = window.HccsAuthBrowser.createClient({
    basePath: "/app-contractor/",
    useHccsMiddleware: true,
    accessTokenStorageKey: "accessToken",
    loginPath: "/auth/sign-in",
    pageName: "admin",
  });

  // Satu request langsung ke /api/auth/has-access-to-page
  await client.checkPageAccess();
</script>
```

## Unit test

```bash
npm test
```

# Privacy review for a frontend deployment in Italy

Use this engineering checklist with the operator and its privacy adviser before launch. The operator must assess the actual deployment and applicable law. The [catalogue disclosure](../../../web/catalogue/site/privacy.html) describes the static examples only.

## Before the first interaction

1. Inventory cookies and similar access to the device, including web storage, SDKs, pixels, embeds, service workers and fingerprinting. Record purpose, provider, duration, trigger and recipients. Treat strictly necessary storage for a service explicitly requested by the visitor separately from optional tracking. Document any exemption and disclose technical storage too. First-party ownership alone does not establish necessity.
2. Serve licensed fonts, icons and images locally. Check CSS imports, resource hints, fallback URLs, redirects and CDN transformations. A remote font request exposes network metadata even without cookies. Hosting still receives the visitor's IP address.
3. Keep optional vendors out of HTML, preloads, tag managers, static imports and server-side rendering until the relevant decision. Check scripts injected by the platform. For a site with only exempt operations, document them and avoid soliciting unnecessary consent.
4. Serve over HTTPS. Configure response headers including a tested CSP, frame restrictions, referrer policy and MIME sniffing protection. Verify the actual edge response and logs. A static meta policy cannot set frame-ancestors. Keep session IDs in secure HttpOnly cookies with an appropriate SameSite policy. Enforce CSRF protection, throttling, session expiry and authorization on the server. Keep passwords and prompts out of telemetry, URLs and persisted UI state.

## Optional integrations

Create one controller per app or request. Pass it to Consent and explain actual purposes and providers. The app supplies mount and teardown functions. Register a separate gate per integration.

```ts
const preferences = createConsent({ version: '2026-12', purposes: ['media'] })
const dispose = preferences.gate('media', () => {
  const player = mountOptionalPlayer()
  return () => player.destroy()
})
// Call dispose() when the host unmounts.
```

Offer refusal as easily as acceptance, granular choices and a persistent way to change them. Closing without a choice must leave optional services off. A gate controls only work started inside it. Cancel pending work on withdrawal, stop SDKs, remove embeds, handle vendor deletion and test late async completions. A cleanup cannot retract a previous disclosure. Include a storage adapter only after defining retention, expiry, version changes, failure handling and evidence of the choice. Record refusals as well as grants where appropriate. Avoid asking again on each page. The in-memory demonstration forgets its choice on reload.

## Before release

- Publish the operator's notice at collection points and through a permanent link. Review controller and DPO contacts where applicable, purposes and legal bases, recipients, international transfers and safeguards, retention, rights and withdrawal, complaints, required fields and consequences, and automated decisions where relevant. Include hosting, assistant providers and attachments. Check business identification obligations, including Italian VAT number display on the home page where applicable under Article 35(1) of DPR 633/1972.
- Run a fresh browser profile against the deployed URL. Inspect all origins and storage before any action, after refusal, per granted purpose, after revocation and after reload. Check expiry, blocked storage and changing the policy version. Repeat on the login, error, assistant and deep-linked pages. Include DNS hints, WebSockets and response cookies. Review server-side processing separately.
- The [automated catalogue tests](../../../web/catalogue/test/privacy.test.mjs) cover local static output. Recheck after changes to the host, domains, vendors or tracking purposes.

## References to verify with the operator

- [Garante guidelines of 10 June 2021](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/9677876) and [cookie FAQ](https://www.garanteprivacy.it/faq/cookie)
- [GDPR, especially Articles 5, 6, 7, 13, 25 and 32](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng)
- [Google Fonts privacy FAQ](https://developers.google.com/fonts/faq/privacy)

# Publishing npm packages

| Package | Repo folder |
|---|---|
| [`feeef`](https://www.npmjs.com/package/feeef) | `feeef.js/` |
| [`@feeef.dev/cli`](https://www.npmjs.com/package/@feeef.dev/cli) | `cli/` |

No long-lived npm token is used (security audit M-51). `feeef` is published from GitHub Actions
with [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers) (OIDC), which also adds a
provenance attestation. By hand, publish with your own `npm login` and 2FA.

## One-time setup

npm (package `feeef` > Settings):

1. **Trusted publishing**: add a GitHub Actions publisher: organization/user `feeefapp`,
   repository `feeef.js`, workflow `publish-npm.yml`, environment `npm-publish`.
2. **Publishing access**: "Require two-factor authentication and disallow tokens".
3. Revoke the old granular "Bypass 2FA" token (npm > Access Tokens), delete the `NPM_TOKEN`
   secret from the GitHub repo and `~/.config/feeef/npm_token` from laptops.

GitHub (`feeefapp/feeef.js`):

1. Settings > Environments > `npm-publish`: required reviewers (and limit it to `v*` tags).
2. Settings > Rules > a tag ruleset on `v*`: only maintainers may create, update or delete.

## Publish (SDK)

```bash
cd feeef.js
npm run release        # bumps the version, tags v<version>, pushes
```

The tag runs `.github/workflows/publish-npm.yml`: `npm ci`, build, `npm publish --provenance`.
The tag must equal `v` + `package.json` version. A manual run (workflow_dispatch) is a dry run
unless `dry_run` is unchecked.

Manual fallback (your own npm session, npm asks for 2FA):

```bash
npm login
npm run publish:npm
```

## Publish (CLI)

After the SDK version it needs is on the registry:

```bash
cd cli
npm ci
npm test && npm run build
npm login
npm publish --access public
```

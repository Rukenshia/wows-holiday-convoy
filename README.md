# Holiday Convoy Calculator

A SvelteKit SPA for planning World of Warships Holiday Convoy token earnings and spending.

## Requirements

- Node 22.18 or newer (the ship sync script runs TypeScript directly)
- pnpm (version pinned in `package.json` via `packageManager`)

## Developing

```bash
pnpm install
pnpm run dev
```

## Checks

```bash
pnpm run check   # svelte-check
pnpm run test    # vitest
pnpm run lint    # prettier --check + eslint
pnpm run build   # static build into build/
pnpm run format  # prettier --write
```

`task verify` runs check, test, lint and build in one go. The same sequence runs in CI
(`.github/workflows/ci.yml`) on every push to `main` and on pull requests.

## Ship offers

`src/lib/shop/generated-ship-offers.ts` is generated from `src/lib/shop/ship-offers.ts`
plus ship images from the Wargaming encyclopedia API:

```bash
pnpm run sync:ships
```

It needs network access and is deliberately **not** part of `pnpm run build`, so a build
never depends on a third-party API. Re-run it when the configured offers change, and
commit the result.

## Deployment

`task deploy` runs `verify`, then syncs `build/` to
`s3://in.fkn.space/wows-holiday-convoy/` (with `--delete`) and invalidates CloudFront
distribution `E20BIVYUH54JBQ`, which serves `convoy.in.fkn.space`. It asks for
confirmation before touching the bucket.

## License

The code is licensed under the [GNU General Public License v3.0](LICENSE). World of
Warships names, ship images and other game assets belong to Wargaming and are not
covered by this license.

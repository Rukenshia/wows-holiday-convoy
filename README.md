# Holiday Convoy Calculator

A SvelteKit SPA for planning World of Warships Holiday Convoy token earnings and spending.

## Developing

```bash
pnpm install
pnpm run dev
```

## Checks

```bash
pnpm run check
pnpm run lint
pnpm run test
pnpm run build
```

## Deployment

The deploy task builds the static frontend for `convoy.in.fkn.space`, syncs `build/`
to the storage prefix `s3://in.fkn.space/wows-holiday-convoy/`, and invalidates
CloudFront distribution `E20BIVYUH54JBQ`:

```bash
task deploy
```

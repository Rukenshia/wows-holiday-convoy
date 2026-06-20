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

The static build is emitted to `build/` and can be deployed to S3 + CloudFront:

```bash
HOLIDAY_CONVOY_BUCKET=example-bucket \
HOLIDAY_CONVOY_CLOUDFRONT_DISTRIBUTION_ID=EXAMPLE \
task deploy
```

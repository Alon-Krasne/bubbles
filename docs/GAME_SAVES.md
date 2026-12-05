# Apply a save database migration

Apply migrations to the preview database before production. Both targets are configured in `wrangler.jsonc`. Cloudflare Pages deployments do not apply these migrations.

```sh
npx wrangler d1 migrations apply SAVES --remote --env preview
npx wrangler d1 migrations apply SAVES --remote --env production
```

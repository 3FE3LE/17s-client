# Deployment Branches

> Replaced. The per-product `preview-*` branch model no longer exists.

Branch flow, promotions and Vercel deploy rules are in [releasing.md](./releasing.md)
(section "Vercel deployments"). Each deployed app declares `ignoreCommand` in
`apps/<app>/vercel.json`, which runs `tooling/scripts/vercel-ignore.sh @17suit/<app>`.

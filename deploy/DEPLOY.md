# Deploying Bit by Bit

Production: https://bitbybit.benratkey.com, a static site served by nginx. Every push to `main` runs
the typecheck, the tests and the build, then uploads `dist/` (`.github/workflows/deploy.yml`).

## How a deploy works

CI pipes a tarball of `dist/` over SSH using a dedicated key. On the server, that key is pinned to a
forced command (`restrict,command="/var/www/bitbybit/bin/receive"` in `~ubuntu/.ssh/authorized_keys`),
so it can only run `deploy/receive.sh`. That script unpacks the upload into
`/var/www/bitbybit/releases/<timestamp>`, checks there's an `index.html`, atomically repoints
`/var/www/bitbybit/current` at it, and keeps the five newest releases.

GitHub secrets: `VPS_SSH_KEY` (private half of the deploy key), `VPS_KNOWN_HOSTS` (the server's host
key line), `VPS_HOST`.

## Roll back

```
ls /var/www/bitbybit/releases
ln -sfn /var/www/bitbybit/releases/<older> /var/www/bitbybit/current.tmp && mv -T /var/www/bitbybit/current.tmp /var/www/bitbybit/current
```

## First-time setup

1. DNS: an `A` record for `bitbybit.benratkey.com` pointing at the VPS.
2. `sudo mkdir -p /var/www/bitbybit/{bin,releases} && sudo chown -R ubuntu:ubuntu /var/www/bitbybit`,
   then copy `deploy/receive.sh` to `/var/www/bitbybit/bin/receive` (executable).
3. Deploy key: `ssh-keygen -t ed25519 -C bitbybit-deploy`, add the public half to
   `authorized_keys` with the `restrict,command=...` prefix above, and store the private half as the
   `VPS_SSH_KEY` secret.
4. nginx: copy `deploy/nginx-bitbybit.conf` to `sites-available/bitbybit` and
   `deploy/bitbybit-security-headers.conf` to `snippets/`, enable the site,
   `sudo nginx -t && sudo systemctl reload nginx`, then run certbot (command at the top of the conf).
5. If you change `deploy/receive.sh`, copy it to `/var/www/bitbybit/bin/receive` again by hand.
   CI can't update it.

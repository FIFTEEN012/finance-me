# Export and purge portfolio data (one-time, #43)

`scripts/portfolio-export-purge.mjs` does two things in one database transaction:

1. Writes the owner's live portfolio records (investment holdings, orders, dividends, portfolio snapshots) to a JSON file.
2. Deletes the portfolio records of **every** account in `user_records` the way sync deletes do (tombstones: data cleared, `deleted_at` set, `updated_at` bumped so devices drop them).

Nothing else is touched: transactions, goals, categories and other record kinds stay as they are.

## Run

The database URL comes only from `DATABASE_URL` (use `node --env-file`). The script prints the database host and counts, never the connection string or password.

```sh
# 1. Dry run: prints how many records it would export and delete; writes and changes nothing.
node --env-file=.env.local scripts/portfolio-export-purge.mjs \
  --owner owner@example.com --dry-run --require-host-prefix ep-soft-wave

# 2. Real run.
node --env-file=.env.local scripts/portfolio-export-purge.mjs \
  --owner owner@example.com --out ~/finance-backups/portfolio-export.json --require-host-prefix ep-soft-wave
```

- `--owner`: the account whose data is exported, by email or user id.
- `--out`: the export file. It must be outside the project (never commit it) and must not exist yet: an earlier export is never overwritten.
- `--dry-run`: report only.
- `--require-host-prefix`: refuse to run unless the database host starts with this (e.g. the Neon `dev` branch endpoint).

Running it again is safe: it deletes nothing more (the next export is empty).

## Production

Not part of the ticket. At deploy: back up the database (`pg_dump`), get the owner's confirmation, then run against the production endpoint (dry run first) with `--require-host-prefix` set to the production host.

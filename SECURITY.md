# Security policy

## Reporting a problem

Please report security problems privately through GitHub's "Report a vulnerability" button on this repository (Security tab). Do not open a public issue for them. You will get a reply within a few days.

## What is protected

- No account system. Reports store only a category, a rounded location and a time. The caller's IP is kept only as a salted, keyed hash for rate limiting.
- API keys live only in server environment variables.
- Public routes are rate limited, the voice, ask and report routes sit behind bot detection, and request sizes are capped.
- See "Security and privacy" in the README for the full list.

## Supported version

Only the latest commit on `main` is supported.

# Security policy

## Reporting a vulnerability

Please don't open a public issue for security problems. Report them privately
through [GitHub's private vulnerability reporting](https://github.com/wgnrd/lurk/security/advisories/new)
instead.

Include what you found, how to reproduce it, and which version or commit you
tested. This is a hobby project, so I can't promise a response time, but I'll
look at every report.

## Supported versions

Only the latest release gets fixes.

## Scope

lurk is meant to run on a private network. An instance exposed to the internet
without a reverse proxy that adds authentication works as an open stream relay
by design; see [Exposing it beyond your LAN](README.md#exposing-it-beyond-your-lan).
That alone isn't a vulnerability, but ways around a proxy's authentication, or
ways to read other users' data in PocketBase, are.

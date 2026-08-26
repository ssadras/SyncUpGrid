# Security Policy

## Reporting a vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

Instead, use GitHub's private vulnerability reporting for this repo:

1. Go to the [Security tab](https://github.com/ssadras/SyncUpGrid/security).
2. Click **"Report a vulnerability"**.
3. Describe the issue, including steps to reproduce and potential impact.

This opens a private advisory visible only to you and the maintainer, so the
issue can be discussed and fixed before any public disclosure.

If private reporting isn't enabled or available for some reason, you can
instead reach the maintainer ([@ssadras](https://github.com/ssadras))
directly through GitHub rather than filing a public issue.

## What to expect

- Acknowledgement of your report as soon as reasonably possible.
- An assessment of the issue and, if confirmed, a fix or mitigation plan.
- Credit in the advisory/release notes, if you'd like it.

## Scope

This project is a self-hosted app intended for a single team/organization's
internal use (see the README's "Production deployment" section for the
hardening that's already in place, e.g. rate limiting, secure cookies,
default-secret refusal). Reports about the app's own code, dependencies, or
Docker image are in scope. Issues purely about how someone else has deployed
or configured their own instance are generally out of scope, but feel free
to report them anyway if you're unsure.

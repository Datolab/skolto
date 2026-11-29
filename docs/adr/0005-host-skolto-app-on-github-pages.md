# ADR-0005: Host skolto.app on GitHub Pages

## Status

Accepted

## Date

2026-11-28

## Context

The Chrome Web Store listing needs a privacy policy URL, and skolto.app served nothing. The site
is static (`apps/web`, built by Vite). MeetRinger hosts its site on Firebase, from a GitLab
pipeline. skolto lives on GitHub, and the repository is now public (ADR-0004), so GitHub Pages is
included at no cost. Pages for a private repository would need the Datolab organization on GitHub
Team.

## Decision Drivers

- The privacy policy must be live before the first store submission.
- Nothing users receive ships without the secret-value scan.
- Few accounts and secrets to manage.

## Options Considered

### Option 1: Firebase Hosting, like MeetRinger

- **Good:** Same setup as MeetRinger.
- **Bad:** A GCP project, a service-account key stored as a GitHub secret, and more pipeline code.

### Option 2: Cloudflare Pages

- **Good:** Free, fast.
- **Bad:** Another account, an API token as a secret, and the DNS would move.

### Option 3: GitHub Pages, deployed by GitHub Actions

- **Good:** No extra account and no secret: the workflow authenticates with its own OIDC token.
  Free for public repositories.
- **Bad:** Only static files.

## Decision

We will host skolto.app on GitHub Pages. The `Site` workflow builds `apps/web`, scans the build for
the value of every repository secret, and deploys it with `actions/deploy-pages`. It runs on
`vX.Y.Z` tags, like the store deploy, and can be run by hand, so a site change, such as the first
privacy policy, does not wait for an extension release. The privacy policy is served at
`https://skolto.app/privacy/`, and a contract test holds it to the permissions the manifest requests.

## Consequences

### Positive

- No hosting credentials exist to leak or rotate.

### Negative / Trade-offs

- skolto.app's DNS points at GitHub. The domain has to be verified in the Datolab organization's
  Pages settings, so that no other GitHub account can serve a site on it.

### Risks

- If the repository is made private again, Pages stops serving and the store listing's privacy
  policy URL breaks.

## Links

- Related: [ADR-0003](0003-cut-releases-in-github-actions-and-publish-only-from-release-tags.md),
  [ADR-0004](0004-license-skolto-under-mit.md)

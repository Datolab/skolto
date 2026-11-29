# Chrome Web Store deploy runbook

The pipeline publishes skolto (ADR-0003). The **Release** workflow tags a version, and the
**Deploy** workflow uploads that tag's zip and submits it for review. Nobody uploads or submits a
version by hand.

These one-time steps make that possible. Each says who does it and how to check it.

```mermaid
flowchart TD
    S[0. Publish skolto.app<br/>with the privacy policy] --> A
    A[1. Create the store item<br/>as a draft, never submitted] --> B[2. Fill in the listing<br/>and privacy practices]
    B --> C[3. Commit the extension ID<br/>and publisher ID]
    C --> D[4. Chrome Web Store API<br/>credentials as secrets]
    D --> E[5. Release deploy key<br/>and signing key]
    E --> F[6. Run Release:<br/>the pipeline publishes]
```

## 0. Publish skolto.app (you, at the registrar and in GitHub)

The listing's privacy policy URL is `https://skolto.app/privacy/`, served by GitHub Pages
(ADR-0005).

1. **Verify the domain** so no other GitHub account can serve a site on it: Datolab organization
   **Settings → Pages → Add a domain**, `skolto.app`. Add the TXT record GitHub shows, then click
   **Verify**. Verify it on the organization
   (`github.com/organizations/Datolab/settings/pages`), not on your personal account: the
   repository's owner must hold the verification, or the custom domain is refused with "You must
   verify your domain". The TXT host is `_github-pages-challenge-Datolab`.
2. **DNS** at the registrar: delete the parking records (the `162.255.119.97` A record and any URL
   redirect), then add:

   | Type | Host | Value |
   |---|---|---|
   | A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` (four records) |
   | AAAA | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |
   | CNAME | `www` | `datolab.github.io.` |

3. **Custom domain**: repository **Settings → Pages → Custom domain**, `skolto.app`, then tick
   **Enforce HTTPS** once the certificate is issued. `.app` only works over HTTPS, so the site is
   unreachable until then. That can take up to an hour after DNS changes.
4. **Publish**: **Actions → Site → Run workflow** on `main`.

Check: `curl -sI https://skolto.app/privacy/` returns `200`.

## 1. Create the store item (you, in the dashboard)

The Chrome Web Store API can only update an item that already exists, so the item is created once
by hand. **Don't submit it.** The first version that goes to review comes from the pipeline.

1. `pnpm pack` writes `apps/extension/dist/skolto-<version>.zip`.
2. Open the [Developer Dashboard](https://chrome.google.com/webstore/devconsole) as the Datolab
   publisher. Choose **New item** and upload the zip.
3. Leave it as a draft.

Check: the dashboard lists skolto with the status **Draft**.

## 2. Fill in the listing (you, in the dashboard)

The API publishes the package only. The listing, privacy answers and graphics are edited in the
dashboard, and review rejects a submission while any of them is missing. Copy the text from
[STORE_LISTING.md](STORE_LISTING.md):

- **Store listing:** description, category, language, the 128×128 icon, at least one 1280×800
  screenshot, and the 440×280 small promo tile.
- **Privacy practices:** single purpose, permission justifications, remote code, data usage, the
  privacy policy URL.
- **Distribution:** Public (or Unlisted), all regions, free.

Check: the dashboard's **Submit for review** button is enabled. Don't press it.

## 3. Commit the store identity (Claude or you, in the repository)

Both IDs are public identifiers, so they're committed, not stored as secrets:

| Field in `apps/extension/package.json` | Where to find it |
|---|---|
| `chromeWebStore.extensionId` | The 32-letter ID in the item's dashboard URL |
| `chromeWebStore.publisherId` | The dashboard URL: `devconsole/<publisher-id>/<extension-id>/edit`. It's the same as MeetRinger's `PUBLISHER_ID` if both are under the Datolab publisher |

Check: the Deploy workflow's "Read the store listing" step passes.

## 4. Chrome Web Store API credentials (you, in Google Cloud and GitHub)

**If skolto is under the same publisher account as MeetRinger**, reuse MeetRinger's credentials.
The refresh token's `chromewebstore` scope covers every item that account publishes. Copy the
values of MeetRinger's GitLab variables `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and
`GOOGLE_REFRESH_TOKEN` into GitHub:

```bash
gh secret set CWS_CLIENT_ID        # paste GOOGLE_CLIENT_ID when prompted
gh secret set CWS_CLIENT_SECRET    # paste GOOGLE_CLIENT_SECRET
gh secret set CWS_REFRESH_TOKEN    # paste GOOGLE_REFRESH_TOKEN
```

`gh secret set` prompts for the value, so it never lands in your shell history.

**Otherwise**, create new credentials:

1. In [Google Cloud Console](https://console.cloud.google.com/), in a Datolab project, enable the
   **Chrome Web Store API**.
2. Google Auth Platform → **Audience**: set the app to **In production**. While it's in Testing,
   Google expires refresh tokens after 7 days, and deploys start failing with `invalid_grant`.
3. **Clients** → Create client → **Desktop app**. Keep the client ID and secret.
4. Generate a refresh token with MeetRinger's script, signed in as the store publisher account:
   `node ~/dev/meetringer.com/scripts/get-refresh-token.js`. It hardcodes MeetRinger's client ID,
   so edit `CLIENT_ID` first if you use a new client.
5. Set the three `gh secret set` values above.

Check: `gh secret list` shows `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET` and `CWS_REFRESH_TOKEN`.

## 5. Release deploy key and signing key (you, locally and in GitHub)

The Release workflow pushes its commit and tag through a deploy key, because pushes made with
`GITHUB_TOKEN` start no workflows. It signs them with a separate SSH key.

```bash
keys=$(mktemp -d)

# Deploy key: lets the Release workflow push to main
ssh-keygen -t ed25519 -N "" -C "skolto release push" -f "$keys/deploy"
gh repo deploy-key add "$keys/deploy.pub" --allow-write --title "skolto release"
gh secret set RELEASE_DEPLOY_KEY < "$keys/deploy"

# Signing key: signs the release commit and tag
ssh-keygen -t ed25519 -N "" -C "skolto release signing" -f "$keys/signing"
gh auth refresh -s admin:ssh_signing_key
gh ssh-key add "$keys/signing.pub" --type signing --title "skolto release signing"
gh secret set RELEASE_SIGNING_KEY < "$keys/signing"

# The email the release commits carry. It must be a verified email on the GitHub account that
# holds the signing key, or GitHub shows the commits as Unverified.
gh secret set RELEASE_GIT_EMAIL

rm -rf "$keys"
```

Check: `gh repo deploy-key list` shows "skolto release" with write access, and `gh secret list`
shows the three `RELEASE_*` secrets.

## 6. First release (you, in GitHub Actions)

The draft from step 1 already holds the current version, and the store only accepts a higher one.
So the first pipeline release is the next patch at least.

1. **Actions → Release → Run workflow** on `main`, with bump `patch`.
2. The tag it pushes starts **Deploy**. Deploy checks the tag, packs and scans the zip, uploads
   it, and submits it for review.

Check: the Deploy run's last step exits 0, and the dashboard shows the new version **Pending
review**. Google's review usually takes 1 to 3 business days for a new item.

## Rolling back

Don't roll back through the pipeline: an older tag's version is lower than the store's, and the
store rejects it. Fix forward with a new release. In an emergency, use the dashboard's **Package**
history to republish the previous version.

## Troubleshooting

- **`invalid_grant` or `401`:** the refresh token expired or was revoked. Regenerate it (step 4)
  and rerun the failed Deploy job.
- **`403` or `itemNotFound`:** `chromeWebStore.extensionId` doesn't match an item the token's
  account can publish, or `publisherId` belongs to another account.
- **"The uploaded package was invalid":** usually the store already has this version. Cut a new
  release rather than retagging.
- **Upload succeeds, publish fails:** something in the listing or privacy practices is incomplete
  (step 2). Fill it in, then rerun the Deploy job.
- **The Release workflow can't push:** `RELEASE_DEPLOY_KEY` is missing or the deploy key has no
  write access.

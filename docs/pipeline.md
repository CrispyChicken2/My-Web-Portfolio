# The pipeline

What runs before a change reaches `main` and production, what it proves,
what it would not see, and what it costs. Two workflows:

- `.github/workflows/ci.yml` checks every change, and deploys `main` to
  staging;
- `.github/workflows/promote.yml`, run by hand, puts staging on production.

Vercel also builds every pull request as a preview, from its source, to look
at. A preview is never promoted.

## The three jobs

Every pull request and every push to `main` runs all three, on Node 24, the
version `package.json` names and Vercel builds with. A newer push to a pull
request cancels the run it makes stale. On `main` nothing is cancelled: every
commit there is deployed, so every one is checked to the end. The jobs get a
read-only token, and no checkout keeps it.

| Job | What it proves | Takes |
| --- | --- | --- |
| `build` | The lockfile installs with no package's install scripts. No runtime dependency has a known advisory of high severity or worse. The 44 unit tests pass. The site builds once, with `vercel build`, into the form Vercel serves without building: `.vercel/output`, uploaded as `site`. | 12–25 s |
| `architecture` | The two rules in `architecture.config.json` hold. See below. | 4–13 s |
| `e2e` | Once `build` is done: its static files, served by `vite preview`, work in Chrome as a first visit. See below. | 48–95 s |

**`architecture`** runs `scripts/check-architecture.mjs`, which needs no
dependency:

- **seams-import-nothing:** `quality.js`, `framing.js`, `windows.js` and
  `params.js`, the modules the unit tests reach, import nothing. They take
  what they need as arguments, so a test can run them without a browser,
  three.js or React.
- **plain-version-stays-plain:** nothing reached from `src/main.jsx` is under
  `src/room/` or `src/screen/`. The plain version is what phones get, and it
  stays light.

It prints `[PASS]` per rule, with the number of files checked, or `[FAIL]`
with the file and the import it found, or the whole chain of imports from the
entry. Each rule carries its reason, and a failure prints it.

**`e2e`** runs `e2e/first-visit.e2e.js` with Playwright. It drives the Chrome
the runner already has, so it downloads no browser. The runners have no GPU,
so Chrome draws with SwiftShader, in software, and nothing in the test is
timed. It checks two things.

The Room:

- it reaches its Start card;
- its first frame compiled no shader that the Loader had not already
  compiled. The Room counts them on its stage as `data-late-shaders`, and the
  test expects `0`;
- Start opens the Portfolio on the Screen.

The plain version opens with its content.

In both tests, no page may throw.

Locally:

```powershell
npm run check:architecture
npm run build; npm run test:e2e   # serves dist on :4173, needs Chrome installed
```

## The ruleset

`main` takes only green pull requests. The ruleset is
**main takes only green pull requests** (id 30985231, Settings → Rules →
Rulesets), with no bypass, the owner included:

- `main` cannot be deleted or force-pushed;
- every change arrives by pull request. No approval is required: this is a
  one-person project;
- `build`, `architecture` and `e2e`, from GitHub Actions, must pass on a
  branch that is up to date with `main`.

SonarCloud's quality gate and Vercel's preview also report on every pull
request, but neither is required. Neither is `deploy-staging`: it runs on
`main` only, after the merge. SonarCloud failed #47 on its security
rating, which turned up three real findings, all fixed in that pull request.

## Staging and production

Vercel no longer deploys `main` by itself: `vercel.json` turns its Git
deployments off for `main`. Production changes only by promotion.

**Staging.** On `main` only, once `build`, `architecture` and `e2e` have
passed on the commit, `deploy-staging` uploads the `site` they passed, as it
is: `vercel deploy --prebuilt --prod --skip-domain`.

- It is a production deployment, built once for its commit, that does not get
  `oscar-hunaut.dev`.
- GitHub records it in the `staging` environment, with its address. Vercel
  asks for a login to open that address.
- A red job stops it: `deploy-staging` needs all three, and a job whose need
  failed does not run.

**The promotion.** Actions → Promote → Run workflow, on `main`.

- It reads staging's last deploy from GitHub.
- If that deploy passed, `vercel promote` gives `oscar-hunaut.dev` to that
  very deployment. Nothing is built again.
- It then checks, through Vercel's API, that the domain serves that
  deployment's ID.

**When staging's last deploy failed**, is still running, or never happened,
the promotion stops red and promotes nothing. Production keeps what it has. It
does not fall back to an older deploy that passed: that would put on
production something staging no longer shows.

**The token.** `VERCEL_TOKEN` is a secret of the `staging` and `Production`
environments only, and only `main` can deploy to `staging`. No job on a pull
request gets it: `vercel build` needs the project's settings, not a token,
and the workflow writes them.

**Going back.** Promote does only one thing: staging's last deploy. To put an
older deployment back, use Vercel's Instant Rollback, in the dashboard or with
`vercel rollback`.

## Seen stopping a real mistake

Two pull requests made a mistake on purpose, each of a kind the old pipeline,
a single `build` job, let through.

- **[#48](https://github.com/CrispyChicken2/My-Web-Portfolio/pull/48), three.js
  in the window manager.**
  - **The mistake.** The first push named the window manager's clamp with
    three.js's `MathUtils.clamp`. The unit tests and the build passed it.
  - **What stopped it.**
    [`architecture` went red](https://github.com/CrispyChicken2/My-Web-Portfolio/actions/runs/52998339763/job/164097969462):
    `[FAIL] seams-import-nothing: src/screen/windows.js imports 'three'`.
    GitHub refused the merge: "the base branch policy prohibits the merge".
  - **The outcome.** The second push wrote the clamp in the module. All three
    jobs passed, and it merged.
- **[#49](https://github.com/CrispyChicken2/My-Web-Portfolio/pull/49), the
  retired shadow type.**
  - **The mistake.** It restored `PCFSoftShadowMap`, the mistake described
    under [A breaking upgrade](#a-breaking-upgrade). The unit tests, the build
    and `architecture` passed it.
  - **What stopped it.**
    [`e2e` went red](https://github.com/CrispyChicken2/My-Web-Portfolio/actions/runs/52999058722/job/164100517273):
    "materials compiled late by the first frame, expected "0", received
    "151"".
  - **The outcome.** It was closed without merging.

## What the pipeline would not catch

| What gets through | Why | The test that would catch it, and at what level |
| --- | --- | --- |
| A Room that got slower without compiling anything late: a heavier texture, more geometry | `e2e` times nothing. Software rendering on a shared runner varied from 48 to 95 s for the same code. | Timing on real visitors' machines, in production: the time to the Start card, reported from the page, on real-user monitoring such as Vercel Speed Insights |
| A Room that looks wrong: the light's colour, an object gone | `e2e` checks that the Room reaches its Start card and opens the Portfolio, not what it looks like | A screenshot comparison from a fixed Viewpoint, end to end. Not done: SwiftShader's pixels are not a GPU's, so it would break on every design tweak. A person looks at the Vercel preview instead. |
| A phone sent to the Room instead of the plain version | `e2e` opens a 1280 × 800 window. Anything narrower than 820 or lower than 480 should go to `/classic.html`. | One more end-to-end test at a phone's size, such as 390 × 844, expecting `/classic.html`. About a second, in the same job. |
| A staging deploy that does not work although its files passed: a header or a route only Vercel applies | `e2e` tests the files before they are deployed. Nothing opens staging itself, which asks for a Vercel login. | The same browser test against staging's address, end to end on the real deployment, with Vercel's protection bypass for automation, before Promote is allowed to run |
| An advisory published after a merge | `npm audit` runs only when something is pushed | The same audit on a weekly schedule |

## What one push costs

The repository is public, so its standard runners are free. If it were
private, GitHub rounds **each job** up to a whole minute, on Linux at 1×.
GitHub Free includes 2,000 minutes a month.

| | Measured | Billed |
| --- | --- | --- |
| `build` | 12–20 s | 1 min |
| `architecture` | 4–13 s | 1 min |
| `e2e` | 48–95 s | 1–2 min |
| **One run** | 73–132 s from start to end | **3–4 min** (it was 1 with `build` alone) |

The times come from the eight runs of #47, #48, #49 and `main` on
31 December 2026.

A change merged in one push costs two runs, one on its pull request and one on
`main`, so 6–8 minutes. Each further push to the pull request adds 3–4
minutes. On GitHub Free, that is 250 to 330 changes a month.

How to cut it, from the largest saving:

- **Fold `architecture` into `build`.** Its work takes a few seconds but is
  billed a whole minute. Folding it saves 1 minute a run, a quarter to a
  third of the bill. The price: one required check fewer, and its failure
  shows in `build`'s log.
- **Don't run `e2e` again on `main`.** The ruleset requires a branch up to
  date with `main`, so the commit that lands has the tree its pull request
  already tested. Skipping it there saves 1–2 minutes a change. The price:
  the commit Vercel deploys is checked only through its identical tree.
- **Skip `e2e` when nothing it can see changed**, such as a change to `docs/`
  alone. Use a condition on the job, not a `paths` filter on the workflow. A
  required check skipped by its job's `if` counts as passed, while one whose
  workflow never started stays pending and blocks the merge.

## A breaking upgrade

**What happened.**

- three.js 0.185 retired `PCFSoftShadowMap`. Set, it is swapped for
  `PCFShadowMap` on the first shadow pass, and that changes the program of
  every lit material.
- The Loader waits until every shader has been compiled. The first frame then
  compiled all 151 materials a second time, which held the Start card back by
  about twenty seconds on a first visit.
- The unit tests and the build passed, and so did CI. It was found by hand.

**How it would go now.** An upgrade arrives as a pull request, like any
change. Which job shows a break first depends on what broke:

- **An export renamed or removed:** `build`, which fails as it bundles the
  import.
- **A change in behaviour on a first visit:** `e2e`. That covers a shader
  compiled late, a page that throws, a Start card never reached, and a
  Portfolio that does not open. #49 replays the three.js case: red, with 151.
- **`architecture` does not see upgrades,** unless the new version gets
  imported somewhere new.

**What still gets through:** a change in how the Room looks, such as new
defaults for colour or tone mapping. See the table above. For that, read the
release's migration notes, which three.js publishes for every version, and
look at the Vercel preview before merging.

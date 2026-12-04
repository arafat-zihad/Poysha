# Poysha

## UI and UX checklist

Current focus is the creator journey from claiming a username to sharing a public page. Payment features are out of scope for this phase.

### 1. Fix interaction and layout issues

- [x] Make the landing-page username form continue to signup on both Enter and click, carrying the entered username into signup.
- [x] Give login and signup distinct page titles. Show field-specific errors beside the relevant fields and keep valid input when submission fails.
- [x] Fix Settings horizontal overflow by replacing the full-width shared photo input with an accessible, visually hidden native input. Verify that its upload control works with the keyboard.
- [x] Preserve unsaved profile edits when switching dashboard sections and after a failed save. Show an unsaved indicator and keep **Save changes** easy to reach on mobile.
- [x] Fetch the public creator profile on the server. Render the creator's name, bio, and image in share metadata, handle missing profiles with a not-found state, and reserve space for the profile while it loads.
- [x] Hide the public Recent activity card until it has meaningful content.

### 2. Make the design consistent and responsive

- [ ] Standardize `Button`, `Input`, and `Card` first. Define semantic colors, spacing, radii, and typography, with consistent focus, hover, pressed, disabled, and error states across the app.
- [ ] Use Poysha's yellow, ink, and metallic rim consistently. Reserve the strongest rim for primary actions and select brand details. Use quieter borders on ordinary panels and a shared active-navigation treatment.
- [ ] Bring a real creator-page example closer to the landing hero and trim sections that repeat the walkthrough.
- [ ] Self-host Plus Jakarta Sans and add an explicit Bangla companion font. Check long names, usernames, and mixed Bangla and English copy on narrow screens.
- [ ] Use brief motion for opening panels, copying links, and saving. Respect reduced motion, including global smooth scrolling.
- [ ] Keep creator and owner workspace navigation mounted across section changes. Reuse session state within each workspace and retain the last successful content during refreshes. Use layout-matched skeletons for first loads.
- [ ] Put owner creator search and filters in the URL so Back restores the previous results.

### 3. Add creator features

- [ ] Move the profile setup prompt to the top of the dashboard for new creators. Add a checklist for photo, bio, and a featured link.
- [ ] Add a live mobile and desktop profile preview using the same profile UI as the public page. Clearly distinguish draft changes from what is live.
- [ ] Add a Home share panel with **Copy link**, native sharing where supported, a manual copy fallback, and **Create tracking link** using the existing Analytics builder.
- [ ] Put the views trend, top traffic sources, and tracked-link performance first in creator Analytics. Add date ranges using the existing Chokh service and keep zero, loading, and unavailable states distinct.

### 4. Verify the creator journey

- [ ] Test claim username → sign up → edit profile → switch sections → save → preview → share at 320 px, 390 px, and desktop widths. Check for horizontal scrolling, lost edits, and unclear feedback.
- [ ] Test with keyboard navigation, reduced motion, mixed-language content, a slow connection, and failed requests. Check visible focus, usable touch targets, and accessible status messages.
- [ ] Establish a deployed mobile performance baseline for the landing and creator pages, then compare LCP, INP, and CLS after the UI changes.

## Code map

For architecture, dependency, and cross-layer questions, start with the Graphify map for the current commit when available. Use it to locate relevant files, then verify behavior in the source. For a known file or symbol, go directly to the source.

GitHub Actions builds a code-only map after each push and pull request update. From the repository root, fetch the artifact for the checked-out commit with an authenticated GitHub CLI:

```sh
poysha_sha=$(git rev-parse HEAD)
poysha_run=$(gh run list --workflow graphify.yml --commit "$poysha_sha" --status success --limit 1 --json databaseId --jq '.[0].databaseId // empty')
if [ -n "$poysha_run" ]; then
  gh run download "$poysha_run" --name "graphify-$poysha_sha" --dir graphify-out
fi
```

The artifact is also available from the GitHub Actions run page. Read the relevant section of `graphify-out/GRAPH_REPORT.md` if present, or filter `graphify-out/graph.json` to the names you need. For example:

```sh
jq --arg term 'withdrawal' '.nodes[] | select((.label // "" | ascii_downcase) | contains($term)) | {id, label, source_file}' graphify-out/graph.json
```

Check `graphify-out/source-commit.txt` against the current HEAD. If the map is unavailable, expired, or stale, use source search. Working-tree edits are visible in the source immediately and enter the map after a push. Agents can read the artifacts without installing Graphify.

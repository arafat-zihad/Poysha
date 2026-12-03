# Poysha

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

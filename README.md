# combined-tools

What the `combined` workflow (`.github/workflows/combined.yml` on master)
needs to merge every open PR into the `combined` branch and publish it,
with the same read-only PR panel as the lab:

- `resolutions/`: the lab's saved conflict fixes (git rerere records) and
  `deleted.txt` for modify/delete clashes.
- `lab/`: the panel (`panel.js`, the lab's, made able to run as a static
  copy), its labels, places and upstream PRs.
- `scripts/`: listing the PRs, merging them, and adding the panel to the
  built site.

Generated from the lab; update it from there rather than by hand.

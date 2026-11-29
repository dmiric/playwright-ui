# Actions tree behaviour

Date: 29 Nov 2026. Status: **implemented in UI build 1.63.0-jh.5**.

The Actions list is a tree. Two interaction rules apply there:

1. The first click on an action selects it.
2. A second click on the already-selected action expands or collapses it, the
   same as clicking its chevron.

Only one branch stays open. Expanding an action closes every other expanded
branch, while keeping the path from the root to that action open. This keeps a
long trace focused on the step being read.

The chevron still works on its own and does not change the selection. The test
tree is unchanged; both rules are opt-in props on the shared `TreeView`, enabled
only by `ActionTreeView`.

![Second click expanded the selected step; the previous step collapsed](../m0/screenshot-tree-behaviour.png)

## Files

| File | Change |
|---|---|
| `packages/trace-viewer/src/ui/actionList.tsx` | Enables both behaviours for the Actions tree |
| `packages/web/src/components/treeView.tsx` | Optional second-click toggle and single-expanded-branch support |

## Verification

`m0` runs the test-site journey on port 8102. After the run:

1. Click `reads the three service areas` once. It selects; it stays collapsed.
2. Click it again. It expands.
3. Click `checks the people behind the studio` twice. It expands and the first
   step collapses.

A Playwright check confirms both rows' `aria-expanded` values at each step.

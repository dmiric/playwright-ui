# Tag-grouped test tree

Date: 30 Nov 2026. Status: **implemented in UI build 1.63.0-jh.13**.

## In plain terms

The test list groups tests by their role tag instead of by file and describe
block. A test tagged `@journey @mentor` appears directly under **mentor**; its
file and `test.describe` levels are hidden.

```text
mentor
  publishes a project and sees an applicant
  runs the cohort and requests the payout
junior
  applies and gets a confirmed seat
  works the cohort and records the outcome
sponsor
  buys a seat before release
  reads the completion report
untagged
  ...
```

The tree opens fully expanded. Tests with no role tag go into **untagged**,
which is placed last. Selecting a test does not scroll the list, so the row stays
where it is.

## Which tag becomes the folder

The first tag other than `@journey` is used as the folder name. If the only tag
is `@journey`, the folder is **journey**. A test with no tags is **untagged**.
Tags still appear beside the test title, and clicking one still filters.

## Switch back

Open **Testing Options** and clear **Group by tags** to use the original file
and describe tree. The setting is remembered in the browser.

## Limits

- A test belongs to one group: its first non-`@journey` tag.
- If two tests have the same title in different files, both remain under the
  same group; their source path is still available in the selected test.
- Filtering and status filters apply after grouping.

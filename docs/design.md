# Interface direction

Use a compact English-language application register. Start directly with the user's entries. The top line holds the page title and a single dark Add application button. Place the demo notice and reset action at the bottom of the list.

## Visual rules

- White canvas, #20211F text, #626660 secondary text, #E3E5E0 dividers. Reserve #A43422 for overdue dates and errors. Always include a text cue.
- System sans, 14px body, 26px medium heading, 12px column labels. Tabular numerals for dates and counts. Use 4px spacing increments.
- Center a 1080px content area. Use 32px desktop gutters, 16px on phones. Rows are at least 60px tall. Keep rows separated by thin rules. No dashboard tiles, gradients, decorative icons or status pills.
- Company and role share a cell. Status is plain text. Use short dates with year when outside the current year. Mark sorted columns with an arrow and aria-sort.

## Interaction

Open a 420px side panel for create and edit. On mobile use a full-screen editor. Order fields as company, role, status, applied date, follow-up, posting link and notes. Keep Save and Cancel visible. Separate Delete from Save. Warn before discarding edits.

Below 700px hide the applied column, stack status below role and keep follow-up right aligned. Offer sorting through a select. Keep touch targets at least 44px. At 360px no horizontal scrolling is needed.

Use real buttons and labeled inputs. Focus the first field on open, contain focus in the dialog and restore it on close. Escape cancels. Use a visible 2px focus ring and announce save errors. Respect reduced motion.

## States and copy

| State | Message | Action |
|---|---|---|
| Loading | Loading applications… | Wait |
| No entries | No applications yet. | Add application |
| Filtered out | No applications match these filters. | Clear filters |
| Read failed | Couldn’t load applications. | Retry |
| Write failed | Changes weren’t saved. | Retry |
| Demo footer | Demo · Saved in this browser | Reset demo |

The HTML study shows a static list with illustrative data. Controls are visual references only.

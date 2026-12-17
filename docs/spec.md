# Product specification · MVP

The primary user applies to multiple employers and wants to answer two questions at a glance. Where did I apply? Who should I contact today?

## Working with applications

1. Open Applications. Default to all records ordered by applied date, newest first. Show total, overdue, due today and upcoming counts across all records. The upcoming view covers tomorrow through seven days from today. Counts open their corresponding views.
2. Select Add application. Enter company and role. Default the applied date to today and status to Applied. Optionally add a posting URL, notes and a follow-up date. Save once. If filters hide the new entry, offer Show all.
3. Search company or role by trimmed, case-insensitive substring. Combine search, a single status and a due view with AND. Show the visible count. Clear filters restores all rows.
4. Sort by company, applied date or follow-up date. Repeating the column action reverses order. Missing dates always sort last. Use ID ascending for ties.
5. Open a row to edit it. Allow any status change, including corrections. Mark a follow-up done to clear its date, or reschedule it. Set the date directly or use a shortcut for tomorrow, three days from today or seven days from today. Confirm deletion with company and role visible. Cancel keeps the entry.
6. Only in demo mode, confirm Reset demo to replace this app’s entries with fresh samples and clear filters.
7. Open a saved posting directly from its row. Export all applications to CSV, including entries hidden by filters. The file uses ISO dates and the current interface language for column headings and statuses.
8. Import a Job Tracker CSV in any supported language. Preview the new and existing applications, then select which new rows to save. If another tab changes the preview, review it again. Match existing applications by ID or identical content. Older CSV files without IDs use content matching. Existing applications keep their current values.
9. Switch between the list and the status board. Both views use the same search and filters. Change status directly on a board card. Confirm before closing an application that has a follow-up date, because closing clears it.

## Record rules

| Field | Rule |
|---|---|
| company, role | Trimmed, 1–120 characters each |
| status | applied, interview, offer, rejected, withdrawn |
| appliedOn | Required calendar date, no later than the user's local today |
| followUpOn | Nullable calendar date on or after appliedOn |
| url | Nullable absolute HTTP(S) URL, max 2048 characters |
| notes | Nullable plain text, max 4000 characters |
| id | Generated UUID, immutable |

Allow repeated applications to the same company. Convert blank optional inputs to null. Rejected and withdrawn are closed. Closing clears the reminder on save, with a warning in the editor. Reopening leaves the date blank. Offer stays active for negotiations.

Store dates as YYYY-MM-DD. A non-null follow-up before today is overdue, equal to today is due today. Refresh on local midnight and tab focus. Never convert date-only values through a UTC timestamp. Reminders appear inside the app only.

## Acceptance examples

Use 2026-12-15 as local today in both adapters.

| Action | Expected result |
|---|---|
| Add an application with only company and role, reload | One new Applied row dated Dec 15 persists |
| Set reminders for Dec 14, 15 and 16 on three earlier applications | One overdue and one due today. On Dec 16 the counts become two and one |
| Close the overdue record, then reopen | No reminder returns |
| Search “  NORTH ” with Interview and Overdue selected | Only matching overdue interviews remain. Summary totals stay fixed |
| Save a blank role or invalid calendar date | Inline error, no write |
| Cancel delete, then confirm delete and reload | Entry survives cancellation and disappears after confirmation |
| Simulate storage quota failure or API outage | Draft remains editable, previous list intact, retry available |
| Reset twice in demo | Exactly 18 samples, no duplicates, other storage keys untouched |

Out of scope for v1 are accounts, shared workspaces, job scraping, email delivery, attachments and cross-device sync.

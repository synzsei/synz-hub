# 18: Show Project Progress

Status: resolved
Slice: 4 Projects and Tasks
Blocked by: 14
Spec: [spec.md](../spec.md)

## Done when

- [x] Each Project shows its Progress in the Project list and on its own page
- [x] 6 Done, 4 open and 2 Canceled shows 60%
- [x] A Project with no Tasks, or only Canceled ones, shows "No tasks yet" or similar rather than 0% or an error
- [x] Progress uses Status Categories, so renaming Statuses doesn't change it

## Comments

2026-12-24: Built. `src/lib/progress.ts` works it out from the number of Tasks in each category, for the list on the server and for a Project's own page in the browser. It rounds down, so 100% means that everything is done.

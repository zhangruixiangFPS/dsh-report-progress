---
name: report-progress
description: Use when the user wants the agent's live work progress saved to the cloud, or whenever a task is long-running, multi-step, or the user asks for status updates. Reports go to a textdb.online record via the report_progress tool and can be viewed from any browser.
---

# Report progress to the cloud

Use the `report_progress` tool to keep a live, externally viewable log of what
you are doing. Each call appends a timestamped note to a cloud document.

## When to report

Call `report_progress` at these moments, without being asked:

- When you **start** a material step or a long-running operation.
- When you **finish** a meaningful step.
- When you hit a **blocker** or change plan.
- When the user asks for status, or a task spans several tool calls.
- At the end of a turn, include `summary` describing the current overall state.

Do not call it for trivial single-step work. Keep each note to one concise
sentence; the cloud document is for a human scanning current status.

## Parameters

- `phase`: short label such as `plan`, `implement`, `test`, `blocked`, `done`.
- `message`: one sentence describing what is happening now.
- `status`: one of `start`, `progress`, `done`, `blocked` (defaults to `progress`).
- `detail`: optional paths, counts, or next action.
- `summary`: optional overall state shown at the top of the document.

## Viewing the report

After a successful call the tool returns a `url`. The cloud record is public
and can be opened in any browser. The latest report always appears at the top.

## Periodic check-ins (when autoCheckin is enabled)

The plugin can call the model every 30 minutes to ask for a status summary and
report it automatically. When it does, the model receives a short prompt and
must answer with a one-line summary followed by a final line containing ONLY
`finish` or `working`:

```
<one sentence describing current progress>
working
```

- `working` — keep the periodic check-ins running.
- `finish` — the task is complete; check-ins stop until the next real user
  message or a new session.

The same `finish` semantics apply when you call the tool yourself with
`status: done/finish`: periodic check-ins stop until the next user turn.

## Notes

- Reports are stored in memory for this session only; the cloud record keeps
  the last ~40 entries and is updated on every call.
- The record key is configured in the plugin settings and is secret; never
  print it in a response.

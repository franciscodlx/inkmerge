# Agent Toolkit evidence

The `aws-amplify` skill was installed from the AWS Agent Toolkit before the first line of code, then loaded by Claude Code in the session that built the app.

```console
$ aws agent-toolkit add-skill --skill-name aws-amplify --agent claude-code
2026-12-24T06:11:56Z
  Installed aws-amplify (v3) to Claude Code — ~/.claude/skills.
```

What the skill has changed so far:

- We learned that the Basic plan pauses idle backends, which shaped [ADR 4](../adr/0004-amplify-and-homelab.md).
- Security headers are set in `next.config.ts`, because `amplify.jsonc` has no setting for them.
- Next.js is above 16.2, the version its Amplify adapter supports without warnings.
- The skill scaffolded the backend (`local init --type fullstack`) and shaped its migration: policies per team through a `private` helper, explicit grants, and policies tested as real users instead of through SQL.
- It led us to the Managed Sign-in Page, and to keep the browser tests' address out of production's trusted origins.
- It guided the first `preview` deploy (2026-12-29): app, backend and migration in one command.
- Its Bedrock guide shaped the handwriting reader: the app's own role instead of a key, sign-in and a limit on the route, and a model connected by its exact ARN.

- Its command reference shows a backend's monthly compute. Reading it exposed a monitoring schedule that could have used up the free plan ([ADR 8](../adr/0008-watch-with-a-real-query.md)).

From the session's own log, the moment the skill was loaded, two minutes after it was installed:

```json
{
  "timestamp": "2026-12-24T06:14:09.114Z",
  "type": "tool_use",
  "name": "Skill",
  "input": { "skill": "aws-amplify" }
}
```

Still to add: a screenshot of the skill in Claude Code.

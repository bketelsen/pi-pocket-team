# Team

## Try it

1. Review `team.ts` and `team-web/index.js`, then turn on **Team** in **Menu → Extensions**.
2. Create a normal session in your local project folder and choose its model in Pi Pocket.
3. Open **Your team** in the rail or launcher. Choose **Odrade**, then **Use Odrade in this session**. Return to the conversation and chat.
4. For a specialist, use another new session and select that person. The `/team-agent odrade` command also assigns an identity; `/team-agent clear` removes it.
5. Ask Odrade to delegate a self-contained task in an agent's repository, or choose the repository in the Team panel and press **Start linked task**. The child is an ordinary conversation in that repository's folder, even when Odrade's session is elsewhere.

The owner must enable the drop-in: Pi Pocket's extension policy explicitly reserves this action for the owner. Installing the files does not enable it or restart the server.

## Writing an agent profile

Profiles are Markdown files in `~/.config/pi-pocket-team/agents/` (override with `PI_POCKET_TEAM_AGENTS`). The file name is the agent id: lowercase, and it must match `[a-z0-9][a-z0-9_-]*.md`. The body is the identity text; its first `# Heading` is the display name.

Frontmatter fields:

| Field          | Meaning                                                                      |
| -------------- | ---------------------------------------------------------------------------- |
| `model`        | `provider/model`. A list uses only the first model.                          |
| `role`         | `supervisor`, `clerk`, or `agent`. Default: `agent`.                         |
| `repositories` | Map of repository name to an absolute or `~/` folder.                        |
| `workspace`    | One folder, for non-repository work.                                         |
| `home`         | The agent's home folder: absolute or `~/`. See [Agent homes](#agent-homes).  |
| `mcp`          | The MCP servers the agent may use, by name. See [MCP servers](#mcp-servers). |
| `private`      | `true` for a personal agent. See [Private agents](#private-agents).          |

A supervisor, `lead.md`, named "Lead", with no repositories:

```markdown
---
role: supervisor
---

# Lead

Lead keeps the team pointed at the goal.

## Responsibilities

- Break work into self-contained tasks.
- Delegate to one agent at a time.
```

An agent, `alice.md`, named "Alice":

```markdown
---
model: anthropic/claude-sonnet-4-5
role: agent
repositories:
    example/web: ~/projects/web
---

# Alice

Alice makes the web front end small and fast.

## Responsibilities

- Keep the web build green.
- Report back with what changed.
```

## Repository ownership

Odrade owns the team. Her profile names a home, `~/agents/odrade`, and no repository. Her current folder is independent of the specialists' working folders. Repository mappings are read fresh for each delegation, so existing Odrade conversations see edits without reselecting her identity.

An agent's Markdown frontmatter can contain:

```yaml
repositories:
    frostyard/nsl: ~/projects/frostyard/nsl
    frostyard/intuneme: ~/projects/frostyard/intuneme
    frostyard/igloo: ~/projects/frostyard/igloo
```

Odrade calls `team_delegate` with `agent: "duncan"` and `repository: "frostyard/nsl"`. A single owned repository is selected automatically; with multiple repositories the tool requires a name from the map. The Team panel has the same choices and shows the destination folder before starting. The tool's optional `title` names the desk thread and the linked session; without it, the task's first non-empty line is the title, without a leading `Task:`, `Goal:`, or `Title:`. `repository: "home"` starts the task in the agent's own home; see [Agent homes](#agent-homes).
When the folder is the top of a git work tree, each delegation gets its own worktree beside the main checkout, at `<checkout>--<agent>-<slug>` on branch `<agent>/<slug>`, so 2 jobs in 1 repository share no folder and no branch. When the worktree cannot be made, the delegation works in the main checkout, and the tool result and the task say so in 1 sentence.

**Fresh task policy.** The supervisor's identity text requires a fresh `team_delegate` linked session for every new task, even for the same agent and repository. `desk send` and `team_message` are only for a question or continuation of the task already bound to that thread. Do not rotate a task in flight: a fresh task never cancels the old task's work, open ask, lease or restart state. Open asks and leases stay on the original thread; Pocket's durable thread/session and replay state survive restart. An agent keeps normal same-task follow-ups, but must not fold unrelated supervisor work into the old task: its report tells the supervisor that a fresh delegation is needed. A person's direct request remains that person's new request. This is prompt policy, not an automatic task classifier or session reset. It changes no stored kinds or fields and no compaction settings; the extension cannot set per-role compaction through Pocket's public extension API. The [pre-registered experiment](../beacon.md#experiment-fresh-linked-task-sessions-pre-registered-2026-11-18) defines the cost and quality review.

For non-repository work, a `workspace` supplies a working folder: the Clerk's profile has `workspace: ~/agents/odrade`. An agent with neither repositories nor a workspace inherits the source folder. All mapped paths are absolute or begin with `~/` and must exist when a task starts; delegation does not silently clone or create folders. A folder that is not there is refused before anything starts, and before any desk thread opens: `<folder> isn't there: the roster names it for <agent> (<repo>). Nothing started, and no desk thread opened. Clone it first (git clone https://github.com/<repo>.git <folder>), then delegate again.` An agent with no repository gets `<folder> isn't there: the roster names it for <agent>. Nothing started, and no desk thread opened. Brian makes the folder or fixes <agent>.md, then delegate again.` This refusal comes first because a plan task's start would otherwise open its thread, fail, and leave the task `delegated` with no session.

The tool takes an optional `shift` object, `{ objective?, stop_when, start?, until?, for?, max?, worker?, pr_check? }`: the linked session then runs a shift goal in rounds and reports back to Odrade's session when it stops. The model-facing schema offers `shift` only. Before schema validation, a compatibility guard maps the old `night_shift` name, with the same fields, to `shift` when `shift` is absent. A call that gives both is refused with `Give shift or night_shift, not both.`, before any session or desk work starts. A shift from the tool cannot have a free check command. `pr_check` is the only check it takes: a structured PR check, and the module builds the `gh` command. `worker` is the provider/model for subagents, such as `github-copilot/claude-sonnet-5.5`; it must be in the owner's allowed list for subagents. See [Delegated shifts](shift.md#delegated-shifts). With no `worker`, the model router (when it is on, in mode `assign`, on a live band) can assign one: Team asks it with `shift: true`, the repository and the desk thread's id, and puts an `assigned` route's worker in the goal's `worker` and its thinking level in `workerThinking`, after a second check of the allowed list. A named worker always wins, and the linked session's own model, the profile model, never changes (see [Model router](model-router.md#rule-v1-and-assign-mode)).

```json
{
    "agent": "duncan",
    "repository": "frostyard/nsl",
    "task": "Tend the release branch",
    "shift": {
        "objective": "Fix the flaky login tests",
        "stop_when": "the suite passes 3 times in a row",
        "start": "06:00",
        "for": "8h",
        "max": 30,
        "worker": "github-copilot/claude-sonnet-5.5",
        "pr_check": {
            "pr": 128,
            "repo": "frostyard/nsl",
            "checks": "required",
            "label": "ready-for-human"
        }
    }
}
```

## Wait for CI

`team_wait_for_ci` waits for a PR's CI and returns the result in the same tool call. It is in Team's tools list for ordinary sessions, with no named identity required. The `subagents: "always"` marker also supplies it to subagents with a tool list when Team is enabled there. It blocks only that tool call, not the server or other sessions. It is read-only and safe to replay.

The tool runs `gh` without a shell, in the calling session's current folder. It resolves the PR, its repository and its base branch (`baseRefName`) before polling checks.

| Input             | Meaning                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pr`              | Optional PR number (number or string), HTTPS pull request URL, or `owner/name#12` in a repository the tool can read. Default: the current branch's PR. |
| `timeout_minutes` | Optional whole number from 1 to 60. Default: 30. The original deadline covers resolution, polling, rule and workflow reads, and log requests.          |

For example:

```json
{ "pr": "example/repo#12", "timeout_minutes": 20 }
```

**Which checks count.** Each observation starts with `gh pr checks --required`. That command lists only checks that exist: it can omit an aggregator such as `Test` until its dependencies finish. Before `PASS`, the tool reads effective branch rules with `gh api repos/<owner>/<repo>/rules/branches/<base> --paginate --slurp` and takes the union of every `parameters.required_status_checks[].context` in rules with `type: "required_status_checks"`, removing duplicate names across rulesets and pages. Effective rules are paginated so a required check on a later page is not omitted; `--slurp` keeps the pages in one JSON document for validation. The API path excludes the repository's host prefix, and the base branch is URL-encoded. Every required context must be present in the observed checks and terminal `pass` or `skipping`.

The all-checks fallback needs **both** a successful rules read with no required context names and `gh pr checks --required` exiting 1 with a line of **stderr** matching `no required checks reported on the .* branch`, for example `no required checks reported on the 'main' branch`. If the rules name required contexts, that message or an empty check list keeps waiting instead: it never means that no checks are required. A failed or malformed rules read returns `ERROR`, never a safe fallback. A failing check, a pending check or another command error does not enable the fallback.

**Polling and completion.** The waits back off exactly: 30 seconds, 60 seconds, then 90 seconds thereafter, shortened only by the remaining timeout. This protects the shared GitHub budget. Pending checks and unknown buckets keep waiting. After each confirmed empty check observation, the tool reads the head workflows. An active workflow resets the no-checks timer and keeps waiting, even if a required aggregator has not appeared for more than 5 minutes. `NO CHECKS` needs at least 5 minutes of empty observations on the same confirmed head with no active head workflow. Checks appearing also reset that timer. A changed head discards the observation, resets the no-checks timer and starts checking again within the original deadline; it does not reset the polling backoff.

A `fail` or `cancel` bucket returns `FAIL` without waiting for the other checks. The tool confirms the head and base branch after each check observation. A base change also discards the observation and resets the no-checks timer. A candidate `PASS` needs a non-empty set of terminal `pass` or `skipping` checks, a successful checks command and every required context from the rules. In fallback mode, the terminal-check rule applies to all checks.

Before `PASS` or `NO CHECKS`, `gh run list --repo <canonical-repo> --commit <head> --limit 1000 --json status,conclusion` must also show no workflow with status `queued`, `pending`, `waiting`, `requested` or `in_progress` (case-insensitive). This closes the gap before an aggregator check exists. Run conclusions do not decide failure: failed or cancelled checks still produce `FAIL`. The workflow read is capped at 1000 runs. A list that reaches the cap is not trusted and returns `ERROR`, even if every listed run completed, because active runs could be omitted. A failed or malformed run-list read also returns `ERROR`. Finally, the head and base must still match after the rules and workflow reads; otherwise checking starts again within the original deadline.

The result starts with one of:

- `PASS`: every required context passed or skipped on the confirmed head and base, with no active head workflow; in fallback mode all observed checks passed or skipped.
- `FAIL`: at least 1 check failed or was cancelled. The result includes at most 3 such checks and at most 3000 tail characters per job log, with an 8000-character total result limit. Actions run/job ids come only from `/actions/runs/<run>/job/<job>` or `/actions/runs/<run>/jobs/<job>` links in the same repository. Other links, or logs it cannot read, get a log-unavailable note.
- `TIMEOUT`: the original deadline expired without a completed result. This never means pass.
- `NO PR`: no pull request was found for the branch or selector.
- `NO CHECKS`: the same confirmed head still has no checks after at least 5 minutes of empty observations with no active head workflow. An active workflow resets the timer. The next poll detects this threshold; the original timeout still takes precedence if it expires first. This never means pass, and it does not prove that no checks are required.
- `ERROR`: the input, folder, PR resolution, check read, effective rules or workflow read could not be used. This never means pass.
- `INTERRUPTED`: Team module disposal aborted the call. This never means pass.

**Cancellation limit.** The tool API exposes no stop signal. Each call has a module-lifetime abort controller: disposing or reloading Team aborts active calls, ends their polling waits and kills their active `gh` children. A person stopping a session cannot directly cancel an already running tool call. The tool removes its controller when the call ends.

**Not `watch_pr`.** Pocket's `watch_pr` starts an asynchronous event watch. It returns after starting, then sends later messages for failures, conflicts or reviewer activity; it returns no CI success result. `team_wait_for_ci` returns the CI result here and sends no later watch messages.

The [implementation](../../team.ts) and [deterministic tests](../../team.test.ts) define the behavior. See also the [user summary](../../site/content/modules/team.md#wait-for-ci).

## Tools in a subagent

A subagent keeps the tools of the extensions it runs with, Team's too, but Pi Pocket gives it no linked sessions: it is no session in Pocket's list (`pocket.sessions`), and its final answer goes to the session that started it. Pocket refuses its linked-session calls with words that do not say so ("Linked sessions need a session where Pi works for someone.", "No linked session has that address here."). The daily audit (check A4) found subagents that called `team_sessions` again and again after that refusal.

- The descriptions of `team_sessions` and `team_message` say "Not in a subagent", and that the final answer goes to the session that started it.
- When Pocket refuses `team_sessions` or `team_message` and the caller is not in `pocket.sessions`, the error is `<tool> does not work in a subagent: a subagent has no linked sessions. Put your result in your final answer: it goes to the session that started you.` (`subagentText` in `team.ts`). A session, an empty list or a failed read keeps Pocket's own words. Team reads the list only after a refusal.

[`team-subagent.test.ts`](../../team-subagent.test.ts) covers both tools in a subagent and in a session, and the descriptions.

## Agent homes

An agent can have a home: 1 folder of its own, such as `~/agents/duncan`, with an AGENTS.md, `notes/`, `plans/` and `reports/`, apart from every repository. The profile names it with `home:`. A home is a local git repository with no remote, and it never gets a worktree.

**Why a home only plans.** Pi loads AGENTS.md only from Pi's own folder, the session's folder, and the folders above it, never from a folder below. A session in a home never sees a repository's AGENTS.md, skills or project memory. So a change to a repository runs in a session that starts in that repository, which is the only place where its rules load.

**The home section.** For an identity with a home or repositories, the `named_team` section adds `Your home: <folder>` and `Your repositories:`, 1 line for each repository: its name, its folder, and the path of its root `AGENTS.md` when that file exists. Paths only: the section never holds a file's contents, and it runs no git command. When the session's folder is inside the agent's home, 4 rules come with it: read a repository's AGENTS.md before you answer about it; never change a repository from the home; start the work with `team_work`; in a linked session, report the plan to the session that started you. The supervisor's roster shows each member's home.

**Identity by folder.** A session whose folder is an agent's home (the home itself or a folder under it, by real paths) carries that agent's identity with no selection. The order is: the identity stored in the conversation; else an explicit clear; else the folder. The longest home wins, and 2 agents with 1 home give none. The session route says `implicit: true` when the folder gave it, and the status item pins such an identity once with `POST session/:source/pin`, in 1 commit, only when the folder still says so: a selection, a clear, or a folder that moved wins, and the route says why. The commit reads the session's folder again, so a folder that moves while the pin is made changes nothing. **Clear identity** (`POST session/:source/identity` with `agent: null`, or `/team-agent clear`) stores `cleared: true` beside the deleted `persona`: the folder must not bring the agent back. Selecting an agent deletes `cleared`. `x.team.identity` is stored data: the kind and the meaning of `persona` never change; `cleared` is a new field beside it. After each commit that selects, clears or pins an identity, Team calls the listeners in the global set `Symbol.for("pi-pocket-team.identity-changed")` (`identityListeners()` in `team.ts`) with the session's id; a listener that throws stops no other. The [events bridge](events-bridge.md#the-events-session) listens, and asks `persona` again before it delivers to that session ([ADR-0005](../adr/0005-events-bridge-holds-events-until-confirmed.md)).

**The guard.** When a session's folder is inside any agent's home, a `beforeTool` hook blocks an `edit` or `write` whose target is inside a roster repository folder, or a sibling worktree of it (`<folder>--*`). The block names the repository and says to start a repository session with `team_work`. A path inside the home is the agent's own. The guard resolves the target as Pi Durable does (`@` stripped, `~/`, `file://`, a no-break space as a space), against the session's own folder as Pocket stores it, and follows every symbolic link: also a link to a file that is not there yet, or a link to a folder. More than 40 links make the goal unknown, and the call is blocked. A profile folder it cannot read never blocks a session: it keeps the last good roster, and with none, no home is known. `bash` is not parsed: the home's AGENTS.md carries that rule, and a command heuristic would be wrong as often as right.

**`team_work`.** An agent (role `agent`) in a session inside its own home starts a linked session in a fresh worktree of 1 of its own repositories, with the tool `team_work`: `repository` (optional when it owns 1), `task` (1 to 6000 characters), `title` (optional, 120 at most). The child loads the repository's own AGENTS.md, skills and memory, and gets the identity and the profile model when the owner allows that model for subagents. It refuses a session with no identity, another role, a folder outside the agent's home, and an unknown repository, each with its own words. Pi Pocket refuses a start from a linked session, and the tool says so: "team_work works only in a top-level session. Report the plan to the session that started you." The result gives the address, the worktree path and its branch, and says to remove the worktree when its PR merges. It opens no desk thread: the agent keeps its own worktree and PR. A replay (`x.team.work:<task>:<call>`) finds the worktree it made and the session it started. A folder that is not the top of a git work tree gets no worktree, and the tool then refuses and starts nothing: `team_delegate` falls back to the main checkout, `team_work` does not. A start that Pi Pocket refuses takes away the worktree and branch this call made, with nothing forced; a worktree that a replay found, or that a linked session already works in, stays, and the error says where.

**`repository: "home"`.** `team_delegate`, and the Team page's **Start linked task**, take `repository: "home"`: the task starts in the agent's home itself, with no worktree, and its desk thread has no repository and `cwd` = the home. It refuses an agent whose profile has no home. Without a repository, an only repository or a workspace, the home is the default target. With 2 or more repositories and none named, the error lists them and `home`. Code work with a repository still gets its worktree, also when the supervisor's own session is in a home. A Clerk keeps its `workspace`. On the Team page each agent card shows `Home: <folder>` and the hint "Star this folder in New session to get a launcher entry", and the repository picker offers `home`.

## MCP servers

Pi Pocket's `mcp` module (gallery entry `mcp`, source TannerMidd/pocket-mcp) reads 1 file, `~/.pi/agent/mcp.json`, and serves every server that the owner turned on to every session, with 3 tools: `mcp_tools`, `mcp_call` and `mcp_call_read_only`, each with a `server` argument. Team narrows them for named agents. Nothing in the `mcp` module changes: Team adds 1 hook and 1 prompt section.

**The profile field.** `mcp:` is a YAML list of server names from `mcp.json`, for example `mcp: [truenas]`. Names only, never a secret. The roster gives it as `mcp` (`[]` when the field is absent: no MCP server). Any other value (a string, a number, a map, an empty name, or `mcp:` with no value) makes the profile invalid, as a bad `home` does: the roster read fails and names the file.

**Whose list applies.** At each call of a tool whose name starts with `mcp_`, a `beforeTool` hook walks from the session up its chain, at most 20 sessions (`MCP_WALK_STEPS`):

1. The first session on the chain with a named agent gives the agent's id: its Identity doc, else the agent whose home holds its folder (`resolveIdentity`; an explicit clear names no agent).
2. Else the walk goes to the parent. A linked session's parent is its `linkedFrom.id` in Pi Pocket's session list (`pocket.sessions`). A subagent is not in that list: its parent is the session whose subagent records (`pocket.subagents`) hold it. The hook reads the session of the subagent's last run first (from `run.started`, a hint it checks), then the sessions in the subagent's folder, then the rest, at most 5000 records (`MCP_PARENT_READS`). A parent found, or not found, is kept in memory: Pocket writes a subagent's record in the commit that makes it.
3. The hook then reads the agent's `mcp` from the **current** roster by id (`roster`: every profile read again at each call, with no cache), never from the persona copy in the Identity doc: that copy can be old. So a server granted or revoked in a profile reaches a running session at its next call.

| Result of the walk                                                                                          | MCP tools                       |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------- |
| A named agent whose profile is in the current roster                                                        | Only the servers in its `mcp`   |
| A named agent with no profile now, an empty roster, or a roster that cannot be read                         | Blocked                         |
| A session with no `linkedFrom` and no named agent on the way (Brian's own session, its subagents and links) | Every server, every `mcp_` tool |
| A cycle, more than 20 sessions, a missing parent, a bad `linkedFrom`, or a failed read                      | Blocked                         |

The hook keeps no last good roster (the edit guard does): a profile folder that cannot be read must not keep an old grant. A broken profile therefore blocks MCP also in Brian's own session when its folder needs the roster.

**What it blocks.** For a named agent: `mcp_call` and `mcp_call_read_only` with a `server` not in its list; `mcp_tools` with a `server` not in its list, or with no `server` (its full answer would show every server's tools); each of the 3 when the list is empty; and any other tool whose name starts with `mcp_`. Each block names the agent and its servers ("Moneo (moneo) may use only the MCP servers: truenas. Give server: one of truenas."). Calls from a codemode script go through the same hook, and are blocked the same way.

**The prompt section.** The section `team_mcp` says, in a named agent's session and in its subagents and linked sessions: "Of the MCP servers above, you may use only: truenas. Give server in each call of mcp_tools, mcp_call and mcp_call_read_only.", or "No MCP server is given to you: do not call mcp_tools or mcp_call." When the walk blocks, it says why. Brian's own session gets no such section. The `mcp` module's own section still lists every server that is on.

**A scope guard, not a wall.** Every agent's `bash` runs as the same Unix user as Pocket, so it can read the secrets that `mcp.json` reads and the tokens under `~/.pi-pocket/mcp/`. The hook stops wrong or injected MCP tool calls; it does not keep a server's data from another agent.

## Private agents

A personal agent has `private: true` in its profile. It is Brian's own agent: he starts its sessions and talks to it himself. `false`, or no field, leaves an agent with the team behavior, and any other value makes the profile invalid.

- **Its sessions are its own.** In the Team panel, **Open a session in <home>** opens an empty session of Brian's in the agent's home, for the person who clicks it, and no other session is linked to it. The panel sends no message and no key: Brian types the first message in the new session, and the folder gives it the agent's identity. Each click is a new session, as **New session** is. The panel's card hides the task box and the model option, because there is nothing to send. This starting point needs Pi Pocket 0.28.0 or later (the route request's `createSession`). An older release says to use **New session** in the agent's home. A private agent needs a `home` in its profile.
- **Nobody delegates to it.** `team_delegate`, a shift, a plan start (from the tool and from the Desk page's New plan), a plan task, a board row, and a plan consult refuse it, each with the same words: `<Name> is a private agent: Brian talks to <Name> directly, in a session in <home>. Nobody delegates to <Name>.` The roster lines of `plan read` leave it out, so a planner does not pick it.
- **The desk leaves its work alone.** A linked session in the agent's home never becomes a found thread.
- **It sends nothing out.** In its session, a `beforeTool` hook blocks `team_message`, `team_delegate`, `team_work`, Pi Pocket's own `team` tool and `desk`, with `<Name> is a private agent: it sends nothing to other sessions or the desk.` The hook walks the session, its subagents and the session that started it, as the MCP guard does. A failed read, or a session with no named agent, blocks nothing: only a private agent that the walk finds blocks. Its prompt says: you work for Brian directly, in sessions he starts; you have no supervisor and no desk; never send `team_message`, never start or message another session, and never report your work to another agent. Its home rules leave out `team_work`.

The roster is read at each call, so a profile that gains or loses `private` takes effect at once, also in a session whose stored identity is older.

## Brian's team (an example)

Brian's own team has Dune names. It is only an example; write your own profiles as above.

The profiles in `~/.config/pi-pocket-team/agents/` are the only list of the team. This page does not copy them: a copied list drifts as agents and repositories come and go. The team has 3 roles:

- **Supervisor** (`role: supervisor`): Odrade. She plans, delegates with `team_delegate`, and works the Desk. Her profile has a home and no repository.
- **Clerk** (`role: clerk`): takes the routine desk news off the supervisor (see [Desk](desk.md#desk)). Its profile has its own `model` and a `workspace`, and no repository.
- **Specialists** (`role: agent`): each owns 1 or more repositories and has a home under `~/agents/`.

To see who owns what now, read the profiles' frontmatter, open **Your team** (each agent shows its home, its preferred model and its repositories), or read the roster in the supervisor's prompt.

Selecting a person stores their identity in that conversation. It persists across restart and follows a native conversation fork. Other sessions keep their own identities. Editing a profile affects subsequent selections; reselect it to update an existing session.

Pi Pocket sets the child's actual working directory before the first request: project instructions, relative file tools, shell commands, and folder navigation use the destination. Odrade's session is unchanged. The normal linked-session return address carries reports back across folders.

**Structured review evidence.** `team_message` also takes optional `review: { kind, outcome, reviewer, ref?, head? }`.
Kinds are `cross-review`, `owner-review` and `plan-review`; outcomes are `ready`, `not-ready` and `unclear`.
PR reviews give both the `owner/name#N` ref and its reviewed 40-character lowercase head SHA; no-PR reviews omit both.
The Desk supplies the time and replay key, and records the verdict on the thread and report in 1 commit.
It shows current/superseded/stale status on read, list, the page and digests. A Ready-only report needs no prose
escalation; Not-ready and unclear go urgently by default. Explicit status and asks still count. Whole-plan
verification records the verdict with `plan verify` instead. An older Desk, or a message that is not a report on a
Desk-tracked task, refuses structured review submission rather than silently losing it. For GitHub owner reviews,
the reviewer task explicitly submits `kind: "owner-review"` after the review; no arbitrary GitHub prose implies Ready.
See [Desk's schema and required call path](desk.md#structured-review-verdicts). Old reports remain valid.

**What a report carries.** A linked session reports with `team_message`: `message`, `status` (`done`, `working`, or `blocked`), `asks` (at most 4 decisions for Brian, each a `question` with optional 2 to 6 `options`), and `prs` (at most 100, each `{ repo, number }` with `repo` as `owner/name`): the PRs the task created, changed, reviewed, or labelled. The desk checks each PR and puts it on the thread, so Brian finds it in Ready to merge, and the tool result names each one it attached or refused. The identity text asks each agent to list them, or to send `prs: []` when there is none. A message that is no report on a thread attaches none. See [Desk](desk.md#what-these-parts-do).

**The built-in `ask` tool and the `ui` tool in a linked task.** An agent's identity text tells it never to call the built-in `ask` tool or the `ui` tool (Pi Pocket 0.31 Surfaces, which parks a call up to 7 days) in a linked task: their cards wait only in that session, and the desk does not see them, so each decision goes in the asks of `team_message`. For `ui`, a hook also blocks the call (`linkedUiBlock`), also from a codemode script: only in a linked session (`linkedFrom` in Pocket's session list) whose identity, as the section reads it, is a team agent, not the supervisor, the Clerk or a private agent. A session that Brian opens himself, and a linked session with no identity, are not held. Known gap: Team's starts admit the first message before they write the Identity document, and Pocket gives a start no trusted place for the identity before that, so a `ui` call in the first turn of a linked task is not blocked when the hook cannot yet resolve the session's identity (the Identity document, or an agent whose home holds the folder); there, the rule in the first message is the only guard. The starter's identity is no proof of the session's own (a Pocket helper of the supervisor gets no rule), so the hook does not infer it. [#298](https://github.com/bketelsen/pi-pocket-team/issues/298) tracks a trusted identity at start (a Pocket change). A document read that fails blocks nothing (the text still carries the rule); a profile that cannot be read counts as not private, as in the identity text. On a Pocket with no `ui` tool, the hook never blocks. A planning session (the session of a desk thread with `origin: "plan"`) gets 1 exception after that rule: in its own chat, it uses the built-in `ask` tool for a pick-one question to Brian, with the recommended option first, because Brian talks with it there before the plan is written. The exception names `ask` only: `ask` already does that job, so the `ui` tool stays under the rule and the hook there too. Team asks the desk's optional `planning` (no write) for each request's identity section, and the plan start's first message carries the exception too. A task session, a consult and every other linked task keep the rule with no exception; with no desk, an older desk, or a read that fails, no session gets it. See [plan threads, section 7.4](../plans/plan-threads.md#74-the-wake-ups).

**Run-end answers before a desk-tracked start.** Since Pi Pocket 0.28.0, a linked session's run end goes to the session that started it, and starts a run there. Reports come by `team_message` to the desk, so before each desk-tracked start Team calls the desk's optional `reportsOff` for the supervisor, outside any commit: a delegated task, a shift, the Clerk, a plan start (from `team_delegate` and from the Desk page's New plan), and a plan consult. The desk turns the supervisor's run-end answers off once (Pocket's `linkedSessions.reports`, Pi Pocket 0.29.0 and later, and the fork's tags from 0.28.0-bk.1), and records it; see [Desk](desk.md#what-these-parts-do). A failure is 1 warning notice in the supervisor's session, and the start goes on. An older desk has no `reportsOff`: Team skips the call. `team_work` and the Team panel's **Start linked task** do not call it, so their lead keeps its answers, unless that lead is a desk supervisor: the switch is on the lead, so it holds for every session the lead started.

## Message clock

Every Team-created first linked-session message carries 1 clock line before its brief: delegated tasks, shifts, the Clerk, plans, consults, `team_work` and Team panel starts. Ordinary `linkedSend` deliveries in Team, [Desk](desk.md#the-module-complete) and [Shift](shift.md#delegated-shifts) carry the same line. Tool results get no clock stamp.

The line gives the server's current local date, 24-hour time and zone, such as `Current time: 2026-11-16 12:34 EST (America/New_York).` Each new message reads a fresh `Date.now()` and default zone, not the journal's zone or a cached formatter. The line says that the current time is unavailable if the clock or zone cannot be read. The original message stays intact after it.

A duplicate guard keeps an existing clock line, even inside a forwarded brief, so repeated wrapping adds no second line. It also keeps a digest's existing `Now …` header. Desk digest deliveries remain unchanged. Pocket's stable start and send keys still prevent duplicate deliveries on replay. No date is added to the cached system prompt. The measurement hypothesis and audit source are in [Beacon](../beacon.md#message-clock-trial).

## Prototype boundaries

- Direct identity selection keeps the existing model, folder, and history. Use a fresh session for a fresh task; select the model in Pi Pocket's native picker.
- Automatic delegation (`team_delegate`) runs the specialist on the model in its profile when Pi Pocket allows that model under **Providers → Models for subagents**; otherwise it runs on the supervisor's model, and the tool result says so. A worker-only model (MAI-Code: `github-copilot/mai-code-2`, `github-copilot/mai-code-2-flash`, any provider; `WORKER_ONLY_MODEL` in `team.ts`) runs only worker subagents for code, never a session: a profile that names one runs on the supervisor's model with the words `<model> runs only worker subagents for code, never a session`, the Team panel's start with the preferred model is refused (400), a plan start that names one is refused, and the Clerk's start is refused. A shift's or a board row's `worker` runs only subagents, so it may name one. Odrade's roster shows each agent's model. Thinking stays at the supervisor's level or lower. If core refuses the start (the model can't be used now), the tool fails and tells Pi to stop and tell the user, not to try another model. Delegation selects the specialist's repository folder. The Team panel's start can also opt into a person's preferred model. Only the first model in an old fallback list is imported; there is no automatic fallback.
- This uses Pi Pocket's linked-session rules, including its limits. A specialist reports back through `team_message`; that report is model-driven, not an automatic completion hook. The supervisor can do work directly or delegate one level.
- There is no automatic review workflow, scheduled duties, imported MCP setup, or shared notebook. Team only narrows the MCP servers of Pi Pocket's `mcp` module for each agent ([MCP servers](#mcp-servers)). This is a test of whether named people and task delegation are enough, before deciding what else is worth carrying over.
- Moving the app locally does not change a provider's content policies.

## Shifts from the Desk's goal board

The Desk's goal board starts its rows through Team, never through a model: `startShift` on Team's global API (`Symbol.for("pi-pocket-team.team")`). The same API's `roster()` gives each agent's `id`, `name`, `role`, `repositories`, `home` when it has one, and `model` only when its profile names one that may run a session (never a worker-only model, so the events bridge never starts a session on it): the board's meter hold reads that model's provider ([desk.md](desk.md)). It also gives `mcp`, the profile's `mcp:` list, and the API's `mcpScope(read, conversationId, context)` gives a conversation's agent by the MCP guard's walk: the [events bridge](events-bridge.md) gates its tools by both. It is the same start as `team_delegate` with `shift`, from the supervisor's session: the persona, the worktree, the desk thread, the identity, the allowed model (the agent's profile model when the owner allows it for subagents and it is not worker-only, else the supervisor's), and the goal. `team_delegate` and `startShift` share 1 function, `delegate(deps, args)` in `team.ts`; `deps` holds the source session, the key, the commit, the context, the reader, the router's memo, the optional `limit`, `admitted` (called once Pocket's start gave a session) and `needsDesk` (the start needs the desk: with no desk API, it is refused before any setup).

- **The request:** `{ supervisor, read, commit, context, key, agent, repository?, title, task, shift: { objective?, stop_when, max, until_at, worker?, pr_check? }, limit: { reserve } }`. The board gives `until_at` (the row's `untilAt`, epoch ms), never `for`, `until` or `start`: the shift's deadline is that instant, whenever the start comes. For 1 install window, Team also takes the old `for` (a length of time) from an older desk when `until_at` is absent. A shift module older than version 3 refuses `until_at` (`The shift module (night-shift.ts) is too old for a board row's end: Brian must install the new version.`, `unknown: false`). `team_delegate` refuses a `shift` (or `night_shift`) that holds `until_at` (`shift.until_at is not a team_delegate field.`), before any setup: only the board sets it. With `limit`, the desk's open refuses at the cap minus `reserve` and never uses an OK, and a refusal is not recorded for the page's **Allow 1**.
- **The result:** `{ thread, session, address, replay }`, or `{ error, unknown }` (with `deskFull: true` when the desk's open refused at the limit). `unknown` is true when Pocket may have admitted the session: its `linkedSessions.start` threw (any thrown value, `null` and `undefined` too), the thread of the key closed before its session was bound (a thrown start of an earlier try), an error came after Pocket's start gave a session (the bind commit, the goal, a notify), or a refusal of the shift's fields came after an earlier try opened the key's thread (a recovery after a restart, for example past `until_at`: that try may have a session). Team's own refusals (a model not on the allowed list, a bad `pr_check`, no such repository, a folder that is not there, a source that is not a supervisor's) give `unknown: false`, in `team_delegate`'s words. It never throws.
- **A replay** with the same key returns the first result with `replay: true`, and starts nothing again, only when that key's thread bound a session. A later call with the same key runs the start again only after a refusal before Pocket admitted a session, or after `deskFull` (the board reuses a key after `deskFull`, so its next try opens the thread then). An `unknown: true` result is never retried by itself: the board's row waits for a person's `board_resolve`. With no desk API (checked at the call, and again where `delegate` reads the API, with `needsDesk`), `startShift` refuses before any setup or start. `team_delegate`'s results, errors, replay and key (`x.team.delegate:<task>:<call>`) do not change. A board start's router record is kept in memory for the call only (a tool call keeps it in its memo).

## Agent memory

Pi Pocket's memory has two scopes: a project (one repository or folder) and everywhere. An agent that owns several repositories gets its lessons split between them, and everywhere reaches every session. Team adds a third layer: lessons for one named agent. They apply in every session that carries that identity, linked tasks included, in whatever folder.

- **Pi proposes, Brian approves.** The `team_memory` tool (add, update, remove, list) acts on the session's identity. Everything Pi writes waits for the owner. A proposed change or forget leaves the lesson in force until it's approved, and an approval holds only if the text is still what the owner saw. Odrade, the supervisor, can also give `agent: <id>` to add or list lessons for a named agent.
- **The identity gate.** A drop-in's tool list is the same in every session, so `team_memory` is listed everywhere, but it refuses to work without a named identity. The guide for using it appears only in the `named_team` prompt section, and that section appears only with an identity.
- **The prompt.** The `named_team` section lists the approved lessons as "Lessons for <Name>, across all <Name>'s repositories", with a short guide. A lesson about one repository goes in that repository by a PR (a test, an `AGENTS.md` rule, or a record file in `.memory/corrections/`, named `<date>-pr-<N>-<words>.json`, core ADR-0081); the built-in `memory` tool with scope project keeps only facts of this machine. The agent's role, the owner's preferences for its work, and anything spanning its repositories go to `team_memory`. The section's text stays the same while the lessons do.
- **Review.** In the Team panel, each agent lists its lessons, waiting ones first, with Approve/Discard, Edit, and Forget. A lesson the owner adds there counts at once. The rail button's badge counts what waits, across all agents. All memory routes (`/api/x/team/memory…`) are owner-only.
- **Rules, as Pi Pocket's own memory:** a lesson is one line with invisible characters stripped, at most 300 characters. An agent keeps at most 40 approved lessons, and one writer may have at most 20 waiting for each agent. The pending cap is per agent: Brian is the one requester, so a single global cap would let one busy agent block the rest. A tool call that runs again after a restart finds the lesson it saved (keyed by task and call), so it never adds one twice.
- **Storage:** one app-wide document, `x.team.memory`: `{ agents: { <agentId>: { <lessonId>: lesson } } }`. Each lesson has its id, agent, text, who wrote it and whether Pi did, the source session, created and updated times, `pending`, and any `proposal`. It is stored data: never rename the kind or change what a field means.

## The supervisor button

The rail has a second Team button, with the supervisor's name ("Odrade") and a chess-queen icon: the piece that moves the whole board, with 3 rays above her crown. It shows on the phone's home screen too, and the launcher has "Open Odrade's session". One tap opens the supervisor session that the Desk binds threads to: when there are more, the one with the newest desk event. PiP stays the front door for spoken requests (it messages Odrade with `[via PiP]`); this button is the 1-tap way to her session.

- **What it opens.** `GET /api/x/team/supervisor` (owner-only, read only) asks the Desk (`supervisors` on its global API) for every supervisor conversation that has a thread, newest `lastEventAt` first. It keeps those the owner can see, and prefers one that is not archived; an archived one still opens, with a warning.
- **No bound session.** With the Desk off, or no thread bound to a supervisor yet, a tap only shows a notice. It opens, starts, and changes nothing.
- **The badge** counts the open asks for Brian on that supervisor's threads that are not parked or closed. The button asks again once a minute while the tab shows, when the tab shows again, and at each tap.

## Team files

Runtime copies: `~/.pi-pocket/extensions/team.ts`, `_tool-time.ts` and `team-web/`. The extension reads only its independent profile directory (override with `PI_POCKET_TEAM_AGENTS`). Its durable document is `x.team.identity` (`persona`, and `cleared` for an explicit none); UI routes are in the owner-only `/api/x/team/` namespace. The MCP guard also reads 2 of Pi Pocket's own documents, never writing them: `pocket.sessions` (each session's `linkedFrom` and folder) and `pocket.subagents` (each subagent's conversation).

Runtime imports use Pi Pocket's public extension API and installed Pi packages. Test and preview scripts (`team.test.ts`, `team-memory.test.ts`, `preview.ts`) use the checkout's internal test harness, isolated temporary data, and a fake model. They are not installed.

Pi Pocket v0.21.0 or later (Pi Durable 1.4) has the working-directory support (PR #112) that repository delegation needs. The links to the checkout come from `npm run link`. `PI_POCKET_DIR` selects another installation destination.

Disable **Team** in Extensions to remove the UI, tools, and prompt section. Stored identities remain available if it is re-enabled; ordinary conversations remain Pi Pocket conversations.

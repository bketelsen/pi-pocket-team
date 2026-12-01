# Team

Team gives Pi Pocket named people. An identity is a Markdown profile: a name, a model, the repositories that person owns, and a home folder. In a session that carries the identity, Pi becomes that person. A supervisor delegates self-contained tasks into the agents' repositories, and each agent keeps its own lessons across every repository it tends.

Files: `team.ts`, `_tool-time.ts` and `team-web/`. The module also adds 2 prompt sections, the `team_delegate`, `team_work`, `team_message`, `team_wait_for_ci`, `team_memory` and `team_sessions` tools, and the "Your team" rail page.

## Turn it on, and use it

1. Review `team.ts` and `team-web/index.js`, then turn on **Team** in **Menu → Extensions**.
2. Create a normal session in your local project folder and choose its model in Pi Pocket.
3. Open **Your team** in the rail or launcher. Choose **Odrade**, then **Use Odrade in this session**. Return to the conversation and chat.
4. For a specialist, use another new session and select that person. The `/team-agent odrade` command also assigns an identity; `/team-agent clear` removes it.
5. Ask Odrade to delegate a self-contained task in an agent's repository, or choose the repository in the Team panel and press **Start linked task**. The child is an ordinary conversation in that repository's folder, even when Odrade's session is elsewhere.

Selecting a person stores their identity in that conversation. It persists across a restart and follows a native conversation fork. Other sessions keep their own identities.

## Write an agent profile

Profiles are Markdown files in `~/.config/pi-pocket-team/agents/`; `PI_POCKET_TEAM_AGENTS` selects another folder. The file name is the agent id: lowercase, and it must match `[a-z0-9][a-z0-9_-]*.md`. The body is the identity text, and its first `#` heading is the display name.

| Field          | Meaning                                                 |
| -------------- | ------------------------------------------------------- |
| `model`        | `provider/model`. A list uses only the first model.     |
| `role`         | `supervisor`, `clerk`, or `agent`. Default: `agent`.    |
| `repositories` | Map of repository name to an absolute or `~/` folder.   |
| `workspace`    | One folder, for non-repository work.                    |
| `home`         | The agent's home folder: absolute or `~/`.              |
| `mcp`          | The MCP servers the agent may use, such as `[truenas]`. |
| `private`      | `true` for a personal agent: nobody delegates to it.    |

A private agent (`private: true`) is your own person. In the panel, **Open a session in <home>** opens an empty session of yours in its home, linked to no other session; you type the first message there. Nobody delegates to it, the desk makes no found thread of its work, and its session sends nothing to another session or the desk. The panel needs Pi Pocket 0.28.0 or later.

An agent with several repositories gets its lessons split between them. Repository mappings are read fresh for each delegation, so an existing conversation sees an edit without reselecting the identity.

## Delegate

`team_delegate` takes an `agent`, a `task`, an optional `title`, and a `repository` when the agent owns more than one. A single owned repository is selected automatically. The tool's optional `title` names the desk thread and the linked session; without it, the task's first non-empty line is the title.

**Fresh task policy.** The supervisor's identity text requires a fresh `team_delegate` linked session for every new task, even for the same agent and repository. `desk send` and `team_message` are only for a question or continuation of the task already bound to that thread. Do not rotate a task in flight: a fresh task never cancels the old task's work, open ask, lease or restart state. Open asks and leases stay on the original thread; Pocket's durable thread/session and replay state survive restart. An agent keeps normal same-task follow-ups, but must not fold unrelated supervisor work into the old task: its report tells the supervisor that a fresh delegation is needed. A person's direct request remains that person's new request. This is prompt policy, not an automatic task classifier or session reset. It changes no stored kinds or fields and no compaction settings; the extension cannot set per-role compaction through Pocket's public extension API. The [pre-registered experiment](https://github.com/bketelsen/pi-pocket-team/blob/main/docs/beacon.md#experiment-fresh-linked-task-sessions-pre-registered-2026-11-18) defines the cost and quality review.

For a delegated shift, the model-facing schema offers `shift` only. Before schema validation, a compatibility guard accepts the old `night_shift` name, with the same fields, when `shift` is absent. A call that gives both is refused before any session or desk work starts. See [Shift](shift.md#delegated-shifts).

When the folder is the top of a git work tree, each delegation gets its own worktree beside the main checkout, at `<checkout>--<agent>-<slug>` on branch `<agent>/<slug>`, so 2 jobs in 1 repository share no folder and no branch. Remove the worktree when its pull request merges.

A folder that is not there is refused before the session starts, and before any desk thread opens: nothing is cloned and no folder is made. The refusal names the folder and the repository, and gives the `git clone` command, or says that Brian makes the folder or fixes the profile of an agent with no repository.

`repository: "home"` starts the task in the agent's own home instead, with no worktree. `team_work` does the same from inside an agent's home: it starts a linked session in a fresh worktree of 1 of its own repositories.

Before each desk-tracked start (a task, a shift, the Clerk, a plan, a plan consult), Team asks the desk to turn off the supervisor's run-end answers (Pi Pocket 0.29.0 and later, and the fork's tags from 0.28.0-bk.1): the reports come by `team_message`, so a linked session's run end does not wake the supervisor. `team_work` and the Team panel's start do not ask, so their lead keeps its answers, unless that lead is a desk supervisor.

The Desk's goal board starts its shift rows through Team too, with `startShift`: the same start as `team_delegate` with `shift`, from the supervisor's session, under the board's key, with the row's end as the shift's absolute stop (`until_at`): a wait before round 1 never moves it. A model's `team_delegate` cannot set `until_at`. A replay of the key starts nothing again. The board's start never takes the desk's last free slots or Brian's OKs, and a start whose result is unknown (Pocket's start threw) is never tried again by itself.

## Explicit review reports

A Desk-tracked reviewer task submits `team_message.review` with `kind` (`cross-review`, `owner-review` or
`plan-review`), `outcome` (`ready`, `not-ready` or `unclear`), and `reviewer`. PR reviews give both `ref`
(`owner/name#N`) and the reviewed `head` SHA; no-PR work omits both. The Desk adds the time and replay key.
Ready alone needs no prose escalation; Not-ready and unclear go urgently by default. Old reports remain valid.
An older Desk, or a message that is not a tracked report, refuses explicit verdicts instead of losing them.

Whole-plan verification uses `plan verify`, not a duplicate report. GitHub owner reviews need an explicit
`owner-review` submission from the reviewer task; arbitrary GitHub prose never implies Ready.
See [Desk review verdicts](desk.md#review-verdicts) for stale-head and display rules.

## Wait for CI

`team_wait_for_ci` returns a PR's CI result in the same call, without later watch messages. It is available in ordinary sessions and always supplied to subagents with a tool list when Team is enabled there. Only that tool call waits; other sessions keep running.

It runs in the current session folder. Optional inputs are `pr` (a number, `github.com` HTTPS PR URL or `owner/name#12`; default: the current branch's PR) and `timeout_minutes` (1–60 whole minutes, default 30). All team repositories are on `github.com`. An otherwise valid HTTPS PR URL on another host, including `www.github.com`, returns `ERROR` before `gh` runs: `Only github.com pull request URLs are supported; <host> is not.` The same error applies if `gh` resolves a number, reference or current branch's PR on another host, for example through `GH_HOST`.

The all-checks fallback needs both `gh pr checks --required` reporting no required checks on stderr and a successful effective branch-rules read with no required context names. The tool reads rulesets, which team repositories use, not classic branch protection; until a classic-only Actions check appears in `gh pr checks --required`, only the head-workflow gate guards against an early fallback `PASS`.

Before `PASS`, every required context from the base branch's effective rules must exist and have passed or skipped. Effective rules are paginated so a required check on a later page is not omitted. No workflow for the head may be queued, pending, waiting, requested or in progress (case-insensitive). The workflow read is capped at 1000 runs; a full cap is not trusted and returns `ERROR`, even if every listed run completed. Failed or malformed rules or workflow reads also return `ERROR`. A final head/base confirmation prevents a stale pass; workflow conclusions leave failure decisions to the checks.

Regular polling waits back off to 30, 60, then 90 seconds, shortened by the remaining timeout. A head or base change discards the observation. The first change starts another read at once. Further changes without a regular poll wait pause for 30 seconds, or less if the timeout is near. This limits reads in a push loop. A regular poll wait resets the change count. Change pauses do not change the backoff or the deadline.

Empty or pending checks never pass. Failed or cancelled checks return `FAIL`. `NO CHECKS` needs 5 minutes of empty observations on the same confirmed head with no active head workflow. The original timeout can expire first. An active head workflow, checks appearing, or a head or base change resets the no-checks timer. `NO CHECKS` does not prove that no checks are required.

Results start with `PASS`, `FAIL`, `TIMEOUT`, `NO PR`, `NO CHECKS`, `ERROR` or `INTERRUPTED`. Failure details include at most 3 checks, 3000 tail characters per job log and 8000 characters total. If Pocket aborts the tool call's signal (`context.abortSignal`) on session stop, the call's controller aborts. Team disposal or reload also aborts it. Polling waits end and active `gh` children receive `SIGKILL`; finished children are unaffected. The wait stops at its cancellation points and returns `INTERRUPTED`, never `PASS`. Team removes the listener when the call ends.

Unlike this blocking, read-only tool, Pocket's `watch_pr` starts an asynchronous event watch and gives no CI success result. See the [full CI wait reference](https://github.com/bketelsen/pi-pocket-team/blob/main/docs/modules/team.md#wait-for-ci).

## MCP servers

Pi Pocket's `mcp` module gives every session every MCP server that the owner turned on. Team narrows that for named agents: a profile's `mcp:` list names the servers the agent may use, and no field means none (`mcp: []` too). Any other value, `mcp:` with no value too, makes the profile invalid.

At each call of `mcp_tools`, `mcp_call` or `mcp_call_read_only`, a hook finds the session's agent: its own identity, else the agent of its folder, else the session that started it (a linked session's source, a subagent's parent), at most 20 sessions up. It reads that agent's list from the current profile, so a change reaches a running session at its next call. The hook blocks a server not on the list, `mcp_tools` with no `server`, and any other `mcp_` tool; calls from a codemode script too. A session with no named agent on its chain is the owner's own and gets every server. A chain it cannot follow, or an agent with no profile now, gets none.

A prompt section tells the agent its servers, or that it has none. The hook is a scope guard against wrong calls, not a wall: every agent runs as the same Unix user, and can read the server's secrets.

## Agent memory

Pi Pocket's memory has 2 scopes: a project, and everywhere. Team adds a third layer: lessons for 1 named agent, which apply in every session that carries that identity, linked tasks included.

- **Pi proposes, the owner approves.** The `team_memory` tool acts on the session's identity. A proposed change leaves the lesson in force until it is approved, and an approval holds only if the text is still what the owner saw.
- **Review on the page.** In the Team panel each agent lists its lessons, waiting ones first, with Approve, Discard, Edit and Forget. A lesson the owner adds there counts at once.
- **Rules.** A lesson is one line, at most 300 characters. An agent keeps at most 40 approved lessons, and one writer may have at most 20 waiting for each agent. A tool call that runs again after a restart finds the lesson it saved, so it never adds one twice.

## Message clock

Team-created first linked-session messages and ordinary messages sent by Team, Desk and Shift carry 1 clock line before their text. It gives the server's current local date, 24-hour time and zone, read fresh for each new message. If the clock or zone is unavailable, the line says so. A message with an existing clock line keeps it, even when forwarded, so wrapping it again adds no second line. Tool results get no stamp. Desk digests keep their existing `Now …` header and no second clock line. The cached system prompt gets no date.

## Limits and rules

- The owner must enable the drop-in: Pi Pocket's extension policy reserves that action for the owner. Installing the files does not enable it or restart the server.
- Automatic delegation runs the specialist on the model in its profile when Pi Pocket allows that model under **Providers → Models for subagents**; otherwise it runs on the supervisor's model, and the tool result says so. MAI-Code models (`github-copilot/mai-code-2`, `github-copilot/mai-code-2-flash`) run only worker subagents for code: Team never starts a session on one (a delegation, a plan, a consult, the Clerk, the panel's start), but a shift's `worker` may name one. There is no automatic fallback: if the model cannot be used now, the tool fails and tells Pi to stop.
- A specialist reports back through `team_message`. That report is model-driven, not an automatic completion hook. A report also lists its PRs in `prs`, as `{ repo, number }`: the desk puts each one on the thread.
- A subagent has no linked sessions: its final answer goes to the session that started it. In a subagent, `team_sessions` and `team_message` say so in their error.
- There is no automatic review workflow, no scheduled duties, no imported MCP setup, and no shared notebook. This is a test of whether named people and task delegation are enough. Team only narrows the MCP servers of Pi Pocket's `mcp` module for each agent.
- All memory routes (`/api/x/team/memory…`) are owner-only. The durable documents `x.team.identity` and `x.team.memory` hold stored data: never rename a kind or change what a field means.
- Disable **Team** in Extensions to remove the UI, tools and prompt section. Stored identities remain available if it is re-enabled.

## Read more

The full detail is in the reference page: [Team](https://github.com/bketelsen/pi-pocket-team/blob/main/docs/modules/team.md), [writing an agent profile](https://github.com/bketelsen/pi-pocket-team/blob/main/docs/modules/team.md#writing-an-agent-profile), [repository ownership](https://github.com/bketelsen/pi-pocket-team/blob/main/docs/modules/team.md#repository-ownership), [agent homes](https://github.com/bketelsen/pi-pocket-team/blob/main/docs/modules/team.md#agent-homes), [MCP servers](https://github.com/bketelsen/pi-pocket-team/blob/main/docs/modules/team.md#mcp-servers), [private agents](https://github.com/bketelsen/pi-pocket-team/blob/main/docs/modules/team.md#private-agents), [agent memory](https://github.com/bketelsen/pi-pocket-team/blob/main/docs/modules/team.md#agent-memory) and [prototype boundaries](https://github.com/bketelsen/pi-pocket-team/blob/main/docs/modules/team.md#prototype-boundaries).

The Desk is where a delegation's thread lives: see [Desk](desk.md).

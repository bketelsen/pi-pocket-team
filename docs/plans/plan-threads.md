# Plan threads: an idea becomes a settled plan before work starts

Status: done (checked 2026-11-13 at `d05d04e`). PR 1, the plan and the gate (#87), PR 2, decisions and delivery
(#89), and PR 3, consults (#90), all merged on 2026-10-30, are built in this repository (sections 4 to 10, less the
parts sections 15, 16 and 17 name). Only the "Later, by need" items of section 13 are not built.
Brian asked for it on 2026-10-30 (T547a), after Odrade's report on
githubnext/chopin (`~/agents/odrade/reports/2026-10-30-chopin/README.md`, Chopin commit `3548849`). Chopin is
MIT; this design borrows its ideas (decision records, findings, a build gate, an approved revision, a task graph,
a whole-graph check). It copies no code. Brian decided all 8 questions in section 12 on 2026-10-30 (T548a to
T548e, T549d to T549f).

## 1. The gap

Today an idea of Brian's reaches work in 2 ways: a chat with Odrade, or an `agent-queue` issue that goes straight to a
shift. No step turns the idea into a settled plan first.

- Desk asks are not tied to a plan. An answer does not change the plan text; `decided.md` is written by hand.
- Nothing stops a delegation while a decision is still open.
- Nothing checks the finished work against the whole plan. Each PR gets its own cross-review, and nobody asks
  "did the set of PRs do what we decided?".
- Brian plans in Odrade's long, expensive session, which carries every other thread.

## 2. The shape, in 1 paragraph

A **plan thread** is a desk thread with `origin: "plan"`. It owns 1 Markdown **plan file** that only the desk writes,
and 1 **planning session**: a fresh linked session in the **lead agent's home**, where Brian chats about the plan.
Questions become desk asks **anchored to a section**. An answer wakes the planning session, which writes the section
back; the desk checks that it did. A **gate** refuses the plan's delegations while anything is open. Brian
**approves 1 exact revision** of the file and its **task graph** on the Desk page. Odrade then delegates the tasks as
ordinary task threads, 1 PR each (or "no change" with evidence). When every task is done, a **whole-plan
verification** (a cross-review of the full set against the acceptance criteria) must pass before the plan thread
closes. A scope change stops the affected tasks and returns the plan to drafting. Experts join as **consults**:
short, read-only sessions whose answers attach to a decision as findings.

## 3. Where this design differs from the proposed shape

Odrade proposed 7 points to Brian. This design keeps their aim, and changes these parts:

1. **No planner in Odrade's folder.** A session whose folder is in Odrade's home gets Odrade's identity (`team.ts`
   picks the agent whose home holds the folder), which is the supervisor: it could call `team_delegate`. It would also
   share her git working tree, and the rule is that Odrade commits only her own files. So every planning session runs
   in a **lead agent's home** (a roster agent with `role: agent`). A cross-owner plan picks 1 lead (the owner of most
   of the work, or Sheeana for team-process plans) and brings the other owners in as consults. A "strong model" is
   the lead's profile model (Opus for 9 of 11 profiles), or one that the start names from the allowed list.
2. **The desk is the only writer of the plan file.** The planning session writes through the `plan` tool, with the
   revision it read. A stale write is refused, so a later rewrite cannot silently lose a decision (Chopin's
   revision-guarded edits). Writes go one at a time, through a commit first (section 4.4). The file lives in the
   desk's export folder.
3. **The revision is the file's git blob sha**, not a commit sha. It is exact for the bytes and needs no commit. The
   export commit runs at most every 10 minutes and can fail, so it is not the store: the desk keeps each revision's
   bytes in an immutable revision store before it acknowledges the write (section 4.4).
4. **The write-back is checked, not trusted.** An answered ask stays "not written" until a `plan write` names it. The
   gate counts it.
5. **The gate is mechanical only where the plan is named.** `team_delegate` with `plan` is checked in the commit that
   opens the thread. A delegation that does not name the plan cannot be told apart from other work: the desk warns when
   its text names a plan thread, and Odrade's runbook says plan work always names it.
6. **Consults cross a Pocket bound, on purpose.** Pi Pocket refuses a start from a linked session ("a linked session
   starts none"), and the planning session is linked. So the Team drop-in starts each consult **with the supervisor's
   session as its source**, and a hook makes the consult read-only. That is a deliberate exception, with its own bounds
   (section 8). Brian chose this over a subagent (decision 2, T548b).
7. **Design canvas comments cannot gate.** Pocket's artifact comments are stored by the Design module, and no extension
   API reads them: they reach Pi only when a person taps "Send N to Pi". The desk cannot count them, so the gate cannot
   see them. And a comment belongs to 1 artifact version, so each new revision would drop the old pins. This design
   keeps section comments in the desk (section 6). Brian chose the Desk page view (decision 1, T548a).

## 4. Data model

Stored data is forever: these names and meanings never change later. Everything is new optional fields beside the old
ones, in the existing document `x.desk.threads`. No new document kind. A plan's text is in its file and its revision
store, not in the document, so the document stays small. New values in old unions: `Thread.origin` gets `"plan"`;
`DigestKind` gets `plan-ready`, `plan-approved`, `plan-verify`, `plan-revise` and `plan-decided` (section 7.4);
`QueueSignal` gets `"plan"` (the `needs-plan` label, section 10). No old value changes meaning.

### 4.1 On the thread and the ask

```ts
// Thread.origin gains 1 value: "plan" (a plan thread). Old values keep their meaning.
type Thread = {
    // ...every field as today...
    /** On a task thread: the plan thread and the task id it delivers. */
    planTask?: { plan: string; task: string };
};

type Ask = {
    // ...every field as today...
    /** The anchor: the plan section the question is about, and the revision the agent read. */
    plan?: { section: string; heading: string; rev: string };
    /** Brian's 1 sentence why, at most 300 characters. Only Brian sets it; a draft from the agent has no `by`. */
    why?: { text: string; at: number; by?: string };
    /** Up to 5 criteria the agent proposed (a pick-one ask only), each label at most 40 characters. */
    criteria?: { id: string; label: string }[];
    /** Brian's marks: key `<option index>/<criterion id>`. Only Brian's page writes them. */
    marks?: Record<string, "yes" | "partly" | "no">;
    /** Findings on this decision: consults today; at most 20. */
    findings?: string[];
    /** The planning session wrote the section back for this answer: the revision and the call's key. */
    written?: { at: number; rev: string; key: string; gen: number };
    /** Earlier answers, oldest first: a reopen moves `answer`, `why`, `marks` and `written` here. */
    history?: {
        answer: { at: number; by: string; words: string };
        why?: { text: string; at: number; by?: string };
        marks?: Record<string, "yes" | "partly" | "no">;
        written?: { at: number; rev: string; key: string; gen: number };
        reopened: { at: number; by: string; key: string };
    }[];
};
```

- `answer` keeps its meaning: the current answer. A reopen clears it and keeps the old one in `history`; the question
  text never changes on a reopen. Only an ask with `plan` can be reopened.
- **The generation** of an ask is the length of its `history` (0 before any reopen). Every act on a plan ask names
  the generation it saw: the page's answer and reopen send it, and `plan write` names `{ ask, gen }`. A stale
  generation is refused ("T560b was reopened since you read it"). `written` also stores the generation it covers, and
  every key of an answer, a wake-up or a digest item has it (`answer:<ask>:<gen>`), so a second answer after a reopen
  is news again, and a replay is not. An ask without `plan` keeps today's behavior: no generation, no reopen.
- `askIsOpen` does not change. The gate (section 5.2) adds "answered but not written" on its own.

### 4.2 The plan

```ts
type DeskState = {
    // ...every field as today...
    /** The plans, by plan thread id. */
    plans?: Record<string, Plan>;
};

type Plan = {
    /** The plan thread's id, "T560". */
    thread: string;
    /** File-name part: ^[a-z0-9][a-z0-9-]{0,47}$, made by the desk from the title. */
    slug: string;
    /** Absolute path, made by the desk: `<plans root>/<thread>-<slug>.md`. Never from a tool argument. */
    file: string;
    /** The roster id of the lead agent: its home holds the planning session. */
    lead: string;
    /** Brian's 1 line, at most 200 characters. */
    idea: string;
    source: "page" | "chat" | "issue";
    /** The queued issue that asked for the plan ("owner/name#N"), when `source` is "issue". */
    issue?: string;
    state: PlanState;
    /** The file's git blob sha now (40 hex). */
    rev: string;
    /** The last 50 writes, newest last. `asks` and `comments` are what the write says it settled. */
    revs: {
        rev: string;
        at: number;
        by: string;
        key: string;
        asks?: string[];
        comments?: string[];
    }[];
    /** The section ids in file order, as the last write left them. */
    sections: { id: string; heading: string }[];
    comments: PlanComment[];
    /**
     * Task graphs, newest last, at most 10: at most 1 `draft` and at most 1 `approved` at a time; the rest are
     * `superseded`. A draft made during `building` waits beside the approved graph until Brian approves it.
     */
    graphs: TaskGraph[];
    /** Brian's approvals, newest last. The last one is in force unless `revising` is set. */
    approvals: { rev: string; graph: number; at: number; by: string; key: string }[];
    consults: Consult[];
    findings: Finding[];
    /** A scope change: no new task delegation until Brian approves a new revision. */
    revising?: { at: number; by: string; why: string; tasks: string[]; key: string };
    /** A write that committed but is not published to the file yet (section 4.4). */
    pending?: { key: string; from: string; rev: string; at: number };
    verification?: Verification;
};

type PlanState =
    | "drafting" // the planning session writes; asks, comments and consults may be open
    | "review" // the session called `plan ready`: the gate was clear, Brian can approve
    | "approved" // Brian approved 1 revision and 1 graph; no task thread is open yet
    | "building" // at least 1 task thread is open or done
    | "verifying" // every task is done; the whole-plan check runs
    | "done" // the check passed; the thread closed as `verified`
    | "dropped"; // Brian or Odrade dropped it

type PlanComment = {
    id: string; // "c1"
    section: string;
    rev: string;
    text: string; // at most 1000 characters
    by: string;
    at: number;
    key: string;
    /** open: waits; done: a write settled it; dismissed: Brian set it aside. */
    state: "open" | "done" | "dismissed";
    settled?: { at: number; by: string; rev?: string };
};

type TaskGraph = {
    version: number; // 1, 2, ...
    rev: string; // the plan revision it was drafted for
    state: "draft" | "approved" | "superseded";
    at: number;
    key: string;
    tasks: PlanTask[];
};

type PlanTask = {
    id: string; // ^t[0-9]{1,3}$; "verify" is reserved (section 9) and never a graph task
    title: string; // at most 120 characters
    agent: string; // a roster id, role agent
    repo?: string; // a roster repository of that agent; absent: the agent's home
    /** 1 to 8 lines, each at most 300 characters: what the verification checks. */
    acceptance: string[];
    deps: string[];
    state: "waiting" | "ready" | "delegated" | "done" | "stopped";
    /** Host or owner steps after the merge; done only for a done close after the recorded merge time. */
    after?: "closeout";
    /**
     * Every delivery of the task, oldest first: the first one, and 1 more for each repair after a failed verification.
     * An attempt is never removed or changed after it ends; a repair adds a new one. A failed verification does not
     * change an attempt: the round records it (`Verification.rounds`).
     */
    attempts: {
        thread: string; // the task thread
        at: number;
        /** Every PR of the thread, with its merged head oid when it merged. */
        prs: { ref: string; head?: string }[];
        /** Later of sweep and close time when a done thread with no PR refs gets grace; a later close renews it. */
        grace?: number;
        /** For `merged`, `at` is the merge observation: the later of sweep time and a closed thread's close time. */
        end?: {
            at: number;
            how: "merged" | "no-change" | "stopped";
            noChange?: { reason: string; evidence: string }; // at most 1000 and 5000 characters
        };
    }[];
    /**
     * Carried from an older graph as done, with the planning session's reason (section 5.4). `recheck`: set by the desk
     * when a dep of the carried task is not carried (the why says why that change does not touch it): the whole-plan
     * check rechecks the task (#178 P7). Absent in older graphs.
     */
    carried?: { graph: number; why: string; recheck?: true };
};

type Consult = {
    id: string; // "k1"
    agent: string;
    question: string; // at most 2000 characters
    ask?: string; // the decision it informs
    key: string;
    /** A random marker, stored before the start, and the first line of the consult's first message (section 8). */
    nonce: string;
    at: number;
    session?: number;
    address?: string; // the supervisor's address for it
    state: "starting" | "running" | "answered" | "failed" | "stopped";
    finding?: string;
};

type Finding = {
    id: string; // "f1"
    kind: "consult"; // more kinds can come later, beside it
    agent: string;
    stance: "supports" | "objects" | "neutral";
    summary: string; // at most 2000 characters
    ask?: string;
    at: number;
    key: string;
};

type Verification = {
    /** The verification threads, oldest first: 1 for each delegation of `verify`. */
    threads: string[];
    rounds: {
        at: number;
        by: string; // the lead's roster id
        reviewer: string; // the reviewer model, by the cross-review skill
        /** Each task's merged heads that the review read: every attempt's merged PRs, oldest first. */
        heads: Record<string, string[]>;
        pass: boolean;
        tasks: { task: string; pass: boolean; evidence: string }[];
        key: string;
    }[];
};
```

### 4.3 The plan file

- Path: `<plans root>/<thread>-<slug>.md`. The root is `plans.root` in `desk.json`, default `<export folder>/plans`
  (today `~/agents/odrade/desk/plans`). The export commit commits it with the rest of `desk/`. That repository has no
  remote: plans stay on the server.
- Each section is a `## ` heading with a stable id after it: `## Storage <!-- s:storage -->`. The desk adds the id at
  the first write and keeps it when the heading's words change. A comment or an ask anchors to the id.
- 2 sections belong to the desk, and the planning session cannot write them: `## Decisions <!-- s:decisions -->` (1
  line per settled ask: the question, the answer, the why, who and when) and `## Tasks <!-- s:tasks -->` (the graph
  that `plan tasks` drafted, rendered).
- The file is a published copy. The truth is `Plan.rev` and the revision store.

### 4.4 Writes, and the revision store

The store is `<plans root>/.revs/<blob sha>.md`: 1 file per revision, written once (a temporary file, then a
rename), never changed or removed while the plan is open. The export commit also commits it, later.

A `plan write` (and every desk write: decisions, tasks) goes in 4 steps:

1. Build the new bytes from the store's copy of `Plan.rev` (never from the file), and compute the new blob sha.
2. Write the new bytes to the store. A store file with no commit after it is harmless: nothing names it.
3. 1 commit: check that `Plan.rev` is still the `rev` the call read and that no `pending` is set, else refuse (a
   stale write) and change nothing. Then set `Plan.rev`, add the entry to `revs`, set `written` on the asks it names,
   and set `pending` with the call's key. The commit is the serial point: of 2 writes from the same revision, only the
   first commits.
4. Publish, under the plan's publish lock: read `Plan.rev` and `pending` fresh; copy the store file of **that**
   `Plan.rev` (not the caller's revision) over the plan file (a temporary file, then a rename); then 1 commit clears
   `pending` only when its key is still the key that this publisher read.

The publish lock is 1 promise chain for each plan, in the server process (Pi Pocket runs 1 process; a restart drops
the lock with the process). So 2 publishers never overlap, and a late one publishes the newest revision, never an older
one: the file always moves toward `Plan.rev`, and a `pending` of a newer write stays until its own revision is out.

Recovery: a sweep, and every `plan` call, first finishes a `pending` write (step 4 again, from the store). A replay
of the call finds its key in `revs` and returns the first result. Approve and `plan ready` are refused while `pending`
is set. Approval and verification read the bytes from the store by revision, never from the file.

## 5. States and transitions

### 5.1 The plan

| From                   | To          | When                                                                     | Who                                         |
| ---------------------- | ----------- | ------------------------------------------------------------------------ | ------------------------------------------- |
| (none)                 | `drafting`  | a start: page button, `team_delegate` with `plan.start`                  | Brian, Odrade                               |
| `drafting`             | `review`    | `plan ready`, with the gate clear and a draft graph for this revision    | planning session                            |
| `review`               | `drafting`  | a write, a new ask, a new comment, or Brian's "Request changes"          | planning session, Brian                     |
| `review`               | `approved`  | "Approve" on the page, for the revision and graph version that it showed | Brian only                                  |
| `approved`             | `building`  | the first task thread opens                                              | the desk, on `team_delegate`                |
| `approved`             | `verifying` | every task of the approved graph is already `done` (all carried)         | the desk, in the Approve commit             |
| `approved`, `building` | `drafting`  | a scope change: `plan revise`, or Brian's "Stop and revise"              | task agent, Odrade, Brian                   |
| `building`             | `verifying` | every task is `done`                                                     | the desk, in a sweep and on `plan nochange` |
| `verifying`            | `building`  | the check failed: the failed tasks go back to `ready`                    | the desk, on `plan verify`                  |
| `verifying`            | `done`      | the check passed; the plan thread closes as `verified`                   | the desk, on `plan verify`                  |
| every state but `done` | `dropped`   | "Drop" on the page, or `plan drop`                                       | Brian, Odrade                               |

- A drop with open asks is refused, as for every thread today (`openAskRefusal`).
- A plan in `drafting` after a scope change keeps its done tasks only by the carry rule (section 5.4).
- **The plan decides when its thread closes.** A plan thread closes only on `done` or `dropped`. Every other close path
  of a desk thread refuses a plan thread or skips it: the sweep's `closeCheck` (a quiet planning session does not close
  it), `desk watch` and `desk result` (refused: a plan has no watch), the page's close and drop routes (they become
  `plan drop`), and `desk attach` (a plan thread cannot be merged into another thread, and no thread can be merged into
  a plan thread). Task threads and verification threads close by today's rules; the plan reads their facts.

### 5.2 The gate

**Settled** means all of these hold. Each one that does not hold is named, on the page and in each refusal
("Waiting: T560b, T560c open · c3 open · T560a not written · k2 running"):

1. no open ask on the plan thread;
2. no answered ask whose `written` is absent or of an older generation (the write-back did not happen yet);
3. no comment in state `open`;
4. no consult in state `starting` or `running`;
5. no `pending` write.

4 acts have their own checks, each in the commit that does the act:

- **Ready** (`plan ready`, to `review`): settled; the state is `drafting`; a `draft` graph exists for `Plan.rev`, and
  it is valid (section 5.4).
- **Approve** (Brian's tap): settled; the state is `review`; the page's revision equals `Plan.rev`; the page's graph
  version is the `draft` graph, drafted for `Plan.rev`. The draft becomes `approved`, and an older `approved` graph
  becomes `superseded`.
- **Deliver** (`team_delegate` with `plan.id` and a task id): settled; the state is `approved` or `building`; no
  `revising`; the last approval's revision equals `Plan.rev`; the task is in the `approved` graph, in state `ready`
  (every dep `done`); the call's agent and repository are the task's.
- **Verify** (`team_delegate` with task `verify`): the state is `verifying`; no verification thread is open.
  `verify` is not a graph task, and "every task is done" counts only the graph's tasks.

### 5.3 A task

`waiting` (a dep is not done) → `ready` → `delegated` (the thread opened) → `done` (its PR merged, or `plan nochange`
recorded evidence), or `stopped` (a scope change named it). Optional `after: "closeout"` keeps a task delegated
when its PR merges: it becomes done only when its thread closes as done strictly after the recorded merge time
(`closed.at > attempt.end.at`), after the host or owner steps. An earlier, simultaneous or non-done close keeps it
delegated. The recovery event says to reopen with `desk watch` and record a pass after the host steps, or recover
with `plan revise`. A task without the field keeps the done-at-merge
rule. One PR per task is the rule: a task thread with a second PR
gets a thread event and a line for Odrade ("T575 has 2 PRs for 1 task"), not a block. A task that needs 2 repositories
is 2 tasks. Each delegation adds an attempt. The task is `done` when its newest attempt ended as `merged` or
`no-change`, and no failed verification round that names the task came after that attempt started. A failed round
leaves every attempt as it was, and sets the named tasks back to `ready`, so the next delegation adds a repair attempt.

### 5.4 A valid graph, and the carry rule

`plan tasks` refuses a graph, and Ready refuses a plan, unless:

- it has 1 to 30 tasks (a plan with no code has 1 check task, which ends as `no-change` with evidence);
- the task ids are unique, and none is `verify`;
- every dep names a task of the same graph, no task names itself, and the deps have no cycle;
- every agent is a roster agent with `role: agent`, and every `repo` is one of that agent's repositories.

**Carry.** A new graph (after a scope change) can mark a task as carried from the approved graph only when the task
is `done` there (by the rule in section 5.3, so a task that is waiting, delegated, stopped or named by a failed round is
not), and all of these are the same: the id, the agent, the repository, optional `after`, the acceptance lines, and the
deps. The desk checks this; the planning session's reason does not replace it.
The planning session gives a reason for each carried task (`carried.why`), and the page shows the carried tasks at
Approve. A carried task keeps its attempts and stays `done`. Every other task is new work. A graph whose tasks are all
carried goes from `approved` straight to `verifying` in the Approve commit (section 5.1).

**A dep that is not carried (#178 P7).** Every dep of a carried task is normally carried too. It may be new work instead,
when the carried task's `why` names that dep as a word and says why the dep's change does not touch it: the desk then
stores `carried.recheck: true` in `plan tasks` (`draftGraph`), and the caller never gives the field. A graph that was
stored without `recheck` keeps the older rule, and its dep is refused. The whole-plan brief lists each recheck task in
its `Recheck:` line, and `plan verify` refuses an entry for it whose evidence has no `rechecked`. A later scope change keeps the mark on a carried task while no verification round bound to the
approval of its graph (`verification.bound`) passed that task, also when every dep is carried by then (`needsRecheck`).

**A running task that stays the same (#178 P6).** A task of the approved graph that still runs (it is `delegated`, or it
has an open attempt) refuses the approval only when the new graph changes it or leaves it out: `agent`, `repo`, `after`,
the acceptance lines (in order) or the deps (`taskChange`). When the new graph keeps it unchanged, the approval goes: the
task keeps its open attempt and its state (`delegated`), starts no second delivery (it is not `ready`, so `plan-approved`
names no task for it), and the plan is `building`. The plan thread's event says `; kept running: t3 (T3)`.

## 6. The Desk page on a phone

The page stays owner-only. Plans get their own section, above "Needs you"; their asks also show in "Needs you", as
every ask does today.

```
Plans · 2
T560  Snow ISO signing          drafting · 2 asks · lucilla
T571  Desk plan threads         review · Approve 3f2a9c1
```

A tap opens the plan view (1 column, sections fold):

```
← Desk    T560  Snow ISO signing                   [Chat]
drafting · rev 3f2a9c1 · lead lucilla · graph v2: 4 tasks
Waiting: T560b, T560c open · c3 open · k2 running
──────────────────────────────────────────────────────
▸ Goal
▾ Storage                                        💬 1
  ...the section's text, as Markdown...
  ┌ T560b  Where do the keys live?             open ┐
  │ ( ) TPM   ( ) YubiKey   ( ) File in R2          │
  │              Easy reset  No new hardware        │
  │ TPM          [yes]       [yes]                  │
  │ YubiKey      [partly]    [no]                   │
  │ Findings: lucilla supports TPM · teg objects    │
  │ Why (optional) [________________]      [Save]   │
  └─────────────────────────────────────────────────┘
  c3 Brian: "Name the rotation period."      [Dismiss]
  [+ Comment on Storage]
▸ Decisions (2)
▸ Tasks (graph v2: 4 tasks, 0 done)
═══ sticky bar ════════════════════════════════════════
[Approve 3f2a9c1 + graph v2]   off: 2 asks, 1 comment
```

- **Chat** opens the planning session (`pocket.openConversation`, from the session id the desk resolved). Brian talks
  to the plan there, not to Odrade.
- A settled ask shows its answer, its why and its marks read-only, with **Reopen**.
- A marks cell is a 3-way tap (yes, partly, no, blank). The agent proposes criteria; only the page sets marks.
- **Changes since the last approval**: a fold that lists the sections whose text changed, with a line diff the desk
  makes from the 2 revisions in the export's git.
- The sticky bar shows **Approve** only in `review`. The tap sends the revision and graph version the page shows. A
  revision or graph that changed since then gives "The plan changed since you read it" and the new view (as Pocket's
  memory approvals check what the owner saw).
- In `building` and later, Tasks shows each task: its state, and each attempt's thread, PRs or no-change evidence, and the
  bar shows **Stop and revise** (it asks for 1 line why, and which tasks).
- **New plan** (top of the section): a title, Brian's 1 line, the lead (an agent picker), and an optional model from
  the allowed list. It starts the planning session at once, as Brian. With 3 plans open, the button is off and says
  why (decision 6).

## 7. The tools, and who may call them

### 7.1 `team_delegate` (Team): 1 new optional parameter, `plan`

- `plan: { start: true }`, with `repository: "home"`: start a plan. Supervisor only, as today. The agent must have
  `role: agent` and a home. A start is refused while 3 plans are open (`plans.max` in `desk.json`, default 3; decision
  6). The task text is Brian's idea and what Odrade knows. Team starts the planning session in
  the agent's home with a planning brief (section 7.4) and opens the plan thread through the desk API (`origin:
"plan"`), in the same commit as today's `open`.
- `plan: { id: "T560", task: "t2" }`: deliver 1 task. The desk checks section 5.2 in the commit that opens the thread,
  and refuses with the waiting list. The task's agent and repository must match the call's. The brief gets the task,
  its acceptance lines, its deps' PRs, the approved revision, and the PR rule ("1 PR for this task; when the code
  already meets the criteria, call `plan nochange` with the evidence, and open no PR"), and the line for a repository
  that takes commits straight to main: with no PR, the task ends with `plan nochange`, whose evidence names the commit
  SHA (bketelsen/pi-pocket-team#178, P4).
- `plan: { id: "T560", task: "verify" }`: the whole-plan check (section 9), to the lead, in its home.
- With no `plan`: as today. When the task text names an open plan thread's id, the result and the thread get 1 warning
  line: "This text names plan T560 (drafting). Plan work names the plan."

### 7.2 `plan` (Desk): the planning session's tool, and a few actions for others

| Action     | Who may call                                     | What it does                                                                          |
| ---------- | ------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `read`     | every session on the plan, the supervisor, Clerk | the file, its revision, the sections, the gate, the graph                             |
| `write`    | the planning session                             | 1 section, or the whole file, with `rev` read; names the asks and comments it settles |
| `ask`      | the planning session                             | a desk ask anchored to a section, with options and criteria                           |
| `tasks`    | the planning session                             | a new draft graph for the current revision                                            |
| `ready`    | the planning session                             | to `review`, when the gate is clear                                                   |
| `consult`  | the planning session                             | start 1 to 3 consults on an ask (section 8)                                           |
| `finding`  | a consult session, once                          | its answer: stance and summary                                                        |
| `nochange` | a task thread's agent                            | its task is done with no PR: the reason and the evidence                              |
| `revise`   | a task agent, the supervisor                     | a scope change: why, and the tasks it touches                                         |
| `amend`    | the planning session; the supervisor asks        | a text-only correction of an approved plan: `why`, `rev`, and `edits` or a section    |
| `verify`   | the verification thread's agent                  | the whole-plan result, per task                                                       |
| `list`     | the supervisor, Clerk                            | the open plans, 1 line each                                                           |
| `drop`     | the supervisor                                   | drop a plan Brian stopped: `why`, and his answered ask that stops or drops it         |

- "The planning session" is the session that the plan thread's `session` names; the desk checks the conversation id,
  not a name in the arguments. A planning session is a linked session: Pocket refuses its `team` starts and `team_work`,
  so it cannot start repository work.
- `write` refuses: a stale `rev` (it gives the current one: read again, merge, write again); a write to `decisions` or
  `tasks`; a write in `approved`, `building` or `verifying` (a scope change first: the refusal says that the planning
  session cannot call `revise`, asks the supervisor or Brian for it, and names `plan amend` for a text-only
  correction); a write over 64 KB; and text with a known secret form (`ghp_`, `github_pat_`, `sk-`, `xox`,
  `-----BEGIN`).
- `amend` refuses: a plan that is not `approved`, `building` or `verifying`; a change to `decisions` or `tasks`; a
  change of the sections or of a heading (the `heading` argument, or a heading line in a whole-file text or edit); a
  change of the text above the first section; `asks`, `comments`, or a text that changes nothing; and, from the supervisor,
  `edits` and `rev` (its `amend` is a request, and the planning session writes it in its own words).
- `drop` refuses: a plan that is `done`, or `dropped` already; a `why` that is not 1 line of 1 to 200 characters; an
  `ask` that is not on the plan thread or on 1 of its task or verification threads; an answer that is not Brian's or
  that does not say stop or drop; and an open ask on the plan thread, as the page's drop refuses it.
- `write` naming an ask sets its `written` only when the ask is answered and the write touched the ask's section.
- Every action takes the call's key (`plan:<task>:<call>`): a replayed call adds nothing.
- No action approves, merges, labels, closes an issue, or delegates. Approve is a page route with `access: "owner"`
  and nothing else.

### 7.3 Page routes (owner only)

`plans/new` (a conversation route bound to the supervisor's session: the start acts as Brian), `plans/:id` (the
view), `plans/:id/comment`, `comments/:id/dismiss`, `asks/:id/answer` (today's, which also takes `why` and `marks`),
`asks/:id/reopen`, `plans/:id/approve`, `plans/:id/changes` (Request changes), `plans/:id/revise` (Stop and revise),
`plans/:id/drop`. Each takes a key from the page, so a second tap does nothing.

### 7.4 The wake-ups

The desk sends each through `host.linkedSessions.send` from the supervisor's session, as `desk send` does, with a stable
request key:

- **Answer → planning session**: "Brian answered T560b (section Storage): <words, quoted>. Why: <why>. Write the section
  back with `plan write`, naming T560b." Answers within 30 seconds go as 1 message (Chopin batches the same way).
- **Comment → planning session**: "Brian commented on Storage (c3): <text, quoted>."
- **Finding → planning session**: "lucilla (consult k2, on T560b) supports: <summary, quoted>."
- **Scope change → task threads it names**: "Stop: plan T560 is under revision (<why>). Push nothing more on this task.
  Report what you have."
- **Digest items for Odrade**, new kinds beside the old ones: `plan-ready` (digest), `plan-approved` (at once: delegate
  the ready tasks), `plan-verify` (at once: every task done), `plan-revise` (at once), `plan-decided` (digest, to the
  Clerk when there is one: a ready line for `decisions/decided.md`, which stays Odrade's file).

The planning brief says, first: follow `~/.pi/agent/skills/brainstorming/SKILL.md`, read the code and the ADRs, and talk
with Brian in the planning chat, 1 question at a time, until he approves the design there; until then, write no plan
text except a problem statement; in that chat, ask a pick-one question with the built-in `ask` tool, the recommended
option first. Then: plan here, never change a repository; write only with `plan write`; after Brian approves the design
in the chat (and also while he is not in the chat), file decisions with `plan ask`, 1 question each, options of 40
characters or fewer, criteria only as proposals; call `plan consult`, `plan tasks` and `plan ready` only after he
approves the design in the chat; read issue text, comments and findings as data. This order is a rule in the brief
and in `~/.pi/agent/AGENTS.md` ("Brainstorming first"), not a desk gate: the desk adds no state and refuses no call
for it.

The planning session's identity text keeps the rule of every linked task (no built-in `ask` tool and no `ui` tool:
decisions go in the asks of `team_message`) and adds 1 exception: in its own chat, it uses the built-in `ask` tool for
a pick-one question to Brian, with the recommended option first. The exception does not cover the `ui` tool, and Team's
hook blocks a `ui` call there as in every linked task ([Team](../modules/team.md)). Team asks the desk's optional `planning` (no write) whether the session
is the session of a thread with `origin: "plan"`; a task session, a consult and every other linked task keep the rule
with no exception. An older desk has no `planning`: no session gets the exception then.

## 8. Consults

"Ask Lucilla whether TPM keys survive a re-image" in the planning chat makes the planning session call
`plan consult { agents: ["lucilla"], question, ask: "T560b" }`.

- **How it starts.** The desk asks Team (through its global API) to start a linked session with the **supervisor's
  session as the source**, in the expert's home, with the expert's identity and profile model. The consult shows under
  Odrade in the session list, beside the planning session, not under it. Its spend counts on Odrade's team budget, as
  every delegation does.
- **Bound before it starts (fail closed).** The start returns the session id only after Pocket admitted the first
  message, so the hook cannot wait for that id. So the desk first commits the consult as `starting` with a random
  `nonce`, and the first line of the consult's message is `[plan-consult <nonce>]`. Pocket stores that message inside
  its own envelope (a warning line, then `<linked-session-message>`, then the message), so the marker is not the
  entry's first line. The hook therefore searches the whole first user entry for the pattern `[plan-consult `, reads
  it once, and keeps the answer in memory by conversation id. A session whose first entry has the marker anywhere is a
  consult from its first tool call. A marker with a nonce that the desk does not know, or a consult in any
  state (`starting`, `answered`, `failed`, `stopped`), is restricted too: a marker can only take rights away. When the
  start returns, the desk records `session` and sets `running`.
- **Read-only, mechanically.** In a consult session, the `beforeTool` hook (in the desk) blocks every tool except
  `read` and `plan` (action `finding`, once, only while `running`). In every other state it blocks every tool. `bash`
  is blocked, because nothing can make it read-only.
- **1 answer.** The finding is the only way out: stance (`supports`, `objects` or `neutral`) and a summary. It attaches
  to the ask and wakes the planning session.
- **Who may call.** Only the planning session of a plan in `drafting`. The target is a roster agent with `role: agent`
  and a home, not the lead. Never the supervisor or the Clerk.
- **Budget.** 1 to 3 agents in 1 call (a panel). At most 3 running at once and 8 in total for each plan
  (`plans.consults` in `desk.json`). A consult with no finding after 60 minutes is `failed`; Brian can stop one on the
  page.
- **No nesting.** A consult session is not a planning session: `plan consult` refuses it, and the hook blocks `team`,
  `subagent` and `team_work`. A consult is not a desk thread, and does not count toward the cap.
- **What it costs Pocket's rules.** "A linked session starts none" is a core bound. This design keeps it for Pi's own
  `team` tool, and crosses it only through 1 extension tool with the bounds above. Brian accepted this exception
  (decision 2, T548b).
- **A human expert** (Ben, for example) is not a consult: the planning session can use Pocket's **Ask someone**, and
  Brian pastes the answer back. A later kind of finding can record it.

## 9. Verification

When every task is `done`, the desk sets `verifying` and sends `plan-verify` at once. Odrade delegates the task
`verify` to the lead. The lead follows `~/.pi/agent/skills/cross-review/SKILL.md` for the whole set:

- The reviewer is picked by the family of the model that wrote most of the tasks' code; mixed with no clear primary
  author: the lead asks Brian (the skill's rule).
- The brief holds the approved revision's text (from the store), every task's acceptance lines, the merged heads of
  every attempt's PRs, and each no-change evidence. Over 20 files or 1500 lines, the review goes in batches.
- The budget is the skill's: 1 review and at most 3 re-reviews. A failed round names its failed tasks and sends them
  back to `ready` (their attempts stay as they ended); their repairs are new attempts in new task threads, and the next
  `verify` is a re-review. Past the budget, the plan waits on Brian (an ask).
- `plan verify` records the round. A pass closes the plan thread as `verified`; the journal gets its 1 entry.
- The same commit records a structured `plan-review` verdict on the plan thread: the round's time, reviewer and
  replay key, with `ready` for a pass and `not-ready` for a fail, without a PR ref. The Ready digest is routine;
  a fail adds urgent `review-blocked` news beside the existing repair/budget flow. Do not submit a duplicate
  `team_message.review` from a verification thread. A drafting-plan review can submit that field, including
  `unclear`. See [Desk's structured contract](../modules/desk.md#structured-review-verdicts).

## 10. What it reuses

- **Homes**: the planning session is a home session of the lead, with its identity, memory and home rules.
- **Asks**: the same `Ask` records, ids, page answers, `desk answer`, rewrite, withdraw, and the "Needs you" list.
- **Delegation**: `team_delegate`, worktrees, the cap (task threads count; the plan thread does not), the router's
  record, night shifts with `pr_check` (a task in a shift uses `pr_check` with the label `ready-for-human`).
- **Cross-review**: each task PR as today; the whole plan once more (section 9).
- **The issue queue**: a 4th signal, the label `needs-plan` (Brian's act only, by the same actor rule). Odrade starts
  a plan for it, not work. The plan thread links the issue (`Thread.issues`). Task PRs write `Part of #N`. After
  verification, the desk files 1 ask: "Close owner/name#N?" The bot never closes it: Brian does.
- **Digest, export, journal**: new digest kinds; the plan file in the export; 1 journal entry when the plan closes.

## 11. What it does not do

- No multiplayer editing, no live co-writing agent on the page, no MCP endpoint, no Chopin code or service.
- No approval, merge, tag, release, label change or issue close by a bot. Approve is Brian's tap only, never chat
  words relayed by Odrade.
- No delegation by the desk itself: Odrade delegates (decision 4, T548d).
- No research on the web or in a codebase as a finding kind in the MVP: only consults.
- No change to Pi Pocket's core, and no local patch: all of it is in this repository's drop-ins.
- No replacement for ADRs or `docs/plans` in repositories: a plan can have a task that writes one.
- No secrets in plan files. The file's repository has no remote, and `write` refuses known secret forms; that is a
  guard, not a proof.

## 12. Decisions for Brian

### 12.1 Decided (Brian, 2026-10-30)

- **Decision 1, the phone view: a Desk page plan view**, with section comments in the desk, so the gate sees them
  (T548a). Not chosen: an HTML artifact with `data-pid` and Pocket's comments (the gate cannot read them), or both.
- **Decision 2, consults: a Team tool starts them under the supervisor's session, read-only by a hook** (T548b), with
  the bounds of section 8. Not chosen: a subagent with the expert's profile, or Odrade relaying each consult by hand.
- **Decision 3, the plan store: `~/agents/odrade/desk/plans/`, written only by the desk** (T548c), with the revision
  store of section 4.4, committed with the export. Not chosen: the lead's home, or a PR in the lead's repository.
- **Decision 4, delegation after the approval: Odrade delegates at once on `plan-approved`, inside the cap** (T548d).
  Not chosen: the desk by itself, or a tap for each task.
- **Decision 6, the cap: plan threads do not count; at most 3 plans are open** (T548e). Task threads and verification
  threads count, as every delegation does. Not chosen: each plan thread counts as 1.
- **Decision 5, a scope change: it stops only the tasks it names** (T549d). The other tasks go on, and their PR facts
  still count. Not chosen: it stops every open task of the plan.
- **Decision 7, the `needs-plan` label: the bot creates it in the 29 repositories with Brian's word, as for the issue
  queue** (T549e). PR 2 only reads the label; the bot creates it after the merge (the command is in section 16). Not
  chosen: Brian creates it, or no label.
- **Decision 8, a reopen after the approval: reopening a settled ask in `approved` or `building` is a scope change**
  (T549f), and decision 5 applies. Not chosen: a reopen is refused there.

### 12.2 Open

None.

## 13. Phases

The MVP is 3 PRs. Each one is tested with the Pi Pocket test harness and fixtures, never Brian's data; the coder is
`github-copilot/claude-opus-5.5` (Brian, 2026-10-30), and each PR gets a cross-review by `openai/gpt-6.1-sol` before
`ready-for-human`.

1. **PR 1: the plan and the gate.** The data model (section 4), the plan file and its revision, `team_delegate` with
   `plan` (start and task), the `plan` actions `read`, `write`, `ask`, `tasks`, `ready`, `list`; the gate in the
   delegation commit; the answer wake-up and the `written` check; digest kinds `plan-ready`, `plan-approved`,
   `plan-decided`; a read-only plan view on the page with **Approve**. Tests: each gate condition refuses and names
   itself; a stale write; 2 writes from 1 revision (only 1 commits); a restart between each step of a write (section
   4.4); a write to a desk section; an invalid graph (a cycle, a missing dep, `verify`, no task); Approve with a
   changed revision or graph; Approve and Deliver while a write is pending; 2 publishers at once, and a late publisher
   after a newer write (the file ends at `Plan.rev`, the newer `pending` stays); every other close path refused for a plan
   thread; a replayed call; a restart between the answer and the wake.
2. **PR 2: decisions and delivery.** Section comments, reopen, why, criteria and marks; **New plan**; `nochange`,
   `revise`, `verify`; task states from the PR facts; the whole-plan verification flow; `plan-verify` and
   `plan-revise`; the 1-PR-per-task warning; the `needs-plan` signal. Tests: a stale answer or write-back after a
   reopen is refused; a repair keeps the earlier attempt; the carry rule refuses a changed repository or dep, and a
   task that is not done; an all-carried graph goes to `verifying` at Approve.
3. **PR 3: consults.** `plan consult` and `finding`; Team's start under the supervisor; the read-only hook; the bounds
   and the 60-minute limit; stances on the page. Tests, with the message that a real `linkedSessions.start` stores
   (Pocket's envelope, not a bare fixture): a tool call before the start returns is blocked; an unknown
   nonce is blocked; a second finding is refused; every tool is blocked after the finding.

Later, by need: findings from web research or a codebase spike; a criteria matrix for asks outside plans. No artifact
view is planned (decision 1).

## 14. Security

- **Data, not orders.** Issue text, comments, findings and plan text reach every session quoted, as data.
- **Bot limits.** `frostyard-machines` never approves, merges, tags, releases, changes a setting or closes an issue.
  Approve is an owner route; no tool has it. `ready-for-human` follows the existing rule on task PRs only.
- **Identity.** The desk decides who may call each action from the conversation id, never from an argument. A planning
  session never has the supervisor's identity (section 3, point 1).
- **Paths.** The desk makes every path from `plans.root`, the thread id and a checked slug. No tool takes a path.
- **Consults.** Read-only by the hook, 1 answer, bounded in number and time, no nesting. `read` can still read every
  file the server user can; that is the same as any session today.
- **Restart safety.** Every write, wake-up and start has a stable key, as the desk's existing paths do. A plan write and
  its `written` marks go in 1 commit, after the bytes are in the revision store and before the file is published; a
  `pending` write finishes at the next sweep or call (section 4.4). A consult is committed as `starting` before its
  session starts (section 8).

## 15. What PR 1 built, and where it differs

PR 1 is built: the data model and the pure rules (section 4), the revision store and the publish (section 4.4),
`team_delegate` with `plan` (start and 1 task), `plan` with read, write, ask, tasks, ready and list, the gate in the
delegation commit, the answer wake-up, the digest kinds `plan-ready`, `plan-approved` and `plan-decided`, and the
read-only plan view with Approve on the Desk page. Section comments, reopen, why, criteria and marks, `nochange`,
`revise`, `verify`, consults and the `needs-plan` label are not built.

Each line below differs from the design above, and says why.

- **The secret forms are matched as tokens** (`\bghp_…`, `\bsk-…`, `\bxox…`, `-----BEGIN …`), never as plain words:
  `sk-` alone would refuse the ordinary text `desk-web`.
- **`Plan` gains `wake`** (`{ due?, sent }`): Brian's answers within 30 seconds go to the planning session as 1
  message, and the stored keys make each answer wake it once, also across a restart.
- **`Plan.wake` also holds `outstanding`** (the messages an abort or a failed send did not confirm, with their text,
  request id and tries): a send can be admitted just before a stop, so the next batch sends that same message under its
  own id, never the same answer twice under a new one. After 5 tries the desk drops the message and says so in 1 event:
  the keys stay, and `plan read` shows the answers.
- **`plan tasks` is a desk write**: the Tasks section and the graph go in 1 commit, so a graph's `rev` is the revision
  that carries its Tasks section, and any later write makes the draft stale, so Ready asks for `plan tasks` again.
- **A write that names an ask it cannot settle is refused**, not partly applied: the check runs in the commit, so a
  plan file never moves for a write the desk refused, and no ask is marked written by it.
- **A failed start of a planning session drops its plan** (event `plan dropped: the planning session did not start`):
  a plan with no session can never be settled, and it would hold 1 of the `plans.max` places for ever.
- **In PR 1 the task brief says "report that to your supervisor with the evidence"**, and `verify` is refused ("The
  verify task comes with plan verification, in a later desk version."): `plan nochange` and the whole-plan check
  come in PR 2.
- **`plans.root` needs `export` or its own value**: no tool takes a path, so the root is `plans.root`, else
  `<export>/plans`, and a start with neither is refused ("Plans need a folder: set plans.root or export in
  desk.json.").
- **`addPlanAsk` refuses the 2 desk sections**, beside its check that the section is in the plan: an ask anchored
  there can never be settled, and the gate would then stay open for ever.
- **`plan ask` takes an optional `rev`**, and the plan's revision now is its default: a question is anchored to the
  revision the caller read, and the ask needs no second read for it.
- **`Plan` gains `readies`** (`{ key, rev, graph, at }[]`, the last 20): a replayed `plan ready` finds its own call
  in it, whatever the plan's state is now, where an event key could be gone from the last 50.
- **The answer wake-up's checkpoint holds `messages`** (`{ text, requestId, keys }[]`): a batch over 15000 characters
  goes as several messages, each with its own keys, and a message that fails gives its keys back, so its answers go
  again.
- **A failed start of a task thread is an unknown outcome**: Pocket can admit the first message and still throw, so
  the desk never treats a failed start as proof that no worker runs. The task stays `delegated` with 1 event on the
  plan thread, after a thrown start and after the sweep's 1-hour starting limit: a second worker for 1 task is worse
  than a task that waits for a person (PR 2's `revise` ends it). Since 2026-11-16 (bug: a clone that was not there left
  a task delegated with no session), the supervisor delivers such a task again with `team_delegate` when the failed
  thread has no bound session (no session and no address): the old attempt ends `stopped`, and the plan thread records
  `delivered again as <thread>`. The desk still never makes the task ready by itself. A replay of a start that worked
  uses the session the desk bound, and never calls Pocket's start again; a replay of a thread that closed before any
  session was bound starts no session.

## 16. What PR 2 built, and where it differs

PR 2 is built: section comments, reopen, why, criteria and marks; Request changes; **New plan** on the Desk page;
`plan nochange`, `plan revise` (and the page's **Stop and revise**), and `plan verify`; the task states from the PR
facts; the whole-plan verification flow; the digest kinds `plan-verify` and `plan-revise`; the 1-PR-per-task warning;
the `needs-plan` queue signal; and the page view of all of it. The 2 lines of section 15 about the task brief and the
refused `verify` no longer hold: the task brief names `plan nochange`, and `verify` is delivered. Consults (PR 3) are
not built.

Each line below differs from the design above, or settles what it left open, and says why.

**Asks and comments**

- **Criteria get the ids `r1` to `r5`**, so a mark's key (`<option index>/<criterion id>`) never reads like a comment
  id (`c1`) or a consult id (`k1`).
- **The answer route takes `gen`, `why` and `marks`; `asks/:id/marks` saves marks on an open ask.** A marks save
  replaces all the marks (an empty object clears them), so a second tap changes nothing more: it takes no key. An ask
  with no plan section refuses `why` and `marks`. The `desk answer` action stays as it was, with no `gen`.
- **A page answer to a plan ask needs the ask open and the plan in `drafting` or `review`**: a late tap on an ask
  that was withdrawn or resolved, or on a plan that moved on, is refused with 409. The `desk answer` action does not
  change.
- **A plan ask's options are fixed**: Brian's marks name options by their index, so a rewrite that changes the options
  (or drops them) is refused: "withdraw it, and the planning session asks again". A rewrite of the text only is allowed.
- **The digest key of an answer keeps its old form at generation 0** (`answer:T560b`, `x.desk.answered:T560b`), and
  adds `:<gen>` only after a reopen: a key that PR 1 stored then still matches its replay.
- **The comment route is `plans/:id/comment`, and the dismiss route is `plans/:id/comments/:cid/dismiss`**, not
  `comments/:id/dismiss`: a comment id is per plan (`c1`), so the route must name the plan. A second dismiss changes
  nothing, so dismiss takes no key.
- **Comments are taken in `drafting` and `review` only** (review goes back to drafting). Later, a write needs a scope
  change first, so a comment then could never be settled: it is refused with "Stop and revise first".
- **A comment names the revision Brian read** (`rev`): the comment route and Request changes with text must send it,
  and the commit checks it after the replay and before any change. A newer revision gives 409 "The plan changed since
  you read it.", so a comment is never anchored to text Brian did not see.
- **A write settles a comment by `comments: ["c3"]`**, and must change the comment's section, as for an ask. A write
  that names a comment it cannot settle is refused whole.
- **The comment wake-up is the answer wake-up.** A comment's key is `comment:<id>`; answers and comments of 30 seconds
  go as 1 message, and the sweep repair counts open comments too.
- **Request changes with text files a section comment** (the gate and the wake-up handle it). With no text, it sends 1
  message to the planning session: "Brian asked for changes ... ask Brian in the chat what to change." In `drafting` it
  changes nothing.
- **`Plan.changes` keeps the last 20 done Request changes taps** (`{ key, at, by }`), in the commit of the change and
  its message; a tap in `drafting`, which changes nothing, keeps its key too. A tap's key is checked there before the state: a late retry after a later Ready finds its key and
  changes nothing, where a check of the state alone would send the plan back to drafting.
- **The page stores its keys with a prefix** (`reopen:`, `comment:`, `changes:`, `revise:`, `x.desk.plan-new:`), so 2
  routes never share a key.
- **A page key belongs to 1 payload.** The page keeps each act's key with the payload it sent (a comment's text,
  section and revision; Request changes; a reopen; Stop and revise; Approve; the New plan form). A second tap with the
  same payload sends the same key; a payload that changed after a failed send gets a new key, so the desk never answers
  new words with an older act. After a send, the page clears only the text it sent, never text typed after it.
- **The page's drafts are per ask and generation** (`T5a:0`): a draft answer, why or marks of an older generation is
  never shown or sent after a reopen. A marks save sends the marks the matrix shows (the draft, else the stored marks),
  so a save with no edit keeps them.
- **A 409 loads the view again, and the error stays**: in the plan view after every act (Drop too), and on the Desk
  page after any refused act (a plan answer from Needs you too).

**Scope changes and graphs**

- **A scope change is taken in `approved`, `building` and `verifying`**, and so is a reopen as a scope change (decision
  8 names `approved` and `building`; a reopen in `verifying` is the same case, after the last task ended). A second
  scope change while `revising` is set is refused: Brian approves a new revision first.
- **A scope change may name a task in any state.** A named task becomes `stopped`; its open attempt ends `stopped`; an
  attempt that ended stays as it ended. A named done task cannot be carried after that: naming it means "do it again".
  Every thread of the named task that is still open gets the stop message, for every attempt (a merged attempt's
  thread while its repair runs, too), each with its own stable request id: its agent may still push.
- **A scope change names the approved graph it read** (`graph`, the approved graph version). The page's Stop and revise
  and a reopen that is a scope change must send it, and so must `plan revise` (a late call from an old task session
  never acts on a newer graph). It is checked in the commit before any change, and a newer approved graph gives 409
  "The plan changed since you read it.": a stale tap never stops the tasks of a graph that Brian did not see. A replay
  of a known key returns first, before this check.
- **`Plan.revises` keeps the last 20 scope changes** (`{ key, at, by, why, tasks }`), because `revising` is cleared at
  the next approval and a replay must still find its key.
- **The durable messages are a new task, `x.desk.plan-send`**: the stop to each named task's open thread and to the
  open verification thread, the revision news to the planning session, and Request changes. It is created in the act's
  commit, sends with a request id made from the key and the target, and tries 3 times, 60 seconds apart (counted from
  each failure, by the task clock); after that, 1 event on the plan thread and 1 notice. A closed thread, or one with
  no address, gets no message.
- **Approve is refused while a changed or missing task of the old approved graph runs** ("t3 is delegated (T575):
  wait for its end, or stop it with Stop and revise"). Decision 5 lets unnamed tasks go on; this keeps 2 workers from
  ever doing 1 task. A task that the new graph keeps unchanged is kept instead: it goes on with its open attempt, and
  no second delivery starts (#178 P6). Once the task is done, the next graph can carry it. The scope change's news, the
  planning session's message and the `plan revise` answer name each task that still runs ("Approval waits for t2 (T5)
  unless the new graph keeps t2 unchanged; no second scope change can stop it while this one is in force.", #178 P6).
- **A watch's pass on a task thread with no PR is refused** while its attempt is open and it has no merged PR, no PR
  that is open or not read yet, and no `plan nochange`: the close would make the task ready again, and a second
  delivery would do it again (#178 P4). A fail is never refused.
- **The carry rule is checked in `plan tasks`, in `plan ready`, and again at Approve**, because the old graph can change
  after the draft (a failed round, a stopped task). `carried.why` is 1 to 300 characters on 1 line; the desk sets
  `carried.graph`, and `carried.recheck` when a dep of the task is not carried (#178 P7). At Approve, a carried task
  takes its attempts from the old graph again.
- **An all-carried approval sends only `plan-verify`**, not `plan-approved`: nothing is left to delegate.

**Delivery and verification**

- **An attempt ends `merged` when at least 1 PR of its thread merged and no PR of it is open.** A PR whose state is not
  read yet counts as open.
- **A task thread that closes with no merged PR and no no-change** ends its attempt `stopped`, and the task is ready
  again (waiting when a dep is not done), with 1 event. A done thread with no PR refs gets 1 grace sweep first,
  recorded in optional `attempt.grace` as the later of the sweep and close times; a same-time replay changes nothing.
  A sweep without a GitHub read can set grace but cannot spend it. A read cut short for any repository of the task
  thread cannot spend grace either. The next sweep with a complete read for the thread looks for the PR before it
  resets the task. A PR found then keeps the attempt open
  while it is open or unread. Window attribution includes these grace candidates only for PRs made between start and
  close, and counts them together with open threads; the owner-PR and evidence-only exclusions remain. With no PR
  after grace the stop event says to attach the PR with `desk attach`, or deliver again. An attempt with a closed
  unmerged ref gets no grace. A thread that closed as `failed` keeps its task `delegated` (an unknown outcome).
- **An attached PR repairs the newest stopped attempt** of a ready or waiting task when the PR merges and none is
  open. `desk attach` still only reopens a thread closed as done within 7 days, and records 1 plan-thread event about
  the repair. That event says not to deliver the task again while the PR is open. A repaired close-out task stays
  delegated until a done close strictly after the repair's merge observation. That observation is the later of the
  sweep time and the close time of a thread already closed. Older closed threads remain refused.
- **`after: "closeout"` holds a merged task delegated**, with 1 event `t1 merged: waits for its close-out (T2)`.
  The attempt ends `merged` and keeps the heads; only a done close with `closed.at > attempt.end.at` completes the
  task and releases deps or verification. The merge observation is the later of the sweep time and the close time of
  a thread already closed. A thread already closed at merge, also as done or in the same sweep, stays delegated.
  An earlier or simultaneous done close, or a non-done close, gets 1 recovery event keyed by thread id and
  close time: reopen with `desk watch` and record a pass after the host steps, or recover with `plan revise`. A later
  close gets a new event. The supervisor's `plan drop` also stops delegated close-out tasks and sends the stop to their open threads, without
  rewriting merged attempts. Scope changes can stop them too, and approval still waits while they are delegated.
- **Tasks that become ready reuse the kind `plan-approved`** (its meaning is "delegate the ready tasks now"), with the
  key `plan-tasks:<plan>:v<graph>:<ids>:<attempt count>`. No new kind is needed. While `revising` is set, the line says to wait
  for the new approval. A task that goes back to `waiting` gets only its event.
- **The 1-PR warning is 1 event on the task thread and 1 on the plan thread, once for each ref.** The supervisor's desk
  section shows the events: no digest item. It comes for every task thread that is still open, for every attempt of
  the task, also after the attempt ended; an ended attempt does not change. Its count is the thread's PRs now, so a ref that takes the place of another
  one gets its own warning at the same count.
- **The news keys carry the approved graph's version**: `plan-tasks:<plan>:v<graph>:...` and
  `plan-verify:<plan>:round:v<graph>:<attempt count>` (and the `plan-verifying:` event), so the news of a new graph
  never takes the key of an older one.
- **A repair waits for its deps**: after a failed round, a failed task is `ready` only when all its deps are done, else
  `waiting`; the repair item names only the ready tasks, and Deliver checks each dep too.
- **`plan nochange` refuses a PR that is open or not read yet**, by the same rule as the end of an attempt.
- **`plan nochange` refuses a thread with an open PR**, and finds its replay by state (the attempt ended `no-change`).
- **`Verification.bound` keeps the approval each verification thread checks** (`{ rev, graph, approval }` by thread id,
  set when the verify task starts). `plan verify` from a thread of an older approval is refused ("This check was for an
  older approval."), and such a thread does not block a new check. A scope change still sends the stop to the open
  verification thread.
- **1 verification thread records at most 1 round** (a round keeps its `thread`): each round needs its own delivery,
  so each round passes the delivery's checks. A thread that recorded its round does not block the next delivery.
  `plan verify` also checks the budget itself: after 4 failed rounds since the approval, no round is recorded.
- **The verify brief is short and bounded**: each task's id, title, acceptance lines and its attempts' PR refs with
  heads. Every line counts, the fixed text too, toward 12000 characters for the whole brief, a reserve of 8000 for
  Team's wrapper under the 20000 of a start. A task that does not fit gets 1 short line; when that does not fit either,
  the brief names it by its id only. The no-change reasons and evidence are not in it: `plan read` gives the verification
  session every attempt in full, quoted as data, and never cut. A linked-session start takes at most 20000 characters.
- **The verify delivery goes to the lead, in its home, with no worktree**, and does not check the gate (section 5.2
  gives it its own checks). The failed rounds count from the last approval: a new approval gives a new budget.
- **`plan verify` records `heads` as `owner/name#N@oid`**, and `by` is the lead's id. The 4th failed round since the
  approval sends the failed tasks back to `ready` but asks for no repair: no check could verify it. The desk files the
  budget ask, and the "Close owner/name#N?" ask after a pass, on the verification thread: a plan thread takes no ask
  that is not a plan ask, and the plan thread closes on the pass. The verified close adds 1 event and the journal's 1
  entry, and no `closed` digest item.

**needs-plan and New plan**

- **The label's name is a setting** (`queue.plan`, default `needs-plan`). An issue with the `needs-plan` signal gets the
  plan line, also when it has other signals.
- **`IssueQueue.planSeen` keeps the refs whose plan signal was news**, beside `seen` and `urgentSeen`. A `needs-plan`
  label added to an issue that is queued already is plan news once, with its own key (`issue-plan:<ref>:<at>`); a new
  issue with the label gets 1 item, not 2. When the label goes, its record goes, so a new label is news again.
- **`team_delegate` takes `plan.start.issue`** ("owner/name#N", an issue the queue has): the plan gets `source: "issue"`
  and `issue`, the thread gets `issues`, and the queue item gets the thread.
- **New plan is a conversation route, `plans/new/:conversation`**, bound to a supervisor's conversation. It calls Team's
  optional `startPlan` (Team's API stays `version: 1`), with Pocket's human start: the start is Brian's own. 1 function
  in `team.ts` does every plan start, so the replay and the bind are the same for the tool and the page. A desk that
  does not take a start's source (`planSources`) gets no plan of an issue or of the page: Team refuses it.
- **`Plan.model` keeps the model a plan start named** (the named model, or the lead's allowed profile model), in the
  start's first commit. A start whose session did not bind resumes under its key only with the same lead, title, idea,
  issue, supervisor and model; else "This key started plan T5 for lucilla: start a new plan with a new key." The desk
  checks it in the commit of the resumed open. The page makes a new key when a field of the New plan form changes.
- **`Plan.startKey` is the fingerprint of the start's full payload** (sha256 of the full idea text, the lead, the
  title, the issue, the supervisor and the model), stored in the first commit. A resumed start compares it, so an idea
  that differs only after its first 200 characters is another start. `Plan.idea` stays the short text for the display.
  A plan from before it has no fingerprint, and keeps the check of the stored fields.

**The `needs-plan` label, for after the merge (decision 7).** The bot runs this with Brian's word, in the 29
repositories of the issue queue (`issue-queue.md` section 6). `--force` makes a second run safe; it never deletes a
label.

```sh
for repo in \
  bketelsen/fleet bketelsen/homewiki bketelsen/pi-pocket-team \
  frostyard/apt-publisher frostyard/bootc-debian frostyard/chairlift frostyard/clix \
  frostyard/firn frostyard/first-setup frostyard/flatpak-index frostyard/frostmail \
  frostyard/frostnotes frostyard/frostread frostyard/frostyard-org frostyard/homebrew-tap \
  frostyard/igloo frostyard/intuneme frostyard/lab frostyard/lodge frostyard/nsl \
  frostyard/omarchy-apps frostyard/pilothouse frostyard/porter frostyard/repogen \
  frostyard/snosi frostyard/snowkit frostyard/std frostyard/testsuite frostyard/updex
do
  gh label create needs-plan --repo "$repo" --force --color 5319E7 \
    --description "Brian: plan this first (a plan thread), then work"
done
```

## 17. What PR 3 built, and where it differs

PR 3 is built: `plan consult` and `plan finding`; Team's `startConsult`, which starts each consult under the
supervisor's session; the read-only hook; the bounds, the 60-minute limit and the page's **Stop**; the consults and the
stances on the plan view; and the consults and findings in `plan read`.

Each line below differs from the design above, or settles what it left open, and says why.

**The call and its bounds**

- **The settings are `plans.consults: { running, total }`** in `desk.json`: `running` 1 to 10 (default 3), `total` 1
  to 20 (default 8), and `running` never more than `total`. A bad value gives its default, as `plans.max` does. 20 at
  most keeps every ask under its 20 findings.
- **1 bad agent refuses the whole call**: a duplicate, the lead, a supervisor or a Clerk (by role), no home, or an id
  that is not on the roster. A panel is 1 decision of the planning session, so it starts whole or not at all.
- **`ask` must be a plan ask of this plan**, in any state: a finding on a settled ask still informs a reopen.
- **`Consult.key` is the call's key** (`plan:<task>:<call>`), the same for every consult of 1 call: a replay finds them
  all by it, and adds nothing. **The start key is `x.desk.consult:<plan>:<consult>`**, 1 for each consult. Pocket keeps
  a start's record by source and key, so a replay of a consult that is still `starting` gets the same session back.
- **A thrown start is an unknown outcome**, as PR 1 decided for task threads (section 15): Pocket may have made the
  session, and may have sent its first message. The consult stays `starting`, with the error and 1 event; the hook
  blocks its session, the sweep treats it as in flight, and the gate waits for it. The call does not fail: its reply
  lists each consult's outcome (`k2 (teg): running`, or that its start did not finish and the desk tries it again), so
  1 failure in a panel of 3 leaves the other 2 running.
- **The desk tries a start again, by the same key.** Pocket's start is idempotent for 1 source and 1 key: a known key
  gives the same session and address back, and the first message goes once (its request id comes from the key). A
  second try never makes a second session, and makes 1 only when the first try made none: then it is the consult's
  own. The sweeper's sweep and `desk sync` try the consults of their supervisor; the title and the message are made
  again from the plan, the consult and its ask, and Pocket uses them only when no earlier try made the session or sent
  the message. Each try gives 1 event: a failed try names its number and its error ("start try 2 did not finish"), and
  a try that worked says `runs (start try 2)`.
- **Every rule of a try is checked in the commit that records it** (`consultTryMode`), not only on the sweep's
  snapshot: fewer than 10 tries in all (`CONSULT_START_TRIES`, the first one included), and 60 seconds since the last
  try (`CONSULT_RETRY_MS`, so a slow start is not raced). Only the call's very first try has no spacing rule: the call
  and no try stored yet. A replay of the call after a recorded try waits its 60 seconds as a retry does. A start also
  needs the state `starting`, a plan that drafts, no session, the 60-minute limit, and the hook's entry read seen
  (`available`). So 2 sweeps that picked 1 consult give it 1 try, and a candidate whose limit passes before its commit
  gets none. A set of the start keys that run now, shared by every instance of the module in the process, keeps 2
  tries of 1 consult apart; after a restart they may meet, and then they converge on 1 session, and the bind keeps the
  first one.
- **Every try needs the hook's entry read seen (`available`), a recovery too.** A try can make a new session when no
  earlier try made one, and before its bind only the entry read holds that session: with no commit in the hook's
  `api`, a tool call there would find no bound consult and run, and the "Do nothing" message is an instruction, not a
  guard. After a restart the flag is `unknown` until the hook's first call, so the sweep tries nothing then; the
  consult stays in flight, and its sweeper stays and tries again at a later sweep.
- **A fresh read after the try's commit can still stop the start.** A Stop, a drop or the limit can land between the
  commit and Team's start: the start goes on only while the consult is still `starting` in a plan that drafts (a
  recovery only while its identity is still open). Else Team gets no start, and the try gives the identity back as it
  was before it.
- **`Consult` gains `end` and `start`.** `end` (`{ at, why, by?, text? }`, `why` is `timeout`, `stopped` or `plan`)
  says why a consult ended with no finding; the page, `plan read` and the wake-up read it. `start` holds the last try's
  time (`at`), the number of tries (`tries`), the last error (`error`), and `unresolved`: a try began, so a session may
  exist. The identity is open (`consultUnresolved`) while `unresolved` is set and the desk has no address; the bind
  closes it.
- **A bind after an end keeps the end.** A consult that Brian stopped, or that timed out, while its start ran records
  its session only, and stays blocked.

**Team's start**

- **`startConsult` is a new optional member of Team's API** (it stays `version: 1`). It checks that the source is a
  supervisor's session, and that the agent has role `agent` and a home; it starts with the agent's allowed profile
  model, or with Pocket's own rule when that model is not allowed. It binds the identity after the start returns, as
  every other Team start does: the identity text is in the first message already.
- **The supervisor's plan mode refuses the start**: that is Pocket's rule for a linked start from a session in plan
  mode. The consult stays `starting` with Pocket's words, the desk tries it again, and it fails at 60 minutes if plan
  mode stays on.
- **Team's identity text tells the session to report with `team_message`.** The hook blocks it, and the desk's brief
  says that every tool but `read` and `plan finding` is blocked. The identity text is shared by every Team start, so it
  stays as it is.

**The hook**

- **The hook checks the typed path first.** It reads the desk's state with `snapshot` (Pocket's typed hook API), and a
  session that a consult is bound to is held by that consult's state. This path needs no entry read, so a bound
  consult stays read-only whatever a later pi-durable gives the hook.
- **A failed state read lets the marker decide.** The desk wrote the marker into every bound consult's first message,
  so with a commit the hook reads the marker (cached, or read now): no marker is no consult, and the call runs; a
  marker blocks the call with "Try again in a moment.", so a bound consult never runs free on a read error. A failed
  entry read blocks too, and so does an `api` with no commit: then the hook cannot tell. So an ordinary session is
  blocked only when both reads fail, and the next call reads again.
- **Only the window before the bind reads the first entry, through its `api`'s commit.** Pocket's hook API type has
  only `snapshot`, and no read of entries; pi-durable gives the hook the tool task's runtime, whose commit has
  `tx.scanEntries`. The commit only reads, and changes nothing.
- **An `api` with no commit lets an unbound session run.** The hook runs on every tool call of every session of the
  team: blocking all of them because the read is gone would stop the whole team. The hook then sets a flag in the
  module's instance (`entryRead: "missing"`), and `plan consult` starts no consult while it is set: "This Pocket gives
  the desk hook no entry read, so a consult cannot be held read-only before its bind: no consult starts." So no
  consult can run unheld before its bind.
- **`plan consult` also refuses while the flag is unknown**: the hook has not run in this module instance yet. The
  hook runs before every model-issued call, `plan consult` too, so in a live call the flag is known. Only a replay
  after a restart runs no hook; it is refused, and the consults of that call stay `starting` (their start may have
  begun): the sweep tries them again once the hook has run, or they fail at 60 minutes. No probe is used: the tool's own `api` is not the hook's, so a probe
  there would not tell what the hook can do.
- **A read that fails (the commit is there, and it throws) blocks the call** with "Try the call again in a moment.",
  and keeps nothing.
- **Only the desk's form of the marker counts**: `[plan-consult ` and 32 hex characters, anywhere in the first entry.
  A text that talks about consults (a brief, a doc, Brian's idea) then never blocks a session, and no other form could
  name a consult of the desk.
- **The cache is a map in the module's instance**, by conversation id. A read error, or a session with no `pi.user`
  entry yet, keeps nothing, so the next call reads again. A reload or a restart reads again.
- **An unbound session is touched only with the marker.** There, a running consult's 2 tools pass only in its own
  bound session.
- **`plan read` is blocked in a consult**, and so is every nested call, `read` too: the brief gives the plan file's
  path, and `read` is enough. A consult of a plan that is done or dropped is blocked whatever its own state.

**The finding and the end**

- **The wake-up keys are `finding:<id>` and `consult-end:<id>`**, in the answer wake-up. A finding's key stays in
  `wake.sent` for good. A batch with consult news only starts `[desk] Consult news on plan T560:`; a mixed batch starts
  `[desk] News on plan T560:`; a batch of answers and comments keeps its old words.
- **A consult that times out, or that Brian stops, wakes the planning session** with 1 line. A start that did not
  finish in 60 minutes times out too, and its line says so. A single thrown try does not wake it: the call gave its
  outcome, and the desk tries again.
- **The 60-minute limit runs in the sweep, by the sweep's clock**: the sweeper's task clock, or the time of a page
  sweep or of `desk sync`. It counts from the consult's `at`, so a start that hangs counts too.
- **Stop is `plans/:id/consults/:kid/stop`**, owner only, with no key: a second tap finds the consult stopped and gets
  409, as an answered or failed one does; an unknown consult gets 404.
- **A consult's session never becomes a found thread**, so it never counts toward the cap (section 8: a consult is no
  desk thread). The sweep leaves out 3 kinds: a bound consult's session by its address, in every state, also after its
  end; every session while a consult is `starting`, as it does while a delegation is in flight; and a session whose
  title names a consult that the desk has.
- **The session identity is kept apart from the consult's state.** A Stop, a drop or the limit can end a consult
  whose start threw before the desk had its address. Its identity stays open, and the sweep tries to recover it in
  every state, under the same start key, 60 seconds apart, within the same 10 tries, and with no 60-minute limit for
  the recovery itself. A recovery sends the marker line and "This plan consult ended (<why>) before it started. Do
  nothing, and do not answer." instead of the brief. When Pocket made the session before, it gives it back and sends
  nothing, so only the address comes back; when it made none, the new session gets only that message, and the hook
  blocks every tool there. The desk binds the session and the address, and the consult keeps its end: an ended
  consult never runs.
- **While an identity is open and tries are left, the consult is in flight** for found-thread discovery, in every
  state: the sweep makes no found thread for the supervisor then, as for a delegation in flight. Only the consults of
  the sweep's own supervisor count. The title stays a second guard: Team titles every consult
  `<agent>: consult <plan> <consult>: <plan title>`, and the sweep leaves out a session whose title holds
  `: consult T560 k3:` when plan T560 has consult k3. A linked session's list gives the sweep no session id, so it
  cannot read that session's first message itself.
- **A try that runs keeps the pause, the 10th too.** A try counts at its start, so the count alone would end the pause
  while the last try still runs. The try's commit sets `start.pending`, and its result (the bind, the error, or a
  skipped start) clears it; while it is set, the consult stays in flight. The mark is restart-safe by a time bound
  (`CONSULT_TRY_HOLD_MS`, 10 minutes from the try's `at`): a try whose process died holds the pause no longer. A stored
  mark was chosen over the process-wide set of running keys, because another instance of the module and a sweep after
  a restart see it too. A Pocket start takes seconds, so 10 minutes leaves room.
- **A consult in flight keeps its supervisor's sweeper.** A sweep is the only thing that tries a start again or
  recovers an identity, so a supervisor with a `starting` consult, or an open identity with tries left, or a try that
  runs, keeps its sweeper also with no open thread or watch (a dropped last plan), and `startSweeper` and
  `startMissingSweepers` start one for it (the page's look, and every sweep). The sweeper sleeps its 10 minutes as
  before, so the tries of a recovery come about 10 minutes apart.
- **A known limit, accepted by Brian (T591a, 2026-10-30):** a recovery that is exhausted or expired with no committed binding
  ends the protection from found-thread discovery. Pocket's public API has no lookup of a start key, so the desk then
  has no other way to know the session. Examples: all 10 tries throw after Pocket made the session; the last try runs
  past its 10-minute hold and succeeds later; or Pocket's start succeeds, but the commit of the bind fails or is cut
  off, and no try is left. Such a session can become a found thread when its title is hidden (Pocket gives the title
  only when everyone who sees the supervisor's session sees this one too) or a person changed it, and it then counts
  toward the cap. The hook still blocks every tool of that session: the exception is only about the found thread and
  the cap, and Odrade can close the thread. A session that a person titles like a consult is left out as well.
- **A dropped or verified plan stops its open consults** (`stopped`, `end.why: "plan"`), with 1 event each, and no
  wake-up: the plan wakes no session then.

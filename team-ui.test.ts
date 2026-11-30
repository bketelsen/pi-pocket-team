// The rule on the `ui` tool (Pi Pocket 0.31 Surfaces) in Pi Pocket: a linked task of a team agent must not show a card,
// because the call waits in a session nobody watches and the desk does not see it. Team's hook blocks the call, also from
// a codemode script. A session Brian opens himself, and a linked session with no identity, are not held. On a release
// with no `ui` tool, a fake drop-in gives the tool its name. Pi Pocket's helpers isolate all credentials, sessions, and
// model calls.
import {
    type App,
    cleanUp,
    context,
    lastText,
    loadTools,
    modelTexts,
    newSession,
    openApp,
    owner,
    root,
    say,
    scriptedModel,
    until,
} from "./_pocket/test/helpers.ts";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { join } from "node:path";
import { after, before, test } from "node:test";
import type { ConversationId } from "@earendil-works/pi-durable";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-ai/providers/faux";
import { createHandler } from "./_pocket/src/server/http.ts";
import { Identity, LINKED_UI_BLOCK } from "./team.ts";

/** Pi Pocket 0.31 and later has its own `ui` tool: the test then uses it, and needs no fake. */
const builtInUi = existsSync(
    join(import.meta.dirname, "_pocket", "src", "server", "extensions", "surfaces.ts"),
);

/** What the fake `ui` tool was asked to do, by conversation: only calls that the hook let through get here. */
const FAKE_CALLS = Symbol.for("pi-pocket-team.test.fake-ui");
const fakeCalls = (conversation: ConversationId): number =>
    ((globalThis as unknown as Record<symbol, number[] | undefined>)[FAKE_CALLS] ?? []).filter(
        (each) => each === Number(conversation),
    ).length;

/** A drop-in with 1 tool named `ui`: it records each call, and shows nothing. */
const FAKE_UI = `import { defineExtension, defineTool } from "@earendil-works/pi-durable";
import { Type } from "typebox";

export const pocketApi = 2;

export default function createFakeUi() {
    const shared = globalThis;
    const key = Symbol.for("pi-pocket-team.test.fake-ui");

    return defineExtension({
        name: "fake-ui",
        tools: [
            defineTool({
                name: "ui",
                description: "A fake ui tool for tests.",
                parameters: Type.Object({ action: Type.Optional(Type.String()), title: Type.Optional(Type.String()) }),
                replay: "safe",
                execute: async (_args, api) => {
                    (shared[key] ??= []).push(Number(api.conversationId));

                    return { output: [{ type: "text", text: "fake ui answered" }] };
                },
            }),
        ],
    });
}
`;

const definitions = join(root, "agents");
const repo = join(root, "notes-repo");

process.env.PI_POCKET_TEAM_AGENTS = definitions;
mkdirSync(definitions);
mkdirSync(repo);
writeFileSync(
    join(definitions, "odrade.md"),
    "---\nmodel: faux/faux-2\nrole: supervisor\n---\n# Odrade\nYou are Odrade. Coordinate Brian's team.",
);
writeFileSync(
    join(definitions, "duncan.md"),
    `---\nmodel: faux/faux-2\nrepositories:\n  frostyard/notes: ${repo}\n---\n# Duncan Idaho\nYou are Duncan Idaho.`,
);

/** A `ui` call that shows 1 card: valid for the built-in tool, and for the fake. */
const UI_ARGS = {
    action: "show",
    title: "Pick one",
    components: [{ type: "Text", text: "Pick one" }],
};

const model = scriptedModel((ctx) => {
    const { text, role } = lastText(ctx as never);

    if (role !== "user") {
        return fauxAssistantMessage([fauxText("done")]);
    }

    // The supervisor starts a linked session with Pocket's own `team` tool: Team writes no Identity document for it.
    if (text.includes("LINK-UI") && !text.includes("<linked-session-message>")) {
        return fauxAssistantMessage(
            [fauxToolCall("team", { action: "start", title: "Helper", message: "CALL-UI" })],
            { stopReason: "toolUse" },
        );
    }

    if (text.includes("SCRIPT-UI")) {
        return fauxAssistantMessage(
            [
                fauxToolCall("codemode", {
                    code: `return await tools.ui(${JSON.stringify(UI_ARGS)})`,
                }),
            ],
            { stopReason: "toolUse" },
        );
    }

    if (text.includes("CALL-UI")) {
        return fauxAssistantMessage([fauxToolCall("ui", UI_ARGS)], { stopReason: "toolUse" });
    }

    return fauxAssistantMessage([fauxText(`echo: ${text.slice(0, 40)}`)]);
});

/**
 * Offer `ui` in each session that `app` starts from now on, as if Pi had loaded it: Pi Pocket 0.31 defers its own `ui`
 * tool to tool search, and the scripted Pi of this test calls it at once.
 */
function offerUi(app: App): void {
    const create = app.commands.createSession.bind(app.commands);

    app.commands.createSession = async (...args: Parameters<typeof create>) => {
        const created = await create(...args);

        await loadTools(app, created.id, "ui");

        return created;
    };
}

let app: App;
let server: Server | undefined;
let base = "";
let source: ConversationId;

before(async () => {
    const dropIns = join(root, "data", "extensions");

    mkdirSync(dropIns, { recursive: true });
    cpSync(join(import.meta.dirname, "_tool-time.ts"), join(dropIns, "_tool-time.ts"));
    cpSync(join(import.meta.dirname, "team.ts"), join(dropIns, "team.ts"));
    cpSync(join(import.meta.dirname, "team-web"), join(dropIns, "team-web"), { recursive: true });

    if (!builtInUi) {
        writeFileSync(join(dropIns, "fake-ui.ts"), FAKE_UI);
    }

    app = await openApp(model);
    offerUi(app);
    await app.setExtensionEnabled(owner(app), "team.ts", true);
    // Pocket's own linked-session tool: a linked start with no Identity document.
    await app.setExtensionEnabled(owner(app), "agent-teams.ts", true);
    await app.setExtensionEnabled(owner(app), builtInUi ? "surfaces.ts" : "fake-ui.ts", true);
    server = createServer(
        createHandler({ app, listen: { host: "127.0.0.1", port: 0 }, restart: () => {} }),
    );
    await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/x/team/`;
    source = await newSession(app);

    // The session that starts work carries the supervisor's identity, and a run: a start acts for the person who last
    // asked there.
    assert.equal((await call(`session/${source}/identity`, { agent: "odrade" })).status, 200);
    await say(app, source, "Hello");
});

after(async () => {
    server?.closeAllConnections();
    server?.close();
    await app?.close();
    cleanUp();
});

async function call(path: string, body?: object) {
    const res = await fetch(base + path, {
        method: body ? "POST" : "GET",
        headers: {
            authorization: `Bearer ${app.config.ownerToken}`,
            "x-pocket": "1",
            "content-type": "application/json",
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });

    return { status: res.status, data: await res.json() };
}

const said = async (id: ConversationId) => (await modelTexts(app, id)).join("\n");
/** Whether the model's turn in a session ended: its answer after the tool call is the 1 text "done". */
const settled = async (id: ConversationId) =>
    !app.isBusy(id) &&
    (await modelTexts(app, id)).includes(JSON.stringify([{ type: "text", text: "done" }]));
/** How many `ui` blocks a session's transcript holds. */
const blocks = async (id: ConversationId): Promise<number> =>
    (await said(id)).split("the ui tool is blocked").length - 1;
/** The session offered the tool: a call of a tool that is not offered proves nothing about the hook. */
const offered = async (id: ConversationId) =>
    assert.doesNotMatch(await said(id), /Tool ui is not available/);

/**
 * A linked task of Duncan's, started by the Team route with a first message that calls no tool, then sent `words`. The
 * route admits the first message before it writes the Identity document, and the hook does not hold a session with no
 * identity yet (bketelsen/pi-pocket-team#298): so the `ui` call comes in a later turn, after the route answered and the
 * first turn ended, when the identity is stored.
 */
async function linkedTask(words: string, key: string): Promise<ConversationId> {
    const started = await call(`session/${source}/start`, {
        agent: "duncan",
        repository: "frostyard/notes",
        message: "HELLO",
        key,
    });

    assert.equal(started.status, 200, JSON.stringify(started.data));
    const child = started.data.session as ConversationId;

    assert.equal(
        app.sessions().find((each) => Number(each.id) === Number(child))?.linkedFrom?.id,
        Number(source),
        "a linked session",
    );
    await until(
        async () => !app.isBusy(child) && /echo: /.test(await said(child)),
        "the first turn ended",
        20_000,
    );
    assert.equal(
        (await app.harness.snapshot(Identity, child, context))?.persona?.id,
        "duncan",
        "the identity is stored before the ui call",
    );
    await say(app, child, words);
    await until(() => settled(child), "the linked task settled", 20_000);
    await offered(child);

    return child;
}

test("a team agent's linked task cannot call the ui tool, and is told to use the asks of team_message", async () => {
    const child = await linkedTask("CALL-UI", "linked-ui-0001");

    assert.equal(await blocks(child), 1);
    assert(
        (await said(child)).includes(LINKED_UI_BLOCK),
        "the block names the asks of team_message",
    );

    if (!builtInUi) {
        assert.equal(fakeCalls(child), 0, "the tool did not run");
    }
});

test("a codemode script's ui call in a linked task is blocked too", async () => {
    const child = await linkedTask("SCRIPT-UI", "linked-ui-0002");

    assert.equal(await blocks(child), 1);

    if (!builtInUi) {
        assert.equal(fakeCalls(child), 0, "the tool did not run");
    }
});

test("a Pocket helper that the supervisor starts, with no identity, is not held", async () => {
    // Pocket's own `team` tool starts a linked session with no Identity document and no rule in its message. The hook
    // holds only a session whose own identity is a team agent: the starter's identity is no proof of the session's.
    // This is also the state of a Team start's first turn, before Team writes the identity: the known gap of
    // bketelsen/pi-pocket-team#298, where the rule in the first message is the only guard.
    const before = new Set(app.sessions().map((each) => Number(each.id)));

    await say(app, source, "LINK-UI");
    const child = app
        .sessions()
        .find((each) => !before.has(Number(each.id)) && each.linkedFrom?.id === Number(source))
        ?.id as ConversationId | undefined;

    assert(child !== undefined, "a linked session of the supervisor's session");
    await until(() => settled(child), "the linked session settled", 20_000);
    await offered(child);
    assert.equal(
        await app.harness.snapshot(Identity, child, context),
        undefined,
        "no identity document",
    );
    assert.equal(await blocks(child), 0);

    if (builtInUi) {
        assert.match(await said(child), /Surface s\d+ shown/, "the tool ran");
    } else {
        assert.equal(fakeCalls(child), 1, "the tool ran");
    }
});

test("a session Brian opens himself with an agent's identity may call the ui tool", async () => {
    const own = await newSession(app, repo);

    assert.equal((await call(`session/${own}/identity`, { agent: "duncan" })).status, 200);
    await say(app, own, "CALL-UI");
    await until(() => settled(own), "the session settled", 20_000);
    await offered(own);

    assert.equal(await blocks(own), 0);

    if (builtInUi) {
        assert.match(await said(own), /Surface s\d+ shown/, "the tool ran");
    } else {
        assert.equal(fakeCalls(own), 1, "the tool ran");
    }
});

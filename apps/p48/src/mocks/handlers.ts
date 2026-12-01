import { http, HttpResponse, passthrough } from "msw";

// A fake tiled for development. cm44196-1 has enough scans to page through and
// keeps running new ones; cm44196-2 has a few; other sessions have none (404).
// VITE_USE_LOCAL=true uses a local tiled instead (vite.config.ts).

const USE_LOCAL = import.meta.env.VITE_USE_LOCAL === "true";

const TILED = "/api/data";
const PLANS = ["count", "scan", "grid_scan"];
const EXIT_STATUSES = ["success", "success", "success", "abort", "fail"];
const RUN_SECONDS = 20;
const IDLE_SECONDS = 10;

type Metadata = Record<string, unknown>;
interface Run {
  uid: string;
  metadata: Metadata;
}

function uid(scanId: number) {
  const hex = [1, 2, 3, 4]
    .map((i) => ((scanId * 2654435761 * i) >>> 0).toString(16).padStart(8, "0"))
    .join("");
  return [8, 12, 16, 20].reduceRight(
    (id, at) => `${id.slice(0, at)}-${id.slice(at)}`,
    hex,
  );
}

function makeRun(scanId: number, time: number, finished = true): Run {
  const planName = PLANS[scanId % PLANS.length];
  return {
    uid: uid(scanId),
    metadata: {
      start: {
        uid: uid(scanId),
        scan_id: scanId,
        plan_name: planName,
        time,
        num_points: planName === "count" ? 1 : 10 + (scanId % 5) * 10,
        detectors: ["det"],
        motors: planName === "count" ? [] : ["x"],
      },
      ...(finished && {
        stop: {
          time: time + 60,
          exit_status: EXIT_STATUSES[scanId % EXIT_STATUSES.length],
        },
      }),
    },
  };
}

/** Oldest first */
function makeSession(count: number, firstScanId: number): Run[] {
  const now = Date.now() / 1000;
  return Array.from({ length: count }, (_, i) =>
    makeRun(firstScanId + i, now - (count - i) * 180),
  );
}

const sessions: Record<string, Run[]> = {
  "p48/cm44196/cm44196-1": makeSession(60, 1),
  "p48/cm44196/cm44196-2": makeSession(3, 101),
};
const live = sessions["p48/cm44196/cm44196-1"];

/** The live session's newest scan runs, finishes, then the next one starts */
function advance() {
  const now = Date.now() / 1000;
  const newest = live[live.length - 1];
  const start = newest.metadata.start as Metadata;
  const started = start.time as number;
  if (!newest.metadata.stop && now - started >= RUN_SECONDS) {
    newest.metadata.stop = { time: now, exit_status: "success" };
  } else if (
    newest.metadata.stop &&
    now - started >= RUN_SECONDS + IDLE_SECONDS
  ) {
    live.push(makeRun((start.scan_id as number) + 1, now, false));
  }
}

function lookup(metadata: Metadata, key: string) {
  return key
    .split(".")
    .reduce<unknown>((value, part) => (value as Metadata)?.[part], metadata);
}

/** Applies tiled's filter[<kind>][condition][<name>] query parameters */
function matches(params: URLSearchParams, metadata: Metadata) {
  const conditions = (kind: string, name: string) =>
    params.getAll(`filter[${kind}][condition][${name}]`);
  const eq = conditions("eq", "value");
  const like = conditions("like", "pattern");
  const present = conditions("keypresent", "exists");
  return (
    conditions("eq", "key").every(
      (key, i) => lookup(metadata, key) === JSON.parse(eq[i]),
    ) &&
    conditions("like", "key").every((key, i) =>
      String(lookup(metadata, key)).startsWith(
        JSON.parse(like[i]).replace(/%$/, ""),
      ),
    ) &&
    conditions("keypresent", "key").every(
      (key, i) =>
        (lookup(metadata, key) !== undefined) === (present[i] === "true"),
    )
  );
}

interface Entry {
  id: string;
  structure_family: string;
  specs: string[];
  metadata: Metadata;
}

/** A run holds a primary stream of a detector and a motor */
function runChildren(): Entry[] {
  return [
    {
      id: "primary",
      structure_family: "composite",
      specs: ["BlueskyEventStream"],
      metadata: { descriptors: [] },
    },
  ];
}

function streamChildren(): Entry[] {
  return ["det", "x"].map((id) => ({
    id,
    structure_family: "array",
    specs: [],
    metadata: { dtype: "float64", source: `ca://BL48P-${id.toUpperCase()}` },
  }));
}

/** The children of the node at `path`, newest first */
function children(path: string): Entry[] | undefined {
  if (sessions[path]) {
    return sessions[path]
      .map((run) => ({
        id: run.uid,
        structure_family: "container",
        specs: ["BlueskyRun"],
        metadata: run.metadata,
      }))
      .reverse();
  }
  for (const [sessionPath, runs] of Object.entries(sessions)) {
    if (!path.startsWith(`${sessionPath}/`)) continue;
    const [uid, stream, ...rest] = path
      .slice(sessionPath.length + 1)
      .split("/");
    if (rest.length || !runs.some((run) => run.uid === uid)) return undefined;
    if (!stream) return runChildren();
    if (stream === "primary") return streamChildren();
  }
  return undefined;
}

const notFound = () =>
  HttpResponse.json({ detail: "No such entry" }, { status: 404 });

export const handlers = [
  ...(USE_LOCAL ? [http.all(`${TILED}/*`, () => passthrough())] : []),

  http.get(`${TILED}/search/*`, ({ request, params }) => {
    advance();
    const query = new URL(request.url).searchParams;
    const entries = children(decodeURIComponent(params[0] as string));
    if (!entries) return notFound();
    const matching = entries.filter((entry) => matches(query, entry.metadata));
    const offset = Number(query.get("page[offset]") ?? 0);
    const limit = Number(query.get("page[limit]") ?? 100);
    return HttpResponse.json({
      meta: { count: matching.length },
      data: matching.slice(offset, offset + limit).map((entry) => ({
        id: entry.id,
        attributes: {
          metadata: entry.metadata,
          structure_family: entry.structure_family,
          specs: entry.specs.map((name) => ({ name, version: null })),
        },
      })),
    });
  }),

  // Like the real one, across all of tiled rather than the session's scans
  http.get(`${TILED}/distinct/*`, ({ params }) => {
    if (!sessions[decodeURIComponent(params[0] as string)]) return notFound();
    return HttpResponse.json({
      metadata: {
        "start.plan_name": PLANS.map((value) => ({ value, count: null })),
      },
    });
  }),
];

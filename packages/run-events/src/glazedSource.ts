import { createClient, type Client } from "graphql-ws";
import type { Run, RunEventSource, RunState, TiledRunMetadata } from "./types";

/**
 * The events of a session container this source reads. Every subscription
 * opens with a schema event, which has no sequence; every event after it
 * carries the container's sequence number, which increases by one per change.
 */
export type GlazedEvent =
  | {
      __typename: "ChildCreated" | "ChildMetadataUpdated";
      sequence: number;
      key: string;
      metadata: Record<string, unknown>;
    }
  | { __typename: string; sequence?: number };

export const GLAZED_RUN_EVENTS_OPERATION = "GlazedRunEvents";

/** The subscription to a container's events, replaying from sequence `start` */
export const RUN_EVENTS_QUERY = `
subscription ${GLAZED_RUN_EVENTS_OPERATION}($node: String!, $start: Int) {
  nodeEvents(node: $node, start: $start) {
    __typename
    ... on ChildCreated { sequence key metadata }
    ... on ChildMetadataUpdated { sequence key metadata }
  }
}`;

/**
 * The Tiled container a session's runs are created in. Kept here as the one
 * place to change when the layout does.
 */
export function sessionPath(
  instrument: string,
  instrumentSession: string,
): string {
  // a session cm12345-1 belongs to proposal cm12345
  const proposal = instrumentSession.replace(/-\d+$/, "");
  // Tiled names instruments in lower case, unlike the supergraph (e.g. I08-1)
  return `${instrument.toLowerCase()}/${proposal}/${instrumentSession}`;
}

function isRunMetadata(metadata: unknown): metadata is TiledRunMetadata {
  const start = (metadata as Partial<TiledRunMetadata> | null)?.start;
  return typeof start === "object" && start !== null;
}

function stateOf(metadata: TiledRunMetadata): RunState {
  if (!metadata.stop) return "running";
  return metadata.stop.exit_status === "success" ? "finished" : "failed";
}

/**
 * The run a container event describes, or null if it isn't about a run. A run
 * is a child created with a start document; it ends when a stop document is
 * added to its metadata.
 */
export function toRun(event: GlazedEvent): Run | null {
  if (
    (event.__typename !== "ChildCreated" &&
      event.__typename !== "ChildMetadataUpdated") ||
    !("key" in event) ||
    !isRunMetadata(event.metadata)
  ) {
    return null;
  }
  return {
    id: event.key,
    state: stateOf(event.metadata),
    metadata: event.metadata,
  };
}

/** `path` as a WebSocket URL, relative to the page if it isn't absolute */
export function toWebSocketUrl(
  path: string,
  base = window.location.href,
): string {
  const url = new URL(path, base);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

export interface GlazedSourceOptions {
  /** The session container, e.g. from sessionPath */
  path: string;
  /** Glazed's subscription endpoint (default /api/glazed/subscribe) */
  url?: string;
  /** First wait in ms before resubscribing after the stream drops, doubled per attempt (1000) */
  reconnectDelay?: number;
  /** Longest wait in ms before resubscribing (30000) */
  maxReconnectDelay?: number;
  /** A client to use instead of one made from `url` (for tests) */
  client?: Client;
}

/**
 * A run event source reading Glazed's subscription to a session container's
 * events, the runs being its children.
 *
 * It replays every event Tiled's streaming cache still holds, so runs that
 * started before it connected are seen too. When the stream drops it
 * resubscribes from the sequence after the last it saw, so none is missed
 * (while the cache holds them) and none is seen twice.
 */
export function createGlazedRunEventSource({
  path,
  url = "/api/glazed/subscribe",
  reconnectDelay = 1_000,
  maxReconnectDelay = 30_000,
  client,
}: GlazedSourceOptions): RunEventSource {
  return {
    connect(sink) {
      const ws =
        client ??
        createClient({
          url: () => toWebSocketUrl(url),
          lazy: true,
          // resubscribing is done here, to resume from the last sequence
          retryAttempts: 0,
        });
      /** The last sequence seen */
      let last: number | undefined;
      let attempts = 0;
      let closed = false;
      let unsubscribe: () => void = () => {};
      let timer: ReturnType<typeof setTimeout> | undefined;

      function subscribe() {
        const start = last === undefined ? 1 : last + 1;
        let firstSequence = true;
        let ended = false;
        sink.status("connecting");

        function resubscribe(reason: unknown) {
          // graphql-ws completes the subscription when it's unsubscribed
          if (ended || closed) return;
          ended = true;
          console.warn("Glazed run events dropped, resubscribing:", reason);
          sink.status("error");
          const delay = Math.min(
            reconnectDelay * 2 ** attempts,
            maxReconnectDelay,
          );
          attempts += 1;
          timer = setTimeout(subscribe, delay);
        }

        unsubscribe = ws.subscribe<{ nodeEvents?: GlazedEvent }>(
          { query: RUN_EVENTS_QUERY, variables: { node: path, start } },
          {
            next({ data, errors }) {
              if (errors?.length) return resubscribe(errors);
              const event = data?.nodeEvents;
              if (!event) return;
              // the schema event: the subscription has been accepted
              if (event.__typename.endsWith("Schema")) {
                attempts = 0;
                return sink.status("open");
              }
              // no other event comes to a container, nor would it be asked for
              if (event.sequence === undefined) return;
              // a first sequence below the one asked for means Tiled's sequence
              // restarted, so earlier sequences are no longer duplicates
              const restarted = firstSequence && event.sequence < start;
              firstSequence = false;
              if (!restarted && last !== undefined && event.sequence <= last) {
                return;
              }
              last = event.sequence;
              const run = toRun(event);
              if (run) sink.run(run);
            },
            error: resubscribe,
            complete: () => resubscribe("the stream ended"),
          },
        );
      }

      subscribe();
      return () => {
        closed = true;
        clearTimeout(timer);
        unsubscribe();
        if (!client) void ws.dispose();
      };
    },
  };
}

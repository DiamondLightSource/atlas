/** The parts of a bluesky start document read here; Tiled keeps the rest */
export interface StartDocument {
  uid: string;
  scan_id?: number;
  plan_name?: string;
  instrument?: string;
  instrument_session?: string;
  [key: string]: unknown;
}

/** The parts of a bluesky stop document read here */
export interface StopDocument {
  uid: string;
  exit_status: "success" | "abort" | "fail";
  reason?: string;
  [key: string]: unknown;
}

/** A bluesky run's metadata in Tiled */
export interface TiledRunMetadata {
  start: StartDocument;
  stop?: StopDocument | null;
  [key: string]: unknown;
}

/** Where a run is in its lifecycle */
export type RunState = "running" | "finished" | "failed";

/** A run as last reported by Glazed */
export interface Run {
  /** The run's key in Tiled */
  id: string;
  state: RunState;
  metadata: TiledRunMetadata;
}

/** The state of the connection to Glazed */
export type ConnectionStatus = "idle" | "connecting" | "open" | "error";

/** Where an event source reports to */
export interface RunEventSink {
  /** A run started, or changed state */
  run(run: Run): void;
  /** The connection changed state */
  status(status: ConnectionStatus): void;
}

/**
 * Delivers run lifecycle events: Glazed's subscription, or a fake in tests.
 * Connects on `connect` and disconnects with the function it returns.
 */
export interface RunEventSource {
  connect(sink: RunEventSink): () => void;
}

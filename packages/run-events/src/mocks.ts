import { graphql, type GraphQLSubscription } from "msw/graphql";
import { GLAZED_RUN_EVENTS_OPERATION } from "./glazedSource";
import type { StartDocument, StopDocument, TiledRunMetadata } from "./types";

type ContainerEvent = {
  __typename: "ChildCreated" | "ChildMetadataUpdated";
  sequence: number;
  key: string;
  metadata: TiledRunMetadata;
};

/**
 * A mock of Glazed's subscription to a session container's events, for MSW.
 * Add `handler` to the handlers, then drive runs with the functions returned
 * alongside it. Like Tiled, it opens every subscription with a schema event
 * and replays the events from the sequence asked for.
 */
export function mockGlazedRunEvents(url = "*/api/glazed/subscribe") {
  const subscriptions = new Set<GraphQLSubscription>();
  const subscribed: { node: string; start: number | null }[] = [];
  const events: ContainerEvent[] = [];
  const metadata = new Map<string, TiledRunMetadata>();

  const send = (subscription: GraphQLSubscription, event: object) =>
    subscription.publish({ data: { nodeEvents: event } });

  function publish(typename: ContainerEvent["__typename"], key: string) {
    const event: ContainerEvent = {
      __typename: typename,
      sequence: events.length + 1,
      key,
      metadata: metadata.get(key)!,
    };
    events.push(event);
    subscriptions.forEach(subscription => send(subscription, event));
  }

  const handler = graphql
    .link(url)
    .subscription(GLAZED_RUN_EVENTS_OPERATION, ({ subscription, finalize }) => {
      const { node, start } = subscription.variables as {
        node: string;
        start?: number | null;
      };
      subscribed.push({ node, start: start ?? null });
      subscriptions.add(subscription);
      finalize(() => {
        subscriptions.delete(subscription);
      });
      send(subscription, { __typename: "ContainerSchema" });
      events
        .filter(event => event.sequence >= (start ?? Infinity))
        .forEach(event => send(subscription, event));
    });

  return {
    handler,
    /** The number of clients subscribed */
    subscriberCount: () => subscriptions.size,
    /** The node and start sequence of every subscription so far, in order */
    subscribed: () => [...subscribed],
    /** A run is created with the given start document (its uid the run's key by default) */
    startRun(start: Partial<StartDocument> = {}, key?: string): string {
      const uid = start.uid ?? key ?? crypto.randomUUID();
      const id = key ?? uid;
      metadata.set(id, { start: { ...start, uid } });
      publish("ChildCreated", id);
      return id;
    },
    /** The run's stop document is written */
    stopRun(
      id: string,
      exit_status: StopDocument["exit_status"] = "success",
    ): void {
      const current = metadata.get(id);
      if (!current) throw new Error(`No run ${id} has started`);
      metadata.set(id, {
        ...current,
        stop: { uid: crypto.randomUUID(), exit_status },
      });
      publish("ChildMetadataUpdated", id);
    },
    /** Every subscription is ended by the server, as when Tiled drops it */
    dropSubscriptions(): void {
      subscriptions.forEach(subscription => subscription.complete());
    },
  };
}

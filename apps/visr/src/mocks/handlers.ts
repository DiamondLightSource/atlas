import { http, HttpResponse, graphql } from "msw";
import workflowsResponse from "./workflows-response.json";
import plansResponse from "./plans-response.json";
import { binnedReadback, binnedSetpoint, mapData } from "./mock_data";
import type { ScanEventMessage } from "../hooks/scanEvents";
import instrumentSessionResponse from "./instrumentSessions-response.json";
import {
  calibrationError,
  metadataOf,
  mockRun,
  sendTomographyScan,
  sinogramOf,
  summaryOf,
} from "./tomography";

const fakeTaskId = "7304e8e0-81c6-4978-9a9d-9046ab79ce3c";

export const handlers = [
  // Query handler
  graphql.query("TemplateViewQuery", async () => {
    return HttpResponse.json({
      data: workflowsResponse.data,
    });
  }),

  // Instrument session query handler
  graphql.query("InstrumentSessionQuery", async () => {
    return HttpResponse.json({
      data: instrumentSessionResponse.data,
    });
  }),

  // Mutation handler
  graphql.mutation("submitWorkflowTemplateMutation", async () => {
    return HttpResponse.json({
      data: {
        submitWorkflowTemplate: {
          name: "mockSubmittedName",
        },
      },
    });
  }),

  http.get("/api/blueapi/plans", () => {
    return HttpResponse.json(plansResponse);
  }),

  http.put("/api/blueapi/worker/task", () => {
    return HttpResponse.json({
      task_id: fakeTaskId,
    });
  }),

  http.post("/api/blueapi/tasks", () => {
    return HttpResponse.json({
      task_id: fakeTaskId,
      status: 201,
    });
  }),

  http.put("/api/blueapi/worker/state", () => {
    return HttpResponse.json("IDLE");
  }),

  http.get("/api/blueapi/worker/state", () => {
    return HttpResponse.json("IDLE");
  }),

  http.get("/api/data/binned/:uuid", ({ request }) => {
    const url = new URL(request.url);
    const setPoints = url.searchParams.get("setpoints");
    let data;
    if (String(setPoints).toLowerCase() !== "true") {
      data = binnedSetpoint;
    } else {
      data = binnedReadback;
    }
    return HttpResponse.json(data);
  }),

  http.get("/api/data/map", ({ request }) => {
    const url = new URL(request.url);
    const filepath = url.searchParams.get("filepath");
    const datapath = url.searchParams.get("datapath");
    const snake: boolean = JSON.parse(url.searchParams.get("snake")!);
    console.log("Mock /api/data/map called", { filepath, datapath, snake });
    const data = mapData(snake);
    return HttpResponse.json({ values: data });
  }),

  http.get("/api/data/metadata/*", ({ params }) => {
    return HttpResponse.json(metadataOf(String(params[0])));
  }),

  http.get("/api/data/tomography/summary/*", ({ params }) => {
    const path = String(params[0]);
    if (mockRun(path)?.imageType !== "projection") {
      return HttpResponse.json(
        { detail: `Run '${path}' is not a tomography projections run` },
        { status: 422 },
      );
    }
    return HttpResponse.json(summaryOf(path));
  }),

  http.get("/api/data/tomography/sinogram/*", ({ params, request }) => {
    const path = String(params[0]);
    const url = new URL(request.url);
    const error =
      mockRun(path)?.imageType !== "projection"
        ? `Run '${path}' is not a tomography projections run`
        : calibrationError(path);
    if (error) {
      return HttpResponse.json({ detail: error }, { status: 422 });
    }
    const row = url.searchParams.get("row");
    const size = Number(url.searchParams.get("size") ?? 512);
    const sinogram = sinogramOf(path, row === null ? null : Number(row), size);
    if (!sinogram) {
      return HttpResponse.json(
        { detail: `Run '${path}' has no projections yet` },
        { status: 503, headers: { "Retry-After": "1" } },
      );
    }
    return HttpResponse.json(sinogram);
  }),

  http.get("/api/data/events", async () => {
    const encoder = new TextEncoder();

    // Create a ReadableStream that emits fake scan events
    const stream = new ReadableStream({
      start(controller) {
        const send = (event: ScanEventMessage) => {
          try {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
            );
          } catch {
            /* the page has closed the stream */
          }
        };

        // scan starts
        send({
          uuid: "fake-scan-uuid",
          filepath: "/mock/path/fake.nxs",
          status: "running",
          snake: true,
        });

        // simulate data collection for ~5 seconds
        let counter = 0;
        const interval = setInterval(() => {
          counter++;
          //console.log("Mock event tick", counter);
          if (counter >= 25) {
            clearInterval(interval);
            // Scan stops
            send({
              uuid: "fake-scan-uuid",
              filepath: "/mock/path/fake.nxs",
              status: "finished",
              snake: true,
            });
          }
        }, 200);

        // then a tomography scan, and one without darks, whose projections
        // Tiled can't correct (422)
        const ends = sendTomographyScan(send, 6000);
        sendTomographyScan(send, ends + 8000, false);
      },
    });

    return new HttpResponse(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  }),
];

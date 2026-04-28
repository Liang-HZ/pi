import { z } from "zod";

export const ReplayEventSchema = z.discriminatedUnion("type", [
  z.object({
    ts: z.number().int().nonnegative(),
    type: z.literal("text"),
    payload: z.object({ delta: z.string() }),
  }),
  z.object({
    ts: z.number().int().nonnegative(),
    type: z.literal("tool_call"),
    payload: z.object({
      id: z.string(),
      name: z.string(),
      args: z.record(z.string(), z.unknown()),
    }),
  }),
  z.object({
    ts: z.number().int().nonnegative(),
    type: z.literal("tool_result"),
    payload: z.object({
      id: z.string(),
      result: z.unknown(),
    }),
  }),
  z.object({
    ts: z.number().int().nonnegative(),
    type: z.literal("thinking"),
    payload: z.object({ delta: z.string() }),
  }),
  z.object({
    ts: z.number().int().nonnegative(),
    type: z.literal("usage"),
    payload: z.object({
      tokens_in: z.number().int().optional(),
      tokens_out: z.number().int().optional(),
      total: z.number().int().optional(),
    }),
  }),
  z.object({
    ts: z.number().int().nonnegative(),
    type: z.literal("stop"),
    payload: z.object({ reason: z.string() }),
  }),
]);

export type ReplayEvent = z.infer<typeof ReplayEventSchema>;
export type ReplayEventType = ReplayEvent["type"];

export const ReplayAnnotationSchema = z.object({
  ts: z.number().int().nonnegative(),
  anchor: z.string().optional(),
  text: z.string(),
});
export type ReplayAnnotation = z.infer<typeof ReplayAnnotationSchema>;

export const ReplaySummarySchema = z.object({
  tokens_in: z.number().int().optional(),
  tokens_out: z.number().int().optional(),
  tool_calls: z.number().int().optional(),
});
export type ReplaySummary = z.infer<typeof ReplaySummarySchema>;

export const ReplayDataSchema = z.object({
  name: z.string(),
  model: z.string().optional(),
  duration_ms: z.number().int().positive(),
  events: z.array(ReplayEventSchema),
  annotations: z.array(ReplayAnnotationSchema).default([]),
  summary: ReplaySummarySchema.optional(),
});
export type ReplayData = z.infer<typeof ReplayDataSchema>;

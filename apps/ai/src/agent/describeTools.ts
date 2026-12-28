import { z } from "zod";
import type { Tool } from "./Tool.js";

type JsonSchema = {
  type?: string;
  enum?: string[];
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
};

// One line for each tool, such as: move_event(name, date: YYYY-MM-DD, start: HH:MM) - Moves an event...
// The full JSON schemas say the same in three times as many tokens, and a small model reads slowly.
export function describeTools(tools: Tool[]) {
  return tools.map(({ name, input, description }) => {
    const schema = z.toJSONSchema(input, { io: "input" }) as JsonSchema;
    return `${name}(${describeFields(schema)}) - ${description}`;
  }).join("\n");
}

function describeFields({ properties = {}, required = [] }: JsonSchema): string {
  return Object.entries(properties)
    .map(([name, field]) => {
      const details = describeField(field);
      return `${name}${required.includes(name) ? "" : "?"}${details && `: ${details}`}`;
    })
    .join(", ");
}

function describeField({ type, enum: choices, items, description }: JsonSchema): string {
  if (choices) return choices.join("|") + (description ? ` (${description})` : "");
  if (type === "array" && items) return `list of ${items.properties ? `{${describeFields(items)}}` : describeField(items)}`;
  return description ?? (type === "integer" ? "number" : "");
}

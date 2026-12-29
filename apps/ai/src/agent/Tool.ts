import type { z } from "zod";

// A function the model may ask us to run. The model sees the name, the description and the input shape.
export type Tool = {
  name: string;
  description: string;
  input: z.ZodType;
  run(input: unknown): Promise<unknown>;
};

// A mistake the model can correct, such as a time in the past. The model gets the message as the result.
export class ToolError extends Error {
  override name = "ToolError";
}

// Checks the model's input before the tool runs, like any other input we don't trust.
export function defineTool<Input>(tool: {
  name: string;
  description: string;
  input: z.ZodType<Input>;
  run(input: Input): Promise<unknown>;
}): Tool {
  return {
    ...tool,
    async run(input) {
      const checked = tool.input.safeParse(input);
      if (!checked.success) {
        const problems = checked.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`);
        throw new ToolError(`Wrong input. ${problems.join("; ")}`);
      }
      return tool.run(checked.data);
    },
  };
}

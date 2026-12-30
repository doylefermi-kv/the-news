import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

const need = (k: string) => process.env[k] || (() => { throw new Error(`${k} is not set (see README)`); })();

let client: Anthropic | undefined;
export const usage = { calls: 0, input: 0, output: 0 };

/** One schema-bound request. Retries once when the reply is cut off or doesn't match the schema. */
export async function ask<T extends z.ZodType>(name: string, schema: T, system: string, prompt: string): Promise<z.infer<T>> {
  client ??= new Anthropic({ baseURL: need("LLM_API_BASE"), apiKey: need("LLM_API_KEY"), timeout: 300_000, maxRetries: 3 });
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const started = Date.now();
    try {
      const r = await client.messages.parse({
        model: process.env.LLM_MODEL || "sonnet",
        max_tokens: 16_000,
        system,
        messages: [{ role: "user", content: prompt }],
        output_config: { format: zodOutputFormat(schema) },
      });
      usage.calls++; usage.input += r.usage.input_tokens; usage.output += r.usage.output_tokens;
      if (r.stop_reason !== "end_turn" || r.parsed_output == null) throw new Error(`no usable output (${r.stop_reason})`);
      console.log(`  ${name}: ${((Date.now() - started) / 1000).toFixed(0)}s, ${r.usage.input_tokens} in / ${r.usage.output_tokens} out`);
      return schema.parse(r.parsed_output) as z.infer<T>;
    } catch (e) {
      // Bad credentials or a bad request won't improve on a second try.
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.BadRequestError) throw e;
      last = e;
      console.warn(`  ! ${name}, attempt ${attempt + 1}: ${(e as Error).message}`);
    }
  }
  throw new Error(`${name} failed`, { cause: last });
}

import { writeFileSync } from "fs";
import { promptOptions } from "../src/prompt-options";
import { openuiLibrary } from "../src/library";

const library = openuiLibrary as typeof openuiLibrary & {
  prompt: (options: typeof promptOptions) => string;
};

const prompt = library.prompt(promptOptions);
const text = typeof prompt === "string" ? prompt : JSON.stringify(prompt, null, 2);
const body = text.endsWith("\n") ? text : `${text}\n`;
const out = process.env.OPENUI_PROMPT_OUT;
if (!out) {
  throw new Error("缺少 OPENUI_PROMPT_OUT");
}
writeFileSync(out, body);
console.log(`system-prompt.md ${body.length} chars`);

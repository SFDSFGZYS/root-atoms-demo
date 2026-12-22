import { AppError } from "@/lib/contracts/errors";

export interface JsonFieldStream {
  readonly value: string;
  push(delta: string): string;
}

function isWhitespace(char: string): boolean {
  return char === " " || char === "\n" || char === "\r" || char === "\t";
}

function decodePartialString(raw: string, start: number): string {
  let result = "";

  for (let index = start; index < raw.length; index += 1) {
    const char = raw[index];

    if (char === '"') {
      break;
    }

    if (char !== "\\") {
      result += char;
      continue;
    }

    const next = raw[index + 1];

    if (next === undefined) {
      break;
    }

    const simpleEscapes: Record<string, string> = {
      '"': '"',
      "\\": "\\",
      "/": "/",
      b: "\b",
      f: "\f",
      n: "\n",
      r: "\r",
      t: "\t",
    };

    if (next in simpleEscapes) {
      result += simpleEscapes[next];
      index += 1;
      continue;
    }

    if (next !== "u") {
      index += 1;
      continue;
    }

    const hex = raw.slice(index + 2, index + 6);

    if (hex.length < 4 || !/^[0-9a-fA-F]{4}$/.test(hex)) {
      break;
    }

    const codeUnit = Number.parseInt(hex, 16);
    index += 5;

    if (codeUnit >= 0xd800 && codeUnit <= 0xdbff) {
      const lowHex = raw.slice(index + 3, index + 7);

      if (
        raw[index + 1] !== "\\" ||
        raw[index + 2] !== "u" ||
        lowHex.length < 4 ||
        !/^[0-9a-fA-F]{4}$/.test(lowHex)
      ) {
        break;
      }

      const lowUnit = Number.parseInt(lowHex, 16);

      if (lowUnit < 0xdc00 || lowUnit > 0xdfff) {
        break;
      }

      result += String.fromCharCode(codeUnit, lowUnit);
      index += 6;
      continue;
    }

    result += String.fromCharCode(codeUnit);
  }

  return result;
}

function extractPartialStringField(raw: string, field: string): string {
  let depth = 0;
  let inString = false;
  let escape = false;
  let stringStart = -1;
  let keyCandidate = false;
  let previousNonWhitespace = "";

  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index];

    if (inString) {
      if (escape) {
        escape = false;
        continue;
      }

      if (char === "\\") {
        escape = true;
        continue;
      }

      if (char !== '"') {
        continue;
      }

      inString = false;

      if (keyCandidate && depth === 1) {
        const keyRaw = raw.slice(stringStart, index);
        let key = "";

        try {
          key = JSON.parse(`"${keyRaw}"`) as string;
        } catch {
          key = keyRaw;
        }

        if (key === field) {
          let cursor = index + 1;

          while (cursor < raw.length && isWhitespace(raw[cursor])) {
            cursor += 1;
          }

          if (raw[cursor] !== ":") {
            return "";
          }

          cursor += 1;

          while (cursor < raw.length && isWhitespace(raw[cursor])) {
            cursor += 1;
          }

          if (raw[cursor] !== '"') {
            return "";
          }

          return decodePartialString(raw, cursor + 1);
        }
      }

      previousNonWhitespace = '"';
      continue;
    }

    if (char === '"') {
      inString = true;
      escape = false;
      stringStart = index + 1;
      keyCandidate =
        depth === 1 &&
        (previousNonWhitespace === "{" || previousNonWhitespace === ",");
      continue;
    }

    if (char === "{" || char === "[") {
      depth += 1;
      previousNonWhitespace = char;
      continue;
    }

    if (char === "}" || char === "]") {
      depth -= 1;
      previousNonWhitespace = char;
      continue;
    }

    if (!isWhitespace(char)) {
      previousNonWhitespace = char;
    }
  }

  return "";
}

export function createJsonFieldStream(field: string): JsonFieldStream {
  let raw = "";
  let emitted = "";

  return {
    get value() {
      return emitted;
    },

    push(delta: string) {
      raw += delta;
      const current = extractPartialStringField(raw, field);

      if (!current || current.length <= emitted.length) {
        return "";
      }

      const addition = current.slice(emitted.length);
      emitted = current;
      return addition;
    },
  };
}

export function parseJsonText(text: string): unknown {
  const trimmed = text.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  try {
    return JSON.parse(unfenced);
  } catch {
    // 兼容模型在 JSON 前后附加说明文字的情况。
    const start = unfenced.indexOf("{");
    const end = unfenced.lastIndexOf("}");

    if (start !== -1 && end > start) {
      try {
        return JSON.parse(unfenced.slice(start, end + 1));
      } catch {
        // 继续抛出统一错误。
      }
    }
    throw new AppError("INVALID_MODEL_OUTPUT", "模型没有返回合法 JSON", 502);
  }
}







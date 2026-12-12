export interface Printed {
  type: string;
  value: string | boolean | bigint | Printed[];
}

export function parseQEval(text: string): Printed[] {
  const out: Printed[] = [];
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "") {
      continue;
    }
    const parser = new Parser(trimmed);
    out.push(parser.parseTyped());
    parser.end();
  }
  return out;
}

class Parser {
  private i = 0;
  private readonly s: string;

  constructor(s: string) {
    this.s = s;
  }

  end(): void {
    if (this.i !== this.s.length) {
      throw new Error(`qeval: trailing input at ${this.i}`);
    }
  }

  parseTyped(): Printed {
    this.expect("(");
    const value = this.parseValue();
    this.expect(" ");
    const type = this.readType();
    this.expect(")");
    return { type, value };
  }

  private parseValue(): Printed["value"] {
    const c = this.peek();
    if (c === '"') {
      return this.parseQuote();
    }
    if (this.s.startsWith("struct{", this.i)) {
      return this.parseStruct();
    }
    if (this.s.startsWith("true", this.i) && this.boundary(this.i + 4)) {
      this.i += 4;
      return true;
    }
    if (this.s.startsWith("false", this.i) && this.boundary(this.i + 5)) {
      this.i += 5;
      return false;
    }
    if (c === "-" || (c !== undefined && c >= "0" && c <= "9")) {
      return this.parseInt();
    }
    if (c === " " || c === ")") {
      return "";
    }
    throw new Error(`qeval: bad value at ${this.i}`);
  }

  private parseStruct(): Printed[] {
    this.i += "struct{".length;
    const fields: Printed[] = [];
    if (this.peek() === "}") {
      this.i += 1;
      return fields;
    }
    for (;;) {
      fields.push(this.parseTyped());
      if (this.peek() === ",") {
        this.i += 1;
        continue;
      }
      this.expect("}");
      return fields;
    }
  }

  private parseInt(): bigint {
    const start = this.i;
    if (this.peek() === "-") {
      this.i += 1;
    }
    const digits = this.i;
    while (this.peek() !== undefined && this.peek()! >= "0" && this.peek()! <= "9") {
      this.i += 1;
    }
    if (this.i === digits) {
      throw new Error("qeval: bad int");
    }
    return BigInt(this.s.slice(start, this.i));
  }

  private parseQuote(): string {
    this.expect('"');
    let out = "";
    while (this.i < this.s.length) {
      const c = this.s[this.i]!;
      if (c === '"') {
        this.i += 1;
        return out;
      }
      if (c === "\\") {
        const esc = this.s[this.i + 1];
        if (esc === undefined) {
          throw new Error("qeval: bad string");
        }
        this.i += 2;
        switch (esc) {
          case "n":
            out += "\n";
            break;
          case "r":
            out += "\r";
            break;
          case "t":
            out += "\t";
            break;
          case "\\":
          case '"':
            out += esc;
            break;
          case "x": {
            const hex = this.s.slice(this.i, this.i + 2);
            if (!/^[0-9a-fA-F]{2}$/.test(hex)) {
              throw new Error("qeval: bad string");
            }
            out += String.fromCharCode(Number.parseInt(hex, 16));
            this.i += 2;
            break;
          }
          case "u": {
            const hex = this.s.slice(this.i, this.i + 4);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
              throw new Error("qeval: bad string");
            }
            out += String.fromCharCode(Number.parseInt(hex, 16));
            this.i += 4;
            break;
          }
          default:
            throw new Error("qeval: bad string");
        }
        continue;
      }
      out += c;
      this.i += 1;
    }
    throw new Error("qeval: bad string");
  }

  private readType(): string {
    const start = this.i;
    let depth = 0;
    while (this.i < this.s.length) {
      const c = this.s[this.i]!;
      if (c === "(") {
        depth += 1;
      } else if (c === ")") {
        if (depth === 0) {
          return this.s.slice(start, this.i);
        }
        depth -= 1;
      }
      this.i += 1;
    }
    throw new Error("qeval: bad type");
  }

  private boundary(at: number): boolean {
    const c = this.s[at];
    return c === undefined || c === " " || c === ")" || c === "," || c === "}";
  }

  private peek(): string | undefined {
    return this.s[this.i];
  }

  private expect(token: string): void {
    if (!this.s.startsWith(token, this.i)) {
      throw new Error(`qeval: expected ${JSON.stringify(token)} at ${this.i}`);
    }
    this.i += token.length;
  }
}

export function asString(printed: Printed): string {
  if (typeof printed.value !== "string") {
    throw new Error("qeval: expected string");
  }
  return printed.value;
}

export function asBool(printed: Printed): boolean {
  if (typeof printed.value !== "boolean") {
    throw new Error("qeval: expected bool");
  }
  return printed.value;
}

export function asBigInt(printed: Printed): bigint {
  if (typeof printed.value !== "bigint") {
    throw new Error("qeval: expected int");
  }
  return printed.value;
}

export function asFields(printed: Printed): Printed[] {
  if (!Array.isArray(printed.value)) {
    throw new Error("qeval: expected struct");
  }
  return printed.value;
}

import type {
  BaseNodeWithoutComments,
  SimpleLiteral,
  TemplateLiteral,
} from "estree";
import type { Parser, ParserOptions, Plugin } from "prettier";
import util from "util";

interface BaseNode extends BaseNodeWithoutComments {
  // these properties aren't included in the "default" estree AST Node spec
  // https://github.com/babel/babel/blob/main/packages/babel-parser/ast/spec.md
  value?: unknown;
  start?: number;
  end?: number;
  range?: [number, number];
}

// JSX-specific AST node interfaces -- babel usually requires the "JSX" plugin
// to have these nodes and its properties included in the AST after parsing but Prettier handles this internally
// with its parsers (I think)
interface JSXIdentifier extends BaseNode {
  type: "JSXIdentifier";
  name: string;
}

interface StringLiteral extends BaseNode {
  type: "StringLiteral";
  value: string;
}

interface JSXExpressionContainer extends BaseNode {
  type: "JSXExpressionContainer";
  expression: TemplateLiteral | SimpleLiteral | BaseNode;
}

interface JSXAttribute extends BaseNode {
  type: "JSXAttribute";
  name: JSXIdentifier | { name?: string; value?: string };
  // value: SimpleLiteral | StringLiteral | JSXExpressionContainer | null;
  value: JSXAttributeValue | null;
}

type JSXAttributeValue = SimpleLiteral | StringLiteral | JSXExpressionContainer;

let babelParser: Parser | undefined;
let typescriptParser: Parser | undefined;

/**
 * Options for the tailwind-wrap plugin
 */
export const options = {
  tailwindWrapWidth: {
    type: "int" as const,
    category: "Format" as const,
    default: 60,
    description:
      "Maximum width of className value before wrapping to multiple lines",
  },
  tailwindWrapIndent: {
    type: "int" as const,
    category: "Format" as const,
    default: 2,
    description: "Number of spaces to indent wrapped class lines",
  },
};

interface TailwindWrapOptions extends ParserOptions {
  tailwindWrapWidth?: number;
  tailwindWrapIndent?: number;
}

/**
 * Wrap classes into multiple lines based on width
 */
function wrapClasses(
  classString: string,
  maxWidth: number,
  indent: string,
): string {
  const classes = classString.trim().split(/\s+/);
  if (classes.length === 0) return classString;

  const lines: string[] = [""];
  let currentLine = "";

  for (const cls of classes) {
    if (currentLine === "") {
      currentLine = cls;
    } else if (currentLine.length + 1 + cls.length <= maxWidth) {
      currentLine += " " + cls;
    } else {
      lines.push(currentLine);
      currentLine = cls;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }

  // If only one line, no wrapping needed
  if (lines.length === 1) {
    return lines[0];
  }

  // Join with newlines and indentation
  return lines.join("\n" + indent);
}

/**
 * Calculate the indentation for wrapped lines based on the node's location
 */
function getIndent(
  node: BaseNode,
  _baseIndent: number,
  additionalSpaces: number,
) {
  // Try to get the column position of the className attribute
  const startColumn = node.loc?.start?.column ?? 0;
  // Add base indent + additional spaces for the attribute value
  return " ".repeat(startColumn + additionalSpaces);
}

/**
 * Check if a node is a className or class attribute
 */
function isClassNameAttribute(node: BaseNode): node is JSXAttribute {
  if (node.type !== "JSXAttribute") return false;
  const jsxNode = node as JSXAttribute;
  const name =
    (jsxNode.name as JSXIdentifier)?.name ??
    // todo: fix this? remove this typing?
    (jsxNode.name as { value?: string })?.value;
  return name === "className" || name === "class";
}

/**
 * Transform a StringLiteral to a TemplateLiteral with wrapped classes
 */
function transformStringToTemplateLiteral(
  node: JSXAttribute,
  wrappedValue: string,
) {
  // Convert the StringLiteral to a JSXExpressionContainer with TemplateLiteral
  const templateLiteral: TemplateLiteral = {
    type: "TemplateLiteral",
    quasis: [
      {
        type: "TemplateElement",
        value: {
          raw: wrappedValue,
          cooked: wrappedValue,
        },
        tail: true,
      },
    ],
    expressions: [],
  };

  // Replace the value with a JSXExpressionContainer
  const container: JSXExpressionContainer = {
    type: "JSXExpressionContainer",
    expression: templateLiteral,
  };
  node.value = container;
}

/**
 * Transform template literal content with wrapped classes
 */
function transformTemplateLiteral(
  templateLiteral: TemplateLiteral,
  maxWidth: number,
  indent: string,
): void {
  // Only handle simple template literals with no expressions
  if (templateLiteral.expressions.length > 0) return;
  if (templateLiteral.quasis.length !== 1) return;

  const quasi = templateLiteral.quasis[0];
  const originalValue = quasi.value.cooked ?? quasi.value.raw;
  const wrappedValue = wrapClasses(originalValue, maxWidth, indent);

  if (wrappedValue !== originalValue) {
    quasi.value.raw = wrappedValue;
    quasi.value.cooked = wrappedValue;
  }
}

/**
 * Recursively traverse the AST and transform className attributes
 */
function traverse(
  node: unknown,
  options: TailwindWrapOptions,
  visit: (node: BaseNode, options: TailwindWrapOptions) => void,
): void {
  if (!node || typeof node !== "object") return;

  visit(node as BaseNode, options);

  for (const key of Object.keys(node)) {
    const child = (node as Record<string, unknown>)[key];
    if (Array.isArray(child)) {
      for (const item of child) {
        traverse(item, options, visit);
      }
    } else if (child && typeof child === "object") {
      traverse(child, options, visit);
    }
  }
}

function visitNode(node: BaseNode, options: TailwindWrapOptions): void {
  if (!isClassNameAttribute(node)) return;

  const maxWidth = options.tailwindWrapWidth ?? 60;
  const indentSpaces = options.tailwindWrapIndent ?? 2;

  const indent = getIndent(node, 0, indentSpaces);

  const value = node.value;

  if (!value) return;

  // Handle string literals: className="..."
  if (value.type === "Literal" || value.type === "StringLiteral") {
    const literalValue = value as StringLiteral;
    const classString = literalValue.value;
    if (typeof classString !== "string") return;

    // Check if wrapping is needed
    if (classString.length <= maxWidth) return;

    const wrappedValue = wrapClasses(classString, maxWidth, indent);
    // Always wrap the JSX closing container so that it stays at the starting column of the className attribute
    const wrappedValueWithWrappedJSXClosingContainer =
      wrappedValue + `\n${getIndent(node, 0, 0)}`;

    // Only transform if wrapping actually occurred
    if (wrappedValueWithWrappedJSXClosingContainer.includes("\n")) {
      transformStringToTemplateLiteral(
        node,
        wrappedValueWithWrappedJSXClosingContainer,
      );
    }
  }

  // Handle JSX expression containers: className={...}
  if (value.type === "JSXExpressionContainer") {
    const container = value as JSXExpressionContainer;
    const expr = container.expression;

    // Handle template literals: className={`...`}
    if (expr.type === "TemplateLiteral") {
      transformTemplateLiteral(expr as TemplateLiteral, maxWidth, indent);
    }

    // Handle string literals in expressions: className={"..."}
    if (expr.type === "StringLiteral") {
      const literalExpr = expr as SimpleLiteral;
      const classString = literalExpr.value;
      if (typeof classString !== "string") return;

      if (classString.length <= maxWidth) return;

      const wrappedValue = wrapClasses(classString, maxWidth, indent);
      const wrappedValueWithWrappedJSXClosingContainer =
        wrappedValue + `\n${getIndent(node, 0, 0)}`;

      if (wrappedValueWithWrappedJSXClosingContainer.includes("\n")) {
        const newTemplateLiteral: TemplateLiteral = {
          type: "TemplateLiteral",
          quasis: [
            {
              type: "TemplateElement",
              value: {
                raw: wrappedValueWithWrappedJSXClosingContainer,
                cooked: wrappedValueWithWrappedJSXClosingContainer,
              },
              tail: true,
            },
          ],
          expressions: [],
        };
        container.expression = newTemplateLiteral;
      }
    }
  }
}

function transformAst(ast: unknown, options: TailwindWrapOptions): void {
  traverse(ast, options, visitNode);
}

/**
 * Initialize parsers by loading Prettier's built-in parsers
 */
async function initParsers(): Promise<void> {
  if (!babelParser || !typescriptParser) {
    try {
      const babel = await import("prettier/plugins/babel");
      const typescript = await import("prettier/plugins/typescript");
      babelParser = babel.default?.parsers?.babel ?? babel.parsers?.babel;
      typescriptParser =
        typescript.default?.parsers?.typescript ??
        typescript.parsers?.typescript;
    } catch (e) {
      console.error("Failed to load Prettier parsers:", e);
    }
  }
}

/**
 * Prettier plugin that wraps long Tailwind CSS class lists in JSX `className`/`class` attributes.
 *
 * The plugin augments Prettier’s Babel and TypeScript parsers to traverse the AST and
 * reformat long class strings by inserting line breaks and indentation when the
 * configured width is exceeded. It supports:
 * - String literals: `className="..."`
 * - JSX expression containers: `className={"..."}` and `className={`...`}`
 *
 * Options:
 * - `tailwindWrapWidth`: Maximum line length before wrapping (default: 60).
 * - `tailwindWrapIndent`: Indentation spaces for wrapped lines (default: 2).
 */
const plugin: Plugin = {
  options,
  parsers: {
    babel: {
      async parse(text: string, options: TailwindWrapOptions) {
        await initParsers();
        if (!babelParser) {
          throw new Error("Babel parser not available");
        }
        const ast = await babelParser.parse(text, options);
        // console.log("AST(Babel):", JSON.stringify(ast, null, 2));
        // console.log(
        //   "AST(PRE): ",
        //   util.inspect(ast, { depth: null, colors: true }),
        // );
        transformAst(ast, options);
        return ast;
      },
      astFormat: "estree",
      locStart: (node: BaseNode) => node.start ?? node.range?.[0] ?? 0,
      locEnd: (node: BaseNode) => node.end ?? node.range?.[1] ?? 0,
    },
    typescript: {
      async parse(text: string, options: TailwindWrapOptions) {
        await initParsers();
        if (!typescriptParser) {
          throw new Error("TypeScript parser not available");
        }
        const ast = await typescriptParser.parse(text, options);
        // console.log("TS AST: ", JSON.stringify(ast, null, 2));
        transformAst(ast, options);
        return ast;
      },
      astFormat: "estree",
      locStart: (node: BaseNode) => node.start ?? node.range?.[0] ?? 0,
      locEnd: (node: BaseNode) => node.end ?? node.range?.[1] ?? 0,
    },
  },
};

export const parsers = plugin.parsers;
export default plugin;

import { describe, it, expect } from "vitest";
import * as prettier from "prettier";
import plugin from "../src/index";

describe("prettier-plugin-tailwind-wrap", () => {
  it("should wrap long class names but always keep first line empty", async () => {
    const input = `<div className="flex items-center justify-between p-4 bg-white rounded-lg shadow-md hover:shadow-lg transition-all duration-200" />`;

    const result = await prettier.format(input, {
      parser: "babel",
      plugins: [plugin],
      tailwindWrapWidth: 60,
    } as any);

    expect(result.trim()).toSatisfy((output: string) => {
      const lines = output.split("\n");
      return (
        lines.length > 2 && // More than 2 lines (first line empty + at least one class line)
        lines[0].includes("className={`") && // First line has opening
        lines[lines.length - 1].includes("`}") // Last line has closing
      );
    }, "Output should be wrapped into a template literal with first line empty");
  });

  it("should not wrap short class names", async () => {
    const input = `<div className="flex items-center" />`;

    const result = await prettier.format(input, {
      parser: "babel",
      plugins: [plugin],
      tailwindWrapWidth: 60,
    } as any);

    expect(result.trim()).toBe(`<div className="flex items-center" />;`);
  });

  it("should wrap long class names to template literal", async () => {
    const input = `<div className="flex items-center justify-between p-4 bg-white rounded-lg shadow-md hover:shadow-lg transition-all duration-200" />`;

    const result = await prettier.format(input, {
      parser: "babel",
      plugins: [plugin],
      tailwindWrapWidth: 40,
    } as any);

    // Should be converted to template literal with newlines
    expect(result).toContain("{`");
    expect(result).toContain("`}");
  });

  it("should handle existing template literals", async () => {
    const input = `<div className={\`flex items-center justify-between p-4 bg-white rounded-lg shadow-md hover:shadow-lg\`} />`;

    const result = await prettier.format(input, {
      parser: "babel",
      plugins: [plugin],
      tailwindWrapWidth: 40,
    } as any);

    expect(result).toContain("{`");
  });

  it("should work with TypeScript parser", async () => {
    const input = `const Component: React.FC = () => <div className="flex items-center justify-between p-4 bg-white rounded-lg shadow-md hover:shadow-lg" />;`;

    const result = await prettier.format(input, {
      parser: "typescript",
      plugins: [plugin],
      tailwindWrapWidth: 40,
    } as any);

    expect(result).toContain("{`");
  });

  it("should handle class attribute (for compatibility)", async () => {
    const input = `<div class="flex items-center justify-between p-4 bg-white rounded-lg shadow-md hover:shadow-lg transition-all" />`;

    const result = await prettier.format(input, {
      parser: "babel",
      plugins: [plugin],
      tailwindWrapWidth: 40,
    } as any);

    expect(result).toContain("{`");
  });

  it("should respect custom wrap width", async () => {
    const input = `<div className="flex items-center justify-between" />`;

    // With width 80, should not wrap
    const result80 = await prettier.format(input, {
      parser: "babel",
      plugins: [plugin],
      tailwindWrapWidth: 80,
    } as any);

    expect(result80).not.toContain("{`");

    // With width 20, should wrap
    const result20 = await prettier.format(input, {
      parser: "babel",
      plugins: [plugin],
      tailwindWrapWidth: 20,
    } as any);

    expect(result20).toContain("{`");
  });
});

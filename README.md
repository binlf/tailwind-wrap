# Tailwind Wrap

A Prettier plugin and VS Code extension that wraps long Tailwind CSS class names across multiple lines.

## Packages

This monorepo contains:

- **[prettier-plugin-tailwind-wrap](./packages/prettier-plugin/)** - Prettier plugin that automatically wraps long `className` values
- **[tailwind-wrap](./packages/vscode-extension/)** - VS Code extension for discoverability

## Quick Start

### Install the Prettier Plugin

```bash
npm install -D prettier-plugin-tailwind-wrap
# or
bun add -D prettier-plugin-tailwind-wrap
```

### Configure Prettier

Add the plugin to your `.prettierrc`:

```json
{
  "plugins": ["prettier-plugin-tailwind-wrap"],
  "tailwindWrapWidth": 60
}
```

### Example

Before:

```jsx
<div className="flex items-center justify-between p-4 bg-white rounded-lg shadow-md hover:shadow-lg transition-all duration-200" />
```

After (with `tailwindWrapWidth: 40`):

```jsx
<div
  className={`flex items-center justify-between
  p-4 bg-white rounded-lg shadow-md
  hover:shadow-lg transition-all duration-200`}
/>
```

## Options

| Option               | Default | Description                    |
| -------------------- | ------- | ------------------------------ |
| `tailwindWrapWidth`  | `60`    | Maximum width before wrapping  |
| `tailwindWrapIndent` | `2`     | Spaces to indent wrapped lines |

## Development

### Prerequisites

- [Bun](https://bun.sh/) installed

### Setup

```bash
bun install
```

### Build

```bash
bun run build
```

### Test

```bash
bun run test
```

## Project Structure

```
├── packages/
│   ├── prettier-plugin/     # Prettier plugin
│   │   ├── src/
│   │   │   └── index.ts
│   │   └── package.json
│   └── vscode-extension/    # VS Code extension
│       ├── src/
│       │   └── extension.ts
│       └── package.json
└── package.json             # Workspace root
```

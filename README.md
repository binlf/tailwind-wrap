# Class Wrapper

A VS Code extension.

## Features

- Hello World command

## Development

### Prerequisites

- [Bun](https://bun.sh/) installed
- VS Code 1.85.0 or higher

### Setup

```bash
bun install
```

### Build

```bash
bun run build
```

### Watch Mode

```bash
bun run watch
```

### Running the Extension

1. Press `F5` to open a new VS Code window with the extension loaded
2. Run the command `Hello World` from the Command Palette (`Ctrl+Shift+P`)

## Project Structure

```
├── src/
│   └── extension.ts    # Extension entry point
├── dist/               # Bundled output
├── package.json        # Extension manifest
├── tsconfig.json       # TypeScript configuration
└── rolldown.config.ts  # Rolldown bundler configuration
```

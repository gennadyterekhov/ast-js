# ast-js

Export JavaScript and TypeScript syntax trees as JSON for [degra](https://github.com/gennadyterekhov/degra). The AST format follows the TypeScript compiler version pinned in `package.json`.

```sh
npm ci
node ast-js.js /path/to/main.ts
node ast-js.js /path/to/project > ast.json
node ast-js.js --include-node-modules /path/to/project > ast-with-dependencies.json
```

A file produces one AST object. A directory produces an object keyed by slash-separated paths relative to that directory. The walk includes regular `.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, and `.cts` files and skips `node_modules` by default.

`--files-from-stdin` reads a JSON array of paths and returns a path-to-AST object. `--project-files` reads the same manifest and returns `trees` and per-file `errors`, retaining partial trees for files with syntax diagnostics. Relative manifest paths are resolved from the working directory. Command errors go to stderr with exit code 2.

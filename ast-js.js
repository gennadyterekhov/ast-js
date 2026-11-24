#!/usr/bin/env node
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import ts from 'typescript';

async function parseFile(path) {
    const tree = ts.createSourceFile(path, await readFile(path, 'utf8'), ts.ScriptTarget.Latest);
    if (tree.parseDiagnostics.length > 0) {
        const diagnostics = ts.formatDiagnostics(tree.parseDiagnostics, {
            getCanonicalFileName: name => name,
            getCurrentDirectory: () => process.cwd(),
            getNewLine: () => '\n',
        });
        throw new Error(diagnostics.trimEnd());
    }

    return tree;
}

async function parseDirectory(path, trees, prefix = '') {
    const entries = await readdir(path, { withFileTypes: true });
    for (const entry of entries) {
        const child = join(path, entry.name);
        const key = prefix + entry.name;
        if (entry.isDirectory()) {
            await parseDirectory(child, trees, key + '/');
        } else if (entry.isFile() && /\.(?:[cm]?[jt]s|[jt]sx)$/.test(entry.name)) {
            trees[key] = await parseFile(child);
        }
    }
}

async function main(args) {
    if (args.length !== 1) throw new Error('usage: ast-js FILE|DIR');

    const [path] = args;
    if (!(await stat(path)).isDirectory()) {
        process.stdout.write(JSON.stringify(await parseFile(path)) + '\n');
        return;
    }

    const trees = Object.create(null);
    await parseDirectory(path, trees);
    process.stdout.write(JSON.stringify(trees) + '\n');
}

try {
    await main(process.argv.slice(2));
} catch (error) {
    console.error(error.message);
    process.exitCode = 2;
}

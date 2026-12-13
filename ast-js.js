#!/usr/bin/env node
import { readdir, readFile, stat } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import ts from 'typescript';

async function sourceFile(path) {
    return ts.createSourceFile(path, await readFile(path, 'utf8'), ts.ScriptTarget.Latest);
}

async function parseFile(path) {
    const tree = await sourceFile(path);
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

async function parseDirectory(path, trees, includeNodeModules, prefix = '') {
    const entries = await readdir(path, { withFileTypes: true });
    for (const entry of entries) {
        const child = join(path, entry.name);
        const key = prefix + entry.name;
        if (entry.isDirectory()) {
            if (includeNodeModules || entry.name !== 'node_modules') {
                await parseDirectory(child, trees, includeNodeModules, key + '/');
            }
        } else if (entry.isFile() && /\.(?:[cm]?[jt]s|[jt]sx)$/.test(entry.name)) {
            trees[key] = await parseFile(child);
        }
    }
}

function projectDiagnostics(path, tree) {
    return tree.parseDiagnostics.map(({ start, messageText }) => {
        const { line } = tree.getLineAndCharacterOfPosition(start ?? 0);
        return `${path}:${line + 1}: ${ts.flattenDiagnosticMessageText(messageText, ' ')}`;
    });
}

async function parseProject() {
    const trees = Object.create(null);
    const errors = Object.create(null);
    for (const path of JSON.parse(readFileSync(0, 'utf8'))) {
        try {
            const tree = await sourceFile(path);
            if (tree.parseDiagnostics.length) {
                errors[path] = projectDiagnostics(path, tree);
                // Diagnostics refer back to their SourceFile.
                tree.parseDiagnostics = [];
            }
            trees[path] = tree;
        } catch (error) {
            errors[path] = [`${path}: ${error.message}`];
        }
    }
    return { trees, errors };
}

async function parseManifest(paths) {
    const trees = Object.create(null);
    for (const path of paths) {
        trees[path] = await parseFile(path);
    }
    return trees;
}

async function readAST(args) {
    if (args.length === 1 && args[0] === '--project-files') {
        return parseProject();
    }
    if (args.length === 1 && args[0] === '--files-from-stdin') {
        return parseManifest(JSON.parse(readFileSync(0, 'utf8')));
    }
    const { values, positionals } = parseArgs({
        args,
        options: { 'include-node-modules': { type: 'boolean', default: false } },
        allowPositionals: true,
    });
    if (positionals.length !== 1) throw new Error('usage: ast-js [--include-node-modules] FILE|DIR');

    const [path] = positionals;
    if (!(await stat(path)).isDirectory()) {
        return parseFile(path);
    }

    const trees = Object.create(null);
    await parseDirectory(path, trees, values['include-node-modules']);
    return trees;
}

try {
    const result = await readAST(process.argv.slice(2));
    process.stdout.write(JSON.stringify(result) + '\n');
} catch (error) {
    console.error(error.message);
    process.exitCode = 2;
}

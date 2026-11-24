#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function main(args) {
    if (args.length !== 1) throw new Error('usage: ast-js FILE');

    const [path] = args;
    const tree = ts.createSourceFile(path, await readFile(path, 'utf8'), ts.ScriptTarget.Latest);
    if (tree.parseDiagnostics.length > 0) {
        const diagnostics = ts.formatDiagnostics(tree.parseDiagnostics, {
            getCanonicalFileName: name => name,
            getCurrentDirectory: () => process.cwd(),
            getNewLine: () => '\n',
        });
        throw new Error(diagnostics.trimEnd());
    }

    process.stdout.write(JSON.stringify(tree) + '\n');
}

try {
    await main(process.argv.slice(2));
} catch (error) {
    console.error(error.message);
    process.exitCode = 2;
}

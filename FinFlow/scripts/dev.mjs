import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const viteCliPath = resolve(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

function startProcess(name, command, args) {
  const child = spawn(command, args, {
    cwd: rootDir,
    env: process.env,
    stdio: 'inherit',
  });

  child.on('error', (error) => {
    console.error(`Failed to start ${name}:`, error);
    process.exitCode = 1;
    shutdown();
  });

  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    if (signal) {
      console.log(`${name} stopped with signal ${signal}`);
      return;
    }
    if (code && code !== 0) {
      console.error(`${name} exited with code ${code}`);
      process.exitCode = code;
      shutdown();
    }
  });

  return child;
}

const children = [
  startProcess('API server', process.execPath, ['server.js']),
  startProcess('Vite', process.execPath, [viteCliPath]),
];

let shuttingDown = false;

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

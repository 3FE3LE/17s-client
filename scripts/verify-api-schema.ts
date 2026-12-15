import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';

/**
 * Verify that packages/core/src/api-schema.ts matches the openapi.json that
 * would be downloaded from the latest successful server CI run. Used as a CI
 * gate so DTO contract drift surfaces at PR time.
 *
 * Steps:
 *   1. Try to download the `openapi-spec` artifact from the latest
 *      successful `CI` workflow on `17Suit/17s-server` (HEAD of `development`).
 *   2. Save it to a temp path inside the workspace.
 *   3. Run `openapi-typescript` against it and diff the output against the
 *      committed `packages/core/src/api-schema.ts`.
 *   4. Exit 1 on drift, 0 if in sync or if the artifact could not be
 *      downloaded (so missing infra never blocks a PR — that's a follow-up
 *      job, not a contract issue).
 */

const ARTIFACT_NAME = 'openapi-spec';
const REPO = '17Suit/17s-server';
const BRANCH = 'development';
const SCHEMA_PATH = resolve(process.cwd(), 'packages/core/src/api-schema.ts');

function run(cmd: string, args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(cmd, args, { encoding: 'utf8' });
  return {
    status: result.status ?? 0,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

function info(message: string): void {
  process.stdout.write(`[verify-api-schema] ${message}\n`);
}

function main(): void {
  info(`Fetching latest ${ARTIFACT_NAME} artifact from ${REPO}@${BRANCH} ...`);
  const list = run('gh', [
    'run',
    'list',
    '--repo',
    REPO,
    '--workflow',
    'CI',
    '--branch',
    BRANCH,
    '--status',
    'success',
    '--limit',
    '1',
    '--json',
    'databaseId',
    '--jq',
    '.[0].databaseId',
  ]);
  const runId = list.stdout.trim();
  if (list.status !== 0 || !/^\d+$/.test(runId)) {
    info(
      `Could not find a successful CI run (exit ${list.status}); skipping contract check. ` +
        'Either the server CI has not run on the branch yet, or `gh` is not authenticated.',
    );
    info(list.stderr.trim());
    return;
  }

  const dir = mkdtempSync(join(tmpdir(), 'openapi-spec-'));
  const download = run('gh', [
    'run',
    'download',
    runId,
    '--repo',
    REPO,
    '--name',
    ARTIFACT_NAME,
    '--dir',
    dir,
  ]);
  const downloaded = join(dir, 'openapi.json');
  if (download.status !== 0 || !existsSync(downloaded)) {
    info(
      `Could not fetch artifact from run ${runId} (exit ${download.status}); skipping contract check.`,
    );
    info(download.stderr.trim());
    return;
  }

  info(`Regenerating types from ${downloaded} ...`);
  const generated = join(dir, 'api-schema.generated.ts');
  const gen = run('pnpm', [
    '--filter',
    '@17suit/core',
    'exec',
    'openapi-typescript',
    downloaded,
    '-o',
    generated,
  ]);
  if (gen.status !== 0) {
    process.stderr.write(gen.stderr);
    process.exit(1);
  }

  // The committed file is prettier-formatted by the pre-commit hook; match it.
  const formatted = spawnSync(
    'pnpm',
    ['exec', 'prettier', '--stdin-filepath', 'packages/core/src/api-schema.ts'],
    { encoding: 'utf8', input: readFileSync(generated, 'utf8') },
  );
  if (formatted.status !== 0) {
    process.stderr.write(formatted.stderr ?? '');
    process.exit(1);
  }
  writeFileSync(generated, formatted.stdout);

  const diff = run('diff', ['-u', SCHEMA_PATH, generated]);
  if (diff.status === 0) {
    info('Schema is in sync with server.');
    return;
  }

  process.stderr.write(
    'packages/core/src/api-schema.ts is out of date with the server OpenAPI spec.\n' +
      'Run `cd 17s-server && pnpm export:openapi` then ' +
      '`pnpm --filter @17suit/core gen:api-schema` and commit the result.\n\n' +
      diff.stdout,
  );
  process.exit(1);
}

main();

// Vitest global setup: runs a real PocketBase with the repo's migrations and hooks on a fresh
// data folder, so tests exercise the same access rules as production.
import { spawn } from 'node:child_process';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '0.28.1'; // keep in step with pocketbase/Dockerfile
export const PORT = 8791;

const repo = fileURLToPath(new URL('../../', import.meta.url));
const cache = fileURLToPath(new URL(`../node_modules/.cache/pocketbase/${VERSION}/`, import.meta.url));
const binary = join(cache, 'pocketbase');

async function download() {
	const os = { darwin: 'darwin', linux: 'linux' }[process.platform as string];
	const arch = { arm64: 'arm64', x64: 'amd64' }[process.arch as string];
	if (!os || !arch) throw new Error(`No PocketBase build for ${process.platform}/${process.arch}`);
	const url = `https://github.com/pocketbase/pocketbase/releases/download/v${VERSION}/pocketbase_${VERSION}_${os}_${arch}.zip`;
	const res = await fetch(url);
	if (!res.ok) throw new Error(`Downloading PocketBase failed: ${res.status} ${url}`);
	mkdirSync(cache, { recursive: true });
	const zip = join(cache, 'pocketbase.zip');
	writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
	execFileSync('unzip', ['-oq', zip, 'pocketbase', '-d', cache]);
	rmSync(zip);
}

export default async function setup() {
	if (!existsSync(binary)) await download();
	const data = mkdtempSync(join(tmpdir(), 'streamwatch-pb-'));
	const pb = spawn(binary, [
		'serve',
		`--http=127.0.0.1:${PORT}`,
		`--dir=${data}`,
		`--migrationsDir=${join(repo, 'pocketbase/pb_migrations')}`,
		`--hooksDir=${join(repo, 'pocketbase/pb_hooks')}`
	]);
	let log = '';
	pb.stdout.on('data', (d) => (log += d));
	pb.stderr.on('data', (d) => (log += d));

	const deadline = Date.now() + 15_000;
	for (;;) {
		try {
			if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) break;
		} catch {}
		if (pb.exitCode !== null || Date.now() > deadline) {
			pb.kill();
			throw new Error(`PocketBase did not start:\n${log}`);
		}
		await new Promise((r) => setTimeout(r, 100));
	}

	return () => {
		pb.kill();
		rmSync(data, { recursive: true, force: true });
	};
}

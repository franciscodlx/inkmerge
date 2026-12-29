import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

describe('the uptime check', () => {
  let server: Server;
  let folder: string;
  let url: string;
  let health: number;
  let alertStatus: number;
  let alerts: string[];

  beforeEach(async () => {
    [health, alertStatus, alerts] = [200, 200, []];
    folder = mkdtempSync(path.join(tmpdir(), 'inkmerge-watch-'));
    server = createServer((request, response) => {
      let body = '';
      request.on('data', (chunk: Buffer) => (body += chunk.toString()));
      request.on('end', () => {
        if (request.url === '/alert') {
          alerts.push(body);
          response.writeHead(alertStatus).end();
        } else if (request.url === '/api/health') response.writeHead(health).end();
        else response.end('<title>Inkmerge</title>');
      });
    });
    await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterEach(() => {
    server.close();
    rmSync(folder, { recursive: true });
  });

  const state = () => path.join(folder, 'state');
  const watch = () =>
    new Promise<number>((done) => {
      const env = { ...process.env, STATE_FILE: state(), ALERT_URL: `${url}/alert`, RETRY_SECONDS: '0' };
      execFile('ops/watch.sh', [url], { env }, (error) => done(error ? 1 : 0));
    });

  it('alerts once when the database stops, and once when it is back', async () => {
    expect(await watch()).toBe(0);
    health = 503;
    expect(await watch()).toBe(1);
    expect(await watch()).toBe(1);
    health = 200;
    expect(await watch()).toBe(0);
    expect(alerts).toEqual([expect.stringContaining('the database check answers 503'), 'Inkmerge is back.']);
  });

  it('tries an alert again when it was not delivered', async () => {
    [health, alertStatus] = [503, 500];
    await watch();
    alertStatus = 200;
    await watch();
    expect(alerts).toHaveLength(2);
    expect(readFileSync(state(), 'utf8').trim()).toBe('down');
  });
});

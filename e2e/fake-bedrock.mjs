import { Buffer } from 'node:buffer';
import { createServer } from 'node:http2';
import process from 'node:process';

/** Answers like the Converse API, but only when it is sent one small picture and never a page. */
const NOTE = 'Knock on the window';

createServer((request, response) => {
  const chunks = [];
  request.on('data', (chunk) => chunks.push(chunk));
  request.on('end', () => {
    const { messages } = JSON.parse(Buffer.concat(chunks).toString());
    const png = Buffer.from(messages[0].content[0].image.source.bytes, 'base64');
    const [width, height] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    // 62 by 14 mm at 8 pixels per millimetre: the writing line alone, without what was printed above it.
    const ok = messages[0].content.length === 1 && width === 496 && height === 112;
    response.writeHead(ok ? 200 : 400, { 'content-type': 'application/json' });
    response.end(
      JSON.stringify(
        ok
          ? {
              output: { message: { role: 'assistant', content: [{ text: NOTE }] } },
              stopReason: 'end_turn',
              usage: { inputTokens: 300, outputTokens: 5, totalTokens: 305 },
              metrics: { latencyMs: 1 },
            }
          : { message: `Unexpected picture: ${width}x${height}` },
      ),
    );
  });
}).listen(Number(process.argv[2]));

import { defineConfig, Plugin } from 'vite';
import { resolve, join } from 'path';
import { mkdir, rm, writeFile } from 'fs/promises';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

/**
 * Middleware local de desenvolvimento para salvar quadros/%04d.jpg e renderizar
 * primeiro-teste.mp4 via FFmpeg exatamente como demonstrado no vídeo.
 */
function animaticFfmpegPlugin(): Plugin {
  const outputDir = resolve(__dirname, 'public/output');
  const quadrosDir = join(outputDir, 'quadros');
  const mp4Path = join(outputDir, 'primeiro-teste.mp4');
  const MAX_FRAME_BYTES = 4 * 1024 * 1024;

  return {
    name: 'animatic-ffmpeg-export',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url || '/', 'http://localhost');

        if (req.method === 'POST' && url.pathname === '/api/animatic/reset') {
          try {
            await rm(quadrosDir, { recursive: true, force: true });
            await mkdir(quadrosDir, { recursive: true });
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true }));
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: (err as Error).message }));
          }
          return;
        }

        if (req.method === 'POST' && url.pathname === '/api/animatic/frame') {
          const index = url.searchParams.get('index') || '';
          if (!/^\d{4}$/.test(index)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: 'Índice de quadro inválido.' }));
            return;
          }

          const chunks: Buffer[] = [];
          let totalBytes = 0;

          req.on('data', (chunk: Buffer) => {
            totalBytes += chunk.length;
            if (totalBytes <= MAX_FRAME_BYTES) {
              chunks.push(chunk);
            }
          });

          req.on('end', async () => {
            if (totalBytes > MAX_FRAME_BYTES) {
              res.statusCode = 413;
              res.end(JSON.stringify({ error: 'Quadro excede o limite permitido.' }));
              return;
            }
            try {
              await mkdir(quadrosDir, { recursive: true });
              await writeFile(join(quadrosDir, `${index}.jpg`), Buffer.concat(chunks));
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: true, index }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: (err as Error).message }));
            }
          });
          return;
        }

        if (req.method === 'POST' && url.pathname === '/api/animatic/render-mp4') {
          try {
            await execFileAsync('ffmpeg', [
              '-y',
              '-framerate',
              '24',
              '-i',
              join(quadrosDir, '%04d.jpg'),
              '-c:v',
              'libx264',
              '-pix_fmt',
              'yuv420p',
              mp4Path
            ]);
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, url: '/output/primeiro-teste.mp4' }));
          } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: (err as Error).message }));
          }
          return;
        }

        next();
      });
    }
  };
}

export default defineConfig({
  base: './',
  server: {
    port: 5177,
    strictPort: true,
    host: true
  },
  plugins: [animaticFfmpegPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        cube: resolve(__dirname, 'cube.html'),
        tire: resolve(__dirname, 'tire.html'),
        animatic: resolve(__dirname, 'animatic.html')
      }
    }
  }
});

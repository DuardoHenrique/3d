# Mapa do Projeto — `teste-threejs`

Laboratório **Vite + TypeScript + Three.js** que reúne showcases 3D procedurais e o **Animatic Lab** — um ambiente de pré-visualização cinematográfica determinística (`24 fps`) com exportação frame a frame para MP4 via **FFmpeg** e preparação de prompts estruturados para vídeo por IA generativa.

---

## Skills e Referências (`.agents/skills/`)

### 1. Pipeline de Filme IA — `.agents/skills/threejs-cinema-pipeline/`
*Abrir quando:* criar um novo animatic (`10s`, `30s`, `60s+`), calibrar estilo em números, montar fichas de personagem/cenário ou converter planos Three.js em prompts para vídeo IA.

- `.agents/skills/threejs-cinema-pipeline/SKILL.md` — fluxo obrigatório em 4 passos (intake de estilo → rascunho 3D → `estilo.md` → `fichas/` → prompts por plano e montagem).
- `.agents/skills/threejs-cinema-pipeline/references/estilo-template.md` — template de `estilo.md` (Cor, Luz, Câmera, Corte, Escala, Som) e tabela de perfis visuais (*Anos 90*, *Tokyo Dark*, *Guerra*, *Anime*, *Clássicos*, *Sci-Fi Realista*).
- `.agents/skills/threejs-cinema-pipeline/references/shot-prompt-template.md` — estrutura de pastas recomendada, regra de consistência facial (vistas de corpo inteiro sem cabeça) e template de prompt por plano com exemplo real.
- `.agents/skills/threejs-cinema-pipeline/scripts/render_concat.sh` — script FFmpeg executável com os modos `frames` (`%04d.jpg` → MP4) e `concat` (junta vários `shot_*.mp4` em `filme-final.mp4`).

### 2. Direção de Câmera com Intenção — `.agents/skills/cinematography-camera-director/`
*Abrir quando:* definir ou revisar ângulos, lentes (`fov`), movimentos de câmera, dinâmica de poder ou motivação narrativa antes de animar uma cena ou escrever prompts.

- `.agents/skills/cinematography-camera-director/SKILL.md` — *Regra do Motivo* (3 perguntas obrigatórias), fluxo de direção em 4 etapas e checklist *"Teste do Motivo"*.
- `.agents/skills/cinematography-camera-director/references/camera-angles-psychology.md` — psicologia dos ângulos verticais (Normal, Plongée, Contra-Plongée, Câmera Alta/Baixa sem tilt, Zenital, Contra-Zenital, Dutch Angle), ângulos horizontais (`frontal`, `45°/3/4`, `1/4`, `perfil`) e *Regra do Simbolismo*.
- `.agents/skills/cinematography-camera-director/references/camera-movements-playbook.md` — playbook de movimentos, ótica e foco (Static, Pan, Whip Pan, Tilt/Pedestal, Push-in/Pull-out, Dolly vs. Zoom, Crash Zoom, Dolly Zoom, Camera Roll, Tracking/Steadicam low-mode, Trucking, Double Dolly, Arc Shot/paralaxe, Boom/Crane/Aérea, Handheld e Rack Focus) com exemplos de filmes.
- `.agents/skills/cinematography-camera-director/references/threejs-camera-recipes.md` — conversão de lentes full-frame (`24mm–135mm` → `camera.fov`), snippets TypeScript determinísticos em `t` e template `camera-plan.md`.

---

## Páginas e Código-Fonte

### Animatic Lab (Pré-vis & Vídeo FFmpeg)
- `animatic.html` — interface principal com timeline de `10s` (`24 fps`), seletor das 4 cenas, régua de calibragem (`100% / 130%`), slider de escala (`70%–150%`), exportação MP4/WebM e `<dialog>` nativo com `estilo.md` e preview de vídeo.
- `src/animaticMain.ts` — loop de animação determinístico, controles de timeline/câmera (`Câmera do Roteiro` vs. `OrbitControls`), fallback automático WebGL → Software 2D (`?software=1` força modo software), banner de diagnóstico de erro e chamadas ao middleware FFmpeg.
- `src/animaticScenes.ts` — definição procedural das 4 cenas pré-vis: `mamute` (`2:08–2:22`, terreno + mamute + humano azul + inseto ciano), `containment` (`3:12–3:21`, câmara de contenção e calibragem), `jaws` (`2:25`, mandíbulas e destroços) e `corridor` (`3:31`, corredor clay com neblina).
- `src/software3dFallback.ts` — renderizador 3D por software em Canvas 2D (*Painter's Algorithm*, flat shading, culling e `FogExp2`) para ambientes/webviews sem WebGL.

### Showcases 3D Procedurais
- **Supercarro 3D:** `index.html`, `src/main.ts`, `src/carModel.ts`, `src/environment.ts`, `public/reference.png` — veículo esportivo procedural com troca de cor, faróis LED, neon underglow, portas, giro de rodas, presets de câmera e estúdio.
- **Cubo Mágico 3D:** `cube.html`, `src/cubeMain.ts`, `src/rubikCube.ts`, `public/cube-reference.png` — cubo 3×3×3 interativo com rotação por camada (`U/D/F/B/R/L`), atalhos de teclado, contador de movimentos e embaralhamento.
- **Pneu 3D:** `tire.html`, `src/tireMain.ts`, `src/tireModel.ts`, `public/tire-reference.png` — pneu off-road procedural com roda forjada, troca de acabamento, rotação 360° e comparação com imagem de referência.

### Estilos Compartilhados
- `src/style.css` — layout HUD glassmorphism, abas de navegação entre as 4 páginas, estilos nativos de `<input type="range">`, barra de timeline, régua de calibragem e `<dialog>` modal.

---

## Configuração, Comandos e Middleware FFmpeg

- `package.json` — dependências (`three`, `@types/three`, `typescript`, `vite`) e scripts `npm run dev` (servidor local `--host`), `npm run build` (`tsc && vite build`) e `npm run preview`.
- `vite.config.ts` — entrypoints multi-page (`index.html`, `cube.html`, `tire.html`, `animatic.html`) e plugin dev `animaticFfmpegPlugin` expondo:
  - `POST /api/animatic/reset` — limpa/recria `public/output/quadros/`
  - `POST /api/animatic/frame?index=NNNN` — salva um JPEG (`0001`..`9999`, limite `4 MB`)
  - `POST /api/animatic/render-mp4` — executa `ffmpeg` via `execFile` gerando `public/output/primeiro-teste.mp4` (`24 fps`, `libx264`, `yuv420p`)
- `tsconfig.json` — configuração do compilador TypeScript.

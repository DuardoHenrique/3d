import registry from '../projects.json';

interface ProjectVersionEntry {
  id: string;
  label: string;
  tag?: string;
}

interface ProjectEntry {
  id: string;
  name: string;
  badge?: string;
  description?: string;
  accent?: string;
  url: string;
  prodUrl?: string;
  defaultVersion?: string;
  versions?: ProjectVersionEntry[];
  enabled?: boolean;
}

const projects: ProjectEntry[] = (registry.projects as ProjectEntry[]).filter(
  (p) => p.enabled !== false
);

const tablist = document.getElementById('project-tablist') as HTMLDivElement;
const panel = document.getElementById('viewer-panel') as HTMLDivElement;
const iframe = document.getElementById('viewer-iframe') as HTMLIFrameElement;
const loadingEl = document.getElementById('viewer-loading') as HTMLDivElement;
const loadingLabel = document.getElementById('loading-label') as HTMLParagraphElement;
const activeDesc = document.getElementById('active-description') as HTMLElement | null;
const prevProjectBtn = document.getElementById('prev-project-btn') as HTMLButtonElement | null;
const nextProjectBtn = document.getElementById('next-project-btn') as HTMLButtonElement | null;
const reloadBtn = document.getElementById('reload-btn') as HTMLButtonElement;
const externalLink = document.getElementById('open-external-link') as HTMLAnchorElement;

function resolveProjectUrl(project: ProjectEntry): string {
  const rawUrl = import.meta.env.PROD && project.prodUrl ? project.prodUrl : project.url;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (
      parsed.hostname === 'localhost' &&
      window.location.hostname &&
      window.location.hostname !== 'localhost'
    ) {
      parsed.hostname = window.location.hostname;
    }
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

async function initFocusgroupPolyfill() {
  if (!Object.hasOwn(HTMLElement.prototype, 'focusGroup')) {
    const { polyfill } = await import('@microsoft/focusgroup-polyfill');
    polyfill(tablist);
  }
}

function setupScrollFadeFallback(scroller: HTMLElement) {
  if (CSS.supports('animation-timeline', 'scroll()')) return;
  const first = scroller.firstElementChild;
  const last = scroller.lastElementChild;
  if (!first || !last) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, intersectionRatio } of entries) {
        scroller.classList.toggle(
          target === first ? 'more-start' : 'more-end',
          intersectionRatio < 1
        );
      }
    },
    { root: scroller, threshold: 1, rootMargin: '1px' }
  );

  observer.observe(first);
  observer.observe(last);
}

const tabButtons = new Map<string, HTMLButtonElement>();
const versionMenuItems = new Map<string, HTMLButtonElement>();
let versionTriggerBtn: HTMLButtonElement | null = null;
let versionTriggerLabel: HTMLSpanElement | null = null;
let versionPopoverEl: HTMLDivElement | null = null;
let activeId = '';

const supercarProjectConfig = projects.find((p) => p.id === 'supercarro-3d');
const supercarVersions: ProjectVersionEntry[] = supercarProjectConfig?.versions ?? [
  { id: '1', label: 'Versão 1', tag: 'Original' },
  { id: '2', label: 'Versão 2', tag: 'Nova' },
];
const initialVersionParam = new URLSearchParams(window.location.search).get('version');
let supercarVersion: string =
  supercarVersions.some((v) => v.id === initialVersionParam)
    ? initialVersionParam!
    : supercarProjectConfig?.defaultVersion || supercarVersions[supercarVersions.length - 1]?.id || '2';

function syncHubVersionUI(version: string) {
  supercarVersion = version;
  if (versionTriggerLabel) {
    versionTriggerLabel.textContent = `v${version}`;
  }
  for (const [ver, btn] of versionMenuItems.entries()) {
    const isCurrent = ver === version;
    btn.classList.toggle('is-active', isCurrent);
    btn.setAttribute('aria-checked', String(isCurrent));
  }
}

function resolveProjectUrlWithVersion(project: ProjectEntry): string {
  const baseUrl = resolveProjectUrl(project);
  if (project.id !== 'supercarro-3d') return baseUrl;
  try {
    const parsed = new URL(baseUrl, window.location.origin);
    parsed.searchParams.set('version', supercarVersion);
    return parsed.toString();
  } catch {
    return baseUrl;
  }
}

function selectProject(projectId: string, updateUrl = true) {
  const project = projects.find((p) => p.id === projectId) ?? projects[0];
  if (!project) return;

  activeId = project.id;
  const resolvedUrl = resolveProjectUrlWithVersion(project);

  for (const [id, btn] of tabButtons.entries()) {
    const isSelected = id === project.id;
    btn.setAttribute('aria-selected', String(isSelected));
    btn.toggleAttribute('focusgroupstart', isSelected);
    if (isSelected) {
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  const activeTab = tabButtons.get(project.id);
  if (activeTab) {
    panel.setAttribute('aria-labelledby', activeTab.id);
  }

  if (activeDesc) {
    activeDesc.textContent = project.description || project.name;
  }
  externalLink.href = resolvedUrl;
  document.documentElement.style.setProperty('--accent', project.accent || '#38bdf8');
  document.title = `${project.name} — 3D`;

  if (projects.length > 0) {
    const idx = projects.findIndex((p) => p.id === project.id);
    const prevProj = projects[(idx - 1 + projects.length) % projects.length];
    const nextProj = projects[(idx + 1) % projects.length];
    if (prevProjectBtn && prevProj) {
      prevProjectBtn.title = `Anterior: ${prevProj.name}`;
      prevProjectBtn.setAttribute('aria-label', `Projeto anterior: ${prevProj.name}`);
    }
    if (nextProjectBtn && nextProj) {
      nextProjectBtn.title = `Próximo: ${nextProj.name}`;
      nextProjectBtn.setAttribute('aria-label', `Próximo projeto: ${nextProj.name}`);
    }
  }

  loadingLabel.textContent = `Carregando ${project.name}...`;
  loadingEl.hidden = false;
  iframe.title = `${project.name} — Visualizador 3D`;
  iframe.src = resolvedUrl;

  if (updateUrl) {
    const url = new URL(window.location.href);
    url.searchParams.set('model', project.id);
    if (project.id === 'supercarro-3d') {
      url.searchParams.set('version', supercarVersion);
    } else {
      url.searchParams.delete('version');
    }
    window.history.replaceState(null, '', url.toString());
  }
}

function setHubSupercarVersion(version: string) {
  syncHubVersionUI(version);
  const supercarProj = projects.find((p) => p.id === 'supercarro-3d');
  if (!supercarProj) return;

  if (activeId !== 'supercarro-3d') {
    selectProject('supercarro-3d');
    return;
  }

  const nextSrc = resolveProjectUrlWithVersion(supercarProj);
  externalLink.href = nextSrc;

  const url = new URL(window.location.href);
  url.searchParams.set('model', 'supercarro-3d');
  url.searchParams.set('version', version);
  window.history.replaceState(null, '', url.toString());

  if (iframe.contentWindow) {
    iframe.contentWindow.postMessage({ type: 'set-supercar-version', version }, '*');
  } else {
    iframe.src = nextSrc;
  }
}

function positionHubVersionPopover() {
  if (!versionTriggerBtn || !versionPopoverEl) return;
  if (
    typeof CSS !== 'undefined' &&
    CSS.supports('position-area: block-end') &&
    CSS.supports('position-anchor: --hub-version-trigger')
  ) {
    return;
  }
  const rect = versionTriggerBtn.getBoundingClientRect();
  const menuW = versionPopoverEl.offsetWidth || 200;
  const left = Math.min(Math.max(8, rect.left), window.innerWidth - menuW - 8);
  versionPopoverEl.style.left = `${left}px`;
  versionPopoverEl.style.top = `${rect.bottom + 8}px`;
}

function renderTabs() {
  tablist.replaceChildren();
  tabButtons.clear();
  versionMenuItems.clear();
  versionTriggerBtn = null;
  versionTriggerLabel = null;
  versionPopoverEl = null;

  if (projects.length === 0) {
    if (activeDesc) {
      activeDesc.textContent = 'Nenhum projeto 3D habilitado em projects.json';
    }
    return;
  }

  for (const project of projects) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = `tab-${project.id}`;
    btn.className = 'tab-btn';
    btn.setAttribute('aria-selected', 'false');
    if (project.accent) {
      btn.style.setProperty('--tab-accent', project.accent);
    }

    const dot = document.createElement('span');
    dot.className = 'tab-dot';
    dot.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.textContent = project.name;

    btn.append(dot, label);

    if (project.id === 'supercarro-3d') {
      const group = document.createElement('div');
      group.className = 'tab-group';
      if (project.accent) {
        group.style.setProperty('--tab-accent', project.accent);
      }

      btn.addEventListener('click', () => {
        if (activeId !== project.id) {
          selectProject(project.id);
        }
      });

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.id = 'hub-supercar-version-trigger';
      trigger.className = 'tab-version-trigger';
      trigger.setAttribute('aria-haspopup', 'menu');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-label', 'Selecionar versão do Supercarro');
      trigger.title = 'Selecionar versão do Supercarro';

      const pillText = document.createElement('span');
      pillText.textContent = `v${supercarVersion}`;
      const caret = document.createElement('span');
      caret.className = 'tab-version-caret';
      caret.setAttribute('aria-hidden', 'true');
      caret.textContent = '▾';
      trigger.append(pillText, caret);

      const popover = document.createElement('div');
      popover.id = 'hub-supercar-version-menu';
      popover.setAttribute('popover', 'auto');
      popover.className = 'hub-version-popover';

      const menuList = document.createElement('div');
      menuList.setAttribute('focusgroup', 'menu nomemory');
      menuList.setAttribute('aria-labelledby', trigger.id);
      menuList.className = 'hub-version-menu';
      if (!('focusGroup' in HTMLElement.prototype)) {
        menuList.setAttribute('role', 'menu');
      }

      const listVersions = project.versions?.length ? project.versions : supercarVersions;
      for (const verEntry of listVersions) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'hub-version-item';
        item.setAttribute('role', 'menuitemradio');
        item.setAttribute('aria-checked', String(verEntry.id === supercarVersion));
        item.classList.toggle('is-active', verEntry.id === supercarVersion);

        const itemLabel = document.createElement('span');
        itemLabel.className = 'hub-version-label';
        itemLabel.textContent = verEntry.label;
        item.append(itemLabel);

        if (verEntry.tag) {
          const tag = document.createElement('span');
          tag.className = 'hub-version-tag';
          tag.textContent = verEntry.tag;
          item.append(tag);
        }

        item.addEventListener('click', () => {
          setHubSupercarVersion(verEntry.id);
          if (typeof popover.hidePopover === 'function' && popover.matches(':popover-open')) {
            popover.hidePopover();
          } else {
            popover.classList.remove('is-open');
            trigger.setAttribute('aria-expanded', 'false');
          }
        });

        menuList.append(item);
        versionMenuItems.set(verEntry.id, item);
      }

      popover.append(menuList);

      const supportsPopover = typeof popover.showPopover === 'function';
      if (supportsPopover) {
        trigger.setAttribute('popovertarget', popover.id);
        trigger.setAttribute('popovertargetaction', 'toggle');
        popover.addEventListener('toggle', (event) => {
          const open = (event as ToggleEvent).newState === 'open';
          trigger.setAttribute('aria-expanded', String(open));
          if (open) {
            positionHubVersionPopover();
          }
        });
      } else {
        trigger.addEventListener('click', (event) => {
          event.stopPropagation();
          const open = popover.classList.toggle('is-open');
          trigger.setAttribute('aria-expanded', String(open));
          if (open) positionHubVersionPopover();
        });
        document.addEventListener('click', (event) => {
          if (!popover.classList.contains('is-open')) return;
          const target = event.target as Node;
          if (!popover.contains(target) && !trigger.contains(target)) {
            popover.classList.remove('is-open');
            trigger.setAttribute('aria-expanded', 'false');
          }
        });
      }

      if (!('focusGroup' in HTMLElement.prototype)) {
        menuList.addEventListener('keydown', (event) => {
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
          const items = Array.from(menuList.querySelectorAll<HTMLButtonElement>('button'));
          const current = items.indexOf(document.activeElement as HTMLButtonElement);
          if (current < 0) return;
          const next =
            event.key === 'Home'
              ? 0
              : event.key === 'End'
                ? items.length - 1
                : (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
          event.preventDefault();
          items[next]?.focus({ preventScroll: true });
        });
      }

      trigger.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowDown') {
          event.preventDefault();
          if (supportsPopover && !popover.matches(':popover-open')) {
            popover.showPopover();
          } else if (!supportsPopover) {
            popover.classList.add('is-open');
            trigger.setAttribute('aria-expanded', 'true');
            positionHubVersionPopover();
          }
          menuList.querySelector<HTMLButtonElement>('button')?.focus();
        }
      });

      versionTriggerBtn = trigger;
      versionTriggerLabel = pillText;
      versionPopoverEl = popover;

      group.append(btn, trigger, popover);
      tablist.append(group);
      tabButtons.set(project.id, btn);
      continue;
    }

    if (project.badge) {
      const badge = document.createElement('span');
      badge.className = 'tab-badge';
      badge.textContent = project.badge;
      btn.append(badge);
    }

    btn.addEventListener('click', () => {
      if (activeId !== project.id) {
        selectProject(project.id);
      }
    });

    tablist.append(btn);
    tabButtons.set(project.id, btn);
  }

  setupScrollFadeFallback(tablist);
}

iframe.addEventListener('load', () => {
  loadingEl.hidden = true;
});

function stepProject(delta: number) {
  if (projects.length === 0) return;
  const currentIdx = projects.findIndex((p) => p.id === activeId);
  const safeIdx = currentIdx >= 0 ? currentIdx : 0;
  const nextIdx = (safeIdx + delta + projects.length) % projects.length;
  const target = projects[nextIdx];
  if (target) {
    selectProject(target.id);
  }
}

prevProjectBtn?.addEventListener('click', () => {
  stepProject(-1);
});

nextProjectBtn?.addEventListener('click', () => {
  stepProject(1);
});

reloadBtn.addEventListener('click', () => {
  const current = projects.find((p) => p.id === activeId);
  if (!current) return;
  loadingLabel.textContent = `Recarregando ${current.name}...`;
  loadingEl.hidden = false;
  iframe.src = resolveProjectUrlWithVersion(current);
});

window.addEventListener('message', (event) => {
  if (event.data?.type === 'supercar-version-changed') {
    const ver = event.data.version;
    if (ver === '1' || ver === '2') {
      syncHubVersionUI(ver);
      const supercarProj = projects.find((p) => p.id === 'supercarro-3d');
      if (supercarProj && activeId === 'supercarro-3d') {
        externalLink.href = resolveProjectUrlWithVersion(supercarProj);
        const url = new URL(window.location.href);
        url.searchParams.set('model', 'supercarro-3d');
        url.searchParams.set('version', ver);
        window.history.replaceState(null, '', url.toString());
      }
    }
  }
});

async function bootstrap() {
  renderTabs();
  const initialParam = new URLSearchParams(window.location.search).get('model');
  const initialProject =
    projects.find((p) => p.id === initialParam)?.id ?? projects[0]?.id;

  if (initialProject) {
    selectProject(initialProject, false);
  }

  await initFocusgroupPolyfill();
}

bootstrap();

/**
 * Torna o painel lateral de controles minimizável (desktop e mobile),
 * iniciando recolhido em telas estreitas para não bloquear o modelo 3D.
 */
export function initCollapsiblePanel(): void {
  const panel = document.querySelector<HTMLElement>('.control-panel');
  const toggleBtn = document.getElementById('btn-toggle-panel') as HTMLButtonElement | null;
  if (!panel || !toggleBtn) return;

  const header = panel.querySelector<HTMLElement>('.panel-header');
  const labelEl = toggleBtn.querySelector<HTMLElement>('.panel-collapse-label');
  const mobileQuery = window.matchMedia('(max-width: 768px)');
  let hasUserToggled = false;

  const applyState = (collapsed: boolean) => {
    panel.classList.toggle('is-collapsed', collapsed);
    toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    toggleBtn.setAttribute(
      'aria-label',
      collapsed ? 'Expandir painel de configurações' : 'Minimizar painel de configurações'
    );
    if (labelEl) {
      labelEl.textContent = collapsed ? 'Abrir' : 'Minimizar';
    }
  };

  applyState(mobileQuery.matches);

  toggleBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    hasUserToggled = true;
    applyState(!panel.classList.contains('is-collapsed'));
  });

  header?.addEventListener('click', () => {
    if (!panel.classList.contains('is-collapsed')) return;
    hasUserToggled = true;
    applyState(false);
  });

  const handleMediaChange = (event: MediaQueryListEvent) => {
    if (!hasUserToggled) {
      applyState(event.matches);
    }
  };

  if (typeof mobileQuery.addEventListener === 'function') {
    mobileQuery.addEventListener('change', handleMediaChange);
  }
}

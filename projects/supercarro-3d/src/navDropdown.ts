/**
 * Inicializa o menu suspenso de versões do Supercarro na navbar
 * com suporte nativo (Invoker Commands + Popover + CSS Anchor Positioning)
 * e fallbacks completos para qualquer navegador.
 */
export function initSupercarNavDropdown(
  onSelectVersion?: (version: '1' | '2') => void
): {
  syncVersionUI: (version: '1' | '2') => void;
} {
  const trigger = document.getElementById('supercar-menu-trigger') as HTMLButtonElement | null;
  const menu = document.getElementById('supercar-version-menu') as HTMLDivElement | null;
  const versionPill = document.getElementById('supercar-version-pill') as HTMLSpanElement | null;
  const items = document.querySelectorAll<HTMLElement>('#supercar-version-menu [data-version]');

  const syncVersionUI = (version: '1' | '2') => {
    if (versionPill) {
      versionPill.textContent = `v${version}`;
    }
    items.forEach((el) => {
      const isCurrent = el.getAttribute('data-version') === version;
      el.setAttribute('aria-checked', String(isCurrent));
      el.classList.toggle('active', isCurrent);
    });
  };

  if (!trigger || !menu) {
    return { syncVersionUI };
  }

  const supportsPopover = typeof menu.showPopover === 'function';
  const supportsInvoker = 'commandForElement' in HTMLButtonElement.prototype;
  const supportsAnchor =
    typeof CSS !== 'undefined' &&
    CSS.supports('position-area: block-end') &&
    CSS.supports('position-anchor: --supercar-trigger');

  const positionMenu = () => {
    if (supportsAnchor) return;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = menu.offsetWidth || 200;
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - menuWidth - 8);
    menu.style.left = `${left}px`;
    menu.style.top = `${rect.bottom + 8}px`;
  };

  const isMenuOpen = () => {
    if (supportsPopover) {
      return menu.matches(':popover-open');
    }
    return menu.classList.contains('is-open');
  };

  const openMenu = () => {
    if (supportsPopover) {
      if (!menu.matches(':popover-open')) {
        menu.showPopover();
      }
    } else {
      menu.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
    }
    positionMenu();
  };

  const closeMenu = () => {
    if (supportsPopover) {
      if (menu.matches(':popover-open')) {
        menu.hidePopover();
      }
    } else {
      menu.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
    }
  };

  // Sempre garante abertura no clique caso o navegador não execute commandfor nativamente
  if (!supportsInvoker || !supportsPopover) {
    trigger.addEventListener('click', (event) => {
      event.stopPropagation();
      if (isMenuOpen()) {
        closeMenu();
      } else {
        openMenu();
      }
    });
  }

  if (supportsPopover) {
    menu.addEventListener('toggle', (event) => {
      const open = (event as ToggleEvent).newState === 'open';
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        positionMenu();
      }
    });
  } else {
    document.addEventListener('click', (event) => {
      if (!isMenuOpen()) return;
      const target = event.target as Node;
      if (!menu.contains(target) && !trigger.contains(target)) {
        closeMenu();
      }
    });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isMenuOpen()) {
        closeMenu();
        trigger.focus();
      }
    });
  }

  window.addEventListener('resize', () => {
    if (isMenuOpen()) positionMenu();
  });

  // Fallback de navegação por setas se focusgroup nativo não existir
  if (!('focusGroup' in HTMLElement.prototype)) {
    const group = menu.querySelector<HTMLElement>('[focusgroup~="menu"]');
    if (group) {
      group.setAttribute('role', 'menu');
      group.addEventListener('keydown', (event) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        const focusables = Array.from(group.querySelectorAll<HTMLElement>('button, a'));
        const current = focusables.indexOf(document.activeElement as HTMLElement);
        if (current < 0) return;
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? focusables.length - 1
              : (current + (event.key === 'ArrowUp' ? -1 : 1) + focusables.length) % focusables.length;
        event.preventDefault();
        focusables[next]?.focus({ preventScroll: true });
      });
    }
  }

  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isMenuOpen()) openMenu();
      const firstItem = menu.querySelector<HTMLElement>('button, a');
      firstItem?.focus();
    }
  });

  if (onSelectVersion) {
    items.forEach((btn) => {
      btn.addEventListener('click', () => {
        const version = btn.getAttribute('data-version');
        if (version === '1' || version === '2') {
          onSelectVersion(version);
        }
        closeMenu();
      });
    });
  }

  return { syncVersionUI };
}

import {
  useState,
  useRef,
  useEffect,
  useId,
  useSyncExternalStore,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  FiHome,
  FiFileText,
  FiFile,
  FiUser,
  FiMail,
  FiMapPin,
  FiFeather,
  FiTag,
  FiServer,
  FiCpu,
  FiList,
  FiChevronDown,
  FiChevronRight,
} from 'react-icons/fi';
import type { IconType } from 'react-icons';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { useModalDialog } from '@/lib/use-modal-dialog';
import { useBodyScrollLock } from '@/lib/use-drawer';
import { ariaCurrentFor, isRouteActive } from '@/lib/nav-routes';

export type IconKey =
  | 'home'
  | 'blog'
  | 'file'
  | 'user'
  | 'contact'
  | 'location'
  | 'pen'
  | 'tags'
  | 'server'
  | 'device'
  | 'menu';

const ICON_MAP: Record<IconKey, IconType> = {
  home: FiHome,
  blog: FiFileText,
  file: FiFile,
  user: FiUser,
  contact: FiMail,
  location: FiMapPin,
  pen: FiFeather,
  tags: FiTag,
  server: FiServer,
  device: FiCpu,
  menu: FiList,
};

export interface NavLinkItem {
  key: string;
  /** Pre-localized by the `.astro` caller (localizedPath). */
  href?: string;
  label: string;
  iconKey: IconKey;
  children?: NavLinkItem[];
}

/**
 * Breakpoint at which the inline desktop nav replaces the menu button. Full
 * class strings (not interpolated) so Tailwind sees every variant. English
 * labels are wider, so the English header switches at `xl`.
 */
/** Same widths as Tailwind's `lg` / `xl` (rem follows the user's font size). */
const DESKTOP_QUERIES = { lg: '(min-width: 64rem)', xl: '(min-width: 80rem)' } as const;

const DESKTOP_CLASSES = {
  lg: { mobileOnly: 'lg:hidden', nav: 'hidden lg:flex lg:items-center lg:gap-3', dropdown: 'lg:block' },
  xl: { mobileOnly: 'xl:hidden', nav: 'hidden xl:flex xl:items-center xl:gap-3', dropdown: 'xl:block' },
} as const;

interface NavMenuProps {
  items: NavLinkItem[];
  labels: Pick<Dictionary['common'], 'openMenu' | 'closeMenu' | 'navigationMenu' | 'mainNavigation' | 'copyright'>;
  /** Where the inline desktop nav takes over from the menu button (default `lg`). */
  desktopFrom?: 'lg' | 'xl';
  /** `Astro.url.pathname`, passed by the `.astro` host (replaces `usePathname`). */
  currentPath: string;
}

const ACTIVE_ITEM_CLASS = 'bg-accent-soft text-accent-textLight dark:bg-slate-800 dark:text-accent-textDark';
const DESKTOP_IDLE_CLASS = 'text-slate-600 dark:text-slate-200';
const MOBILE_IDLE_CLASS = 'text-slate-700 dark:text-slate-200';
const MOBILE_ROW_CLASS =
  'flex w-full items-center rounded-xl px-4 py-3 text-base font-medium transition-colors active:bg-slate-100 dark:active:bg-slate-800 dark:hover:text-accent-textDark';

const iconFor = (key: IconKey): IconType => ICON_MAP[key] ?? FiFile;
const hasChildren = (item: NavLinkItem) => (item.children?.length ?? 0) > 0;
const domIdPart = (key: string) => encodeURIComponent(key).replaceAll('%', '');

const subscribeToClientMount = () => () => {};

/**
 * Desktop dropdown disclosure: opens on hover (closing after a short grace
 * period on leave) and on click/keyboard. A pointer click on a hover-opened
 * dropdown keeps it open; keyboard activation (Enter/Space → click with
 * `detail === 0`) always toggles. Escape closes and refocuses the trigger.
 */
function useDesktopDropdowns() {
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const closeTimer = useRef<number | null>(null);
  // Which dropdown (if any) is open because of pointer hover.
  const hoverOpened = useRef<string | null>(null);

  const clearCloseTimer = () => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const groupProps = (key: string) => ({
    onMouseEnter: () => {
      if (activeDropdown !== key) hoverOpened.current = key;
      clearCloseTimer();
      setActiveDropdown(key);
    },
    onMouseLeave: () => {
      hoverOpened.current = null;
      clearCloseTimer();
      closeTimer.current = window.setTimeout(() => setActiveDropdown(null), 180);
    },
    onBlur: (event: FocusEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node)) setActiveDropdown(null);
    },
    onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'Escape' || activeDropdown === null) return;
      event.preventDefault();
      event.stopPropagation();
      clearCloseTimer();
      hoverOpened.current = null;
      setActiveDropdown(null);
      event.currentTarget.querySelector<HTMLButtonElement>('button[aria-controls]')?.focus();
    },
  });

  const onTriggerClick = (key: string, event: ReactMouseEvent<HTMLButtonElement>) => {
    clearCloseTimer();
    const keepHoverOpen = event.detail > 0 && hoverOpened.current === key && activeDropdown === key;
    hoverOpened.current = null;
    if (!keepHoverOpen) setActiveDropdown((current) => (current === key ? null : key));
  };

  return { activeDropdown, groupProps, onTriggerClick };
}

export function NavMenu({ items, labels, currentPath, desktopFrom = 'lg' }: NavMenuProps) {
  const desktop = DESKTOP_CLASSES[desktopFrom];
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const [expandedMobileItems, setExpandedMobileItems] = useState<string[]>([]);
  const { activeDropdown, groupProps, onTriggerClick } = useDesktopDropdowns();
  const menuId = useId();
  const mobileDialogId = `${menuId}-mobile-navigation`;
  const routeKey = currentPath || '/';
  const open = openPathname === routeKey;
  const mounted = useSyncExternalStore(subscribeToClientMount, () => true, () => false);
  const close = () => setOpenPathname(null);
  const toggle = () => setOpenPathname((value) => (value === routeKey ? null : routeKey));

  // The overlay and its button are hidden from the desktop breakpoint up;
  // close the menu there so its scroll lock and aria-expanded don't linger.
  useEffect(() => {
    const desktopQuery = window.matchMedia(DESKTOP_QUERIES[desktopFrom]);
    const onChange = () => {
      if (!desktopQuery.matches) return;
      setOpenPathname(null);
      setExpandedMobileItems([]);
    };
    desktopQuery.addEventListener('change', onChange);
    return () => desktopQuery.removeEventListener('change', onChange);
  }, [desktopFrom]);
  const { dialogRef, handleKeyDown } = useModalDialog(open, close);
  useBodyScrollLock(open);

  const isActive = (item: NavLinkItem) =>
    hasChildren(item)
      ? item.children!.some((child) => isRouteActive(routeKey, child.href))
      : isRouteActive(routeKey, item.href);

  const toggleMobileItem = (key: string) => {
    setExpandedMobileItems((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const renderDesktopChild = (item: NavLinkItem) => {
    if (!item.href) return null;
    const Icon = iconFor(item.iconKey);
    const active = isActive(item);
    return (
      <a
        key={item.key}
        href={item.href}
        aria-current={ariaCurrentFor(routeKey, item.href)}
        className={`motion-link inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-slate-100 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:hover:bg-slate-800 dark:hover:text-accent-textDark ${active ? ACTIVE_ITEM_CLASS : DESKTOP_IDLE_CLASS}`}
        onClick={close}
      >
        <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-accent' : 'text-slate-400'}`} />
        <span className="whitespace-nowrap">{item.label}</span>
      </a>
    );
  };

  const renderMobileItem = (item: NavLinkItem, depth = 0) => {
    const Icon = iconFor(item.iconKey);
    const active = isActive(item);
    const rowState = active ? ACTIVE_ITEM_CLASS : MOBILE_IDLE_CLASS;
    const label = (
      <>
        <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-accent' : 'text-slate-400'}`} />
        <span className="whitespace-nowrap">{item.label}</span>
      </>
    );

    if (hasChildren(item)) {
      const isExpanded = expandedMobileItems.includes(item.key);
      const groupId = `${menuId}-mobile-group-${depth}-${domIdPart(item.key)}`;
      return (
        <div key={item.key} className="flex flex-col">
          <button
            type="button"
            onClick={() => toggleMobileItem(item.key)}
            className={`${MOBILE_ROW_CLASS} justify-between ${rowState}`}
            aria-expanded={isExpanded}
            aria-controls={groupId}
          >
            <div className="flex items-center gap-3">{label}</div>
            <FiChevronRight
              className={`h-5 w-5 text-slate-400 transition-transform duration-200 ${isExpanded ? 'rotate-90' : ''}`}
            />
          </button>
          <div
            id={groupId}
            aria-hidden={!isExpanded}
            inert={!isExpanded}
            className={`grid transition-all duration-200 ease-in-out ${isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
          >
            <div className="overflow-hidden">
              <div className="flex flex-col gap-1 pl-4 pt-1">
                {item.children!.map((child) => renderMobileItem(child, depth + 1))}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (!item.href) return null;
    return (
      <a
        key={item.key}
        href={item.href}
        aria-current={ariaCurrentFor(routeKey, item.href)}
        className={`${MOBILE_ROW_CLASS} gap-3 ${rowState}`}
        onClick={close}
      >
        {label}
      </a>
    );
  };

  const renderDesktopItem = (item: NavLinkItem) => {
    const Icon = iconFor(item.iconKey);
    const active = isActive(item);

    if (hasChildren(item)) {
      const isOpen = activeDropdown === item.key;
      const dropdownId = `${menuId}-desktop-group-${domIdPart(item.key)}`;
      return (
        <div key={item.key} className="group relative" {...groupProps(item.key)}>
          <button
            type="button"
            className={`motion-link type-nav inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:hover:text-accent-textDark ${active ? ACTIVE_ITEM_CLASS : DESKTOP_IDLE_CLASS}`}
            aria-expanded={isOpen}
            aria-controls={dropdownId}
            onClick={(event) => onTriggerClick(item.key, event)}
          >
            <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:text-accent dark:group-hover:text-accent" />
            <span className="whitespace-nowrap">{item.label}</span>
            <FiChevronDown className="h-3 w-3 shrink-0 text-slate-400 transition group-hover:text-accent dark:group-hover:text-accent" />
          </button>

          <div
            id={dropdownId}
            className={`absolute left-0 top-full z-50 hidden min-w-[12rem] rounded-2xl border border-slate-200 bg-white p-2 shadow-lg transition duration-200 ease-snappy dark:border-slate-800 dark:bg-slate-900 ${desktop.dropdown} ${isOpen ? 'pointer-events-auto translate-y-2 opacity-100' : 'pointer-events-none translate-y-1 opacity-0'}`}
            aria-hidden={!isOpen}
            inert={!isOpen}
          >
            <div className="flex flex-col gap-1">
              {item.children!.map(renderDesktopChild)}
            </div>
          </div>
        </div>
      );
    }

    if (!item.href) return null;
    return (
      <a
        key={item.key}
        href={item.href}
        aria-current={ariaCurrentFor(routeKey, item.href)}
        className={`motion-link type-nav group relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:hover:text-accent-textDark ${active ? ACTIVE_ITEM_CLASS : DESKTOP_IDLE_CLASS}`}
        onClick={close}
      >
        <Icon className={`h-3.5 w-3.5 shrink-0 transition group-hover:text-accent ${active ? 'text-accent' : 'text-slate-400'}`} />
        <span className="whitespace-nowrap">{item.label}</span>
        <span className={`absolute inset-x-3 -bottom-0.5 h-px origin-left bg-accent transition duration-180 ease-snappy group-hover:scale-x-100 ${active ? 'scale-x-100' : 'scale-x-0'}`} aria-hidden="true" />
      </a>
    );
  };

  return (
    <>
      {/* Mobile Menu Trigger */}
      <button
        type="button"
        className={`relative z-50 inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition-colors before:absolute before:-inset-1 before:rounded-full before:content-[''] hover:bg-slate-100 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-accent-textDark ${desktop.mobileOnly}`}
        aria-label={open ? labels.closeMenu : labels.openMenu}
        aria-expanded={open}
        aria-controls={mobileDialogId}
        onClick={toggle}
      >
        <div className="relative h-5 w-5">
          <span
            className={`absolute left-0 top-1/2 h-0.5 w-5 -translate-y-1/2 bg-current transition-all duration-300 ease-snappy ${open ? 'rotate-45' : '-translate-y-1.5'}`}
          />
          <span
            className={`absolute left-0 top-1/2 h-0.5 w-5 -translate-y-1/2 bg-current transition-all duration-300 ease-snappy ${open ? 'opacity-0' : 'opacity-100'}`}
          />
          <span
            className={`absolute left-0 top-1/2 h-0.5 w-5 -translate-y-1/2 bg-current transition-all duration-300 ease-snappy ${open ? '-rotate-45' : 'translate-y-1.5'}`}
          />
        </div>
      </button>

      {/* Mobile Menu Overlay - Portaled */}
      {mounted &&
        createPortal(
          <div
            ref={dialogRef}
            id={mobileDialogId}
            className={`fixed inset-0 z-[100] flex flex-col bg-white/95 backdrop-blur-xl transition-all duration-300 ease-snappy dark:bg-gray-950/95 ${desktop.mobileOnly} ${open ? 'visible opacity-100' : 'invisible opacity-0 pointer-events-none'}`}
            role="dialog"
            aria-modal={open ? 'true' : undefined}
            aria-label={labels.navigationMenu}
            aria-hidden={!open}
            inert={!open}
            tabIndex={-1}
            onKeyDown={handleKeyDown}
          >
            {/* Close button area */}
            <div className="flex items-center justify-end px-4 py-3">
              <button
                type="button"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-accent-textDark"
                onClick={close}
                aria-label={labels.closeMenu}
                data-dialog-initial-focus
              >
                <div className="relative h-5 w-5">
                  <span className="absolute left-0 top-1/2 h-0.5 w-5 -translate-y-1/2 rotate-45 bg-current" />
                  <span className="absolute left-0 top-1/2 h-0.5 w-5 -translate-y-1/2 -rotate-45 bg-current" />
                </div>
              </button>
            </div>

            <div className="container mx-auto flex flex-1 flex-col px-4 pb-8">
              <nav aria-label={labels.navigationMenu} className="scroll-panel flex flex-1 flex-col gap-2 pt-4">
                {items.map((item) => renderMobileItem(item))}
              </nav>

              <div className="mt-auto pt-8 text-center text-xs text-slate-500 dark:text-slate-400">
                <p>{labels.copyright.replace('{year}', String(new Date().getFullYear()))}</p>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Desktop Menu */}
      <nav aria-label={labels.mainNavigation} className={desktop.nav}>
        {items.map(renderDesktopItem)}
      </nav>
    </>
  );
}

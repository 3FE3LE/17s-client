'use client';

import { AppButton, Bell, cx } from '@17suit/ui';
import { useTranslation } from '@17suit/i18n/react';
import Link from 'next/link';
import { useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { InlineError, ListSkeleton } from '@/components/seven-rc-ui';
import { NotificationItems } from '@/components/notification-items';
import {
  useMarkAllRead,
  useNotificationsList,
  useUnreadNotificationsCount,
} from '@/lib/notifications';

/** Notices shown in the header panel; the rest live on /notifications. */
export const BELL_PANEL_LIMIT = 6;

/**
 * Header bell with the unread count. The panel loads on first open and both
 * refresh when the tab regains focus (no WebSocket, design section 3).
 */
export function NotificationBell({ className }: { className: string }) {
  const { t } = useTranslation('notifications');
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const unread = useUnreadNotificationsCount();
  const list = useNotificationsList({ enabled: opened });
  const markAll = useMarkAllRead();
  const count = unread.data ?? 0;
  const items = list.data?.pages.flatMap((page) => page.items).slice(0, BELL_PANEL_LIMIT) ?? [];

  // Light dismiss without document listeners: focus leaving the widget closes it (the panel is
  // focusable, so clicks inside keep it open), and Escape returns focus to the bell.
  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!rootRef.current?.contains(event.relatedTarget)) setOpen(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || !open) return;
    setOpen(false);
    buttonRef.current?.focus();
  };

  return (
    <div ref={rootRef} className="relative" onBlur={onBlur} onKeyDown={onKeyDown}>
      <button
        ref={buttonRef}
        type="button"
        className={cx(className, 'relative')}
        aria-label={count > 0 ? t('bell.unread', { count }) : t('bell.label')}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpened(true);
          setOpen((value) => !value);
        }}
      >
        <Bell size={18} aria-hidden />
        {count > 0 ? (
          <span
            aria-hidden
            className="absolute -right-[6px] -top-[6px] min-w-[20px] rounded-full bg-destructive px-[5px] text-center text-xs font-bold leading-[20px] text-foreground-inverse tabular-nums"
          >
            {count > 99 ? '99+' : count}
          </span>
        ) : null}
      </button>
      <section
        id={panelId}
        hidden={!open}
        tabIndex={-1}
        aria-label={t('panel.title')}
        className="absolute right-0 z-20 mt-xs grid w-[min(92vw,380px)] gap-sm rounded-xl border border-border bg-background p-sm shadow-panel outline-none"
      >
        <header className="flex items-center justify-between gap-sm px-xs">
          <h2 className="m-0 font-arvo text-md text-text">{t('panel.title')}</h2>
          {count > 0 ? (
            <AppButton
              variant="neutral"
              compact
              fullWidth={false}
              disabled={markAll.isPending}
              onPress={() => markAll.mutate()}
            >
              {t('panel.markAllRead')}
            </AppButton>
          ) : null}
        </header>
        {list.isPending && opened ? (
          <ListSkeleton rows={2} label={t('panel.title')} />
        ) : list.isError ? (
          <div className="grid gap-xs px-xs">
            <InlineError message={t('panel.error')} />
            <AppButton
              variant="neutral"
              compact
              fullWidth={false}
              onPress={() => void list.refetch()}
            >
              {t('panel.retry')}
            </AppButton>
          </div>
        ) : items.length === 0 ? (
          <p className="m-0 px-xs text-sm leading-[18px] text-muted">{t('panel.empty')}</p>
        ) : (
          <NotificationItems items={items} onNavigate={() => setOpen(false)} />
        )}
        <Link
          href="/notifications"
          onClick={() => setOpen(false)}
          className="px-xs text-sm leading-[18px] text-action-primary underline"
        >
          {t('panel.seeAll')}
        </Link>
      </section>
    </div>
  );
}

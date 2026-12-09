'use client';

import { cx } from '@17suit/ui';
import { useTranslation } from '@17suit/i18n/react';
import Link from 'next/link';
import {
  notificationHref,
  notificationText,
  useMarkRead,
  type AppNotification,
} from '@/lib/notifications';

/**
 * Notices as links: opening one marks it read and goes to the owner area or
 * the player's reservations. Unread ones carry a dot and a visually hidden label.
 */
export function NotificationItems({
  items,
  onNavigate,
}: {
  items: AppNotification[];
  onNavigate?: () => void;
}) {
  const { t, i18n } = useTranslation('notifications');
  const markRead = useMarkRead();

  return (
    <ul className="m-0 grid list-none gap-xs p-0">
      {items.map((notification) => {
        const { title, detail } = notificationText(notification, t, i18n.language);
        const unread = !notification.readAt;
        return (
          <li key={notification.id}>
            <Link
              href={notificationHref(notification)}
              onClick={() => {
                if (unread) markRead.mutate(notification.id);
                onNavigate?.();
              }}
              className={cx(
                'grid grid-cols-[12px_1fr] gap-sm rounded-lg px-sm py-sm text-left no-underline',
                'hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2',
                unread ? 'bg-surface' : '',
              )}
            >
              <span
                aria-hidden
                className={cx(
                  'mt-[7px] h-[8px] w-[8px] rounded-full',
                  unread ? 'bg-action-primary' : 'bg-transparent',
                )}
              />
              <span className="grid gap-[2px]">
                <span className={cx('text-md leading-[1.35] text-text', unread ? 'font-bold' : '')}>
                  {unread ? <span className="sr-only">{t('panel.unread')}: </span> : null}
                  {title}
                </span>
                {detail ? (
                  <span className="text-sm leading-[18px] text-muted">{detail}</span>
                ) : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

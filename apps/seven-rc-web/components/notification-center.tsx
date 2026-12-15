'use client';

import { AppButton } from '@17suit/ui';
import { useTranslation } from '@17suit/i18n/react';
import { InlineError, ListSkeleton } from '@/components/seven-rc-ui';
import { NotificationItems } from '@/components/notification-items';
import { useMarkAllRead, useNotificationsList } from '@/lib/notifications';

/** Full list, 20 per page, with "show older" and "mark all as read". */
export function NotificationCenter() {
  const { t } = useTranslation('notifications');
  const list = useNotificationsList();
  const markAll = useMarkAllRead();
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];
  const hasUnread = items.some((item) => !item.readAt);

  if (list.isPending) return <ListSkeleton rows={3} label={t('panel.title')} />;
  if (list.isError) {
    return (
      <div className="grid gap-xs">
        <InlineError message={t('panel.error')} />
        <AppButton variant="neutral" compact fullWidth={false} onPress={() => void list.refetch()}>
          {t('panel.retry')}
        </AppButton>
      </div>
    );
  }
  if (items.length === 0) {
    return <p className="m-0 text-md leading-[1.5] text-muted">{t('panel.empty')}</p>;
  }

  return (
    <div className="grid gap-sm">
      {hasUnread ? (
        <div>
          <AppButton
            variant="neutral"
            compact
            fullWidth={false}
            disabled={markAll.isPending}
            onPress={() => markAll.mutate()}
          >
            {t('panel.markAllRead')}
          </AppButton>
        </div>
      ) : null}
      <NotificationItems items={items} />
      {list.hasNextPage ? (
        <div>
          <AppButton
            variant="neutral"
            compact
            fullWidth={false}
            disabled={list.isFetchingNextPage}
            aria-busy={list.isFetchingNextPage}
            onPress={() => void list.fetchNextPage()}
          >
            {t('panel.loadMore')}
          </AppButton>
        </div>
      ) : null}
    </div>
  );
}

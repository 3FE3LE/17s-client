export interface AppToastOptions {
  message?: string;
}

/** Web: toasts go through `notify` from `@17suit/ui/feedback/toast`. Native overrides this in `useAppToast.native.ts`. */
export const appToast = {
  show(_title: string, _options?: AppToastOptions) {
    void _title;
    void _options;
  },
  success(_title: string, _message?: string) {
    void _title;
    void _message;
  },
  error(_title: string, _message?: string) {
    void _title;
    void _message;
  },
  hide() {},
};

export function useAppToast() {
  return appToast;
}

import { appToast } from '@17suit/ui';

/** Action feedback for mobile screens. Shared native implementation lives in `@17suit/ui`. */
export const feedback = {
  success: (title: string, message?: string) => appToast.success(title, message),
  error: (title: string, message: string) => appToast.error(title, message),
};

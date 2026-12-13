/** Whether the window is a phone (below 600 px, the CDK's `Breakpoints.XSmall`), following it as it turns. */
import { PHONE_QUERY, type Store } from '@keanui/ui-core';
import { useStore } from '@keanui/ui-react';

const media = matchMedia(PHONE_QUERY);
const phone: Store<boolean> = {
  get: () => media.matches,
  subscribe(listener) {
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  },
};

export function usePhone(): boolean {
  return useStore(phone);
}

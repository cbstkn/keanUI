/** Every icon of the set, each beside its name, and one icon that is the only label of its button. */
import { ICON_NAMES } from '@keanui/design';
import { Icon, PageHeader, Tooltip } from '@keanui/ui-react';
import type { ReactNode } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName } from '../look.ts';
import { t } from '../texts.ts';

export function IconsScreen(): ReactNode {
  return element(
    'gallery-icons',
    null,
    <PageHeader data-first-view="status" title={t('gallery.icons.heading')} context={lookName(LOOK)} description={t('gallery.icons.description')}>
      <Tooltip text={t('gallery.icons.search')}>
        <button type="button" className="keanu-icon-button" data-first-view="action">
          <Icon name="search" label={t('gallery.icons.search')} />
        </button>
      </Tooltip>
    </PageHeader>,
    <ul className="gallery-icons" translate="no">
      {ICON_NAMES.map((name) => (
        <li key={name}>
          <Icon name={name} />
          <span>{name}</span>
        </li>
      ))}
    </ul>,
  );
}

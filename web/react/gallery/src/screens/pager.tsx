/** One pager in each position: each keeps its own page, so all can be turned. */
import { PageHeader, Pager } from '@keanui/ui-react';
import { type ReactNode, useState } from 'react';

import { element } from '../element.ts';
import { LOOK, lookName } from '../look.ts';
import { t } from '../texts.ts';

const SIZES = [10, 25, 50] as const;

/** A section of the screen: its heading is where the list starts, and the pager under it holds its own page. */
function Example(props: {
  readonly id: string;
  readonly heading: string;
  readonly note?: string;
  readonly label: string;
  readonly page: number;
  readonly total: number;
  readonly sizes?: readonly number[];
  readonly firstView?: boolean;
}): ReactNode {
  const [page, setPage] = useState(props.page);
  const [size, setSize] = useState(10);
  const [top, setTop] = useState<HTMLElement | null>(null);
  return (
    <section className="gallery-section" aria-labelledby={`${props.id}-heading`}>
      <h2 id={`${props.id}-heading`} ref={setTop} tabIndex={-1}>
        {props.heading}
      </h2>
      {props.note ? <p className="gallery-note">{props.note}</p> : null}
      <Pager
        data-first-view={props.firstView ? 'action' : undefined}
        label={props.label}
        page={page}
        onPageChange={setPage}
        size={size}
        onSizeChange={setSize}
        total={props.total}
        sizes={props.sizes}
        top={top}
      />
    </section>
  );
}

export function PagerScreen(): ReactNode {
  return element(
    'gallery-pager',
    null,
    <PageHeader data-first-view="status" title={t('gallery.pager.heading')} context={lookName(LOOK)} description={t('gallery.pager.description')} />,
    <div className="gallery-pagers" data-gallery="pagers">
      <Example id="first" heading={t('gallery.pager.first')} label={t('gallery.pager.firstLabel')} page={0} total={95} sizes={SIZES} firstView />
      <Example id="middle" heading={t('gallery.pager.middle')} label={t('gallery.pager.middleLabel')} page={4} total={95} sizes={SIZES} />
      <Example id="last" heading={t('gallery.pager.last')} label={t('gallery.pager.lastLabel')} page={9} total={95} sizes={SIZES} />
    </div>,
    <Example id="many" heading={t('gallery.pager.many')} note={t('gallery.pager.many.note')} label={t('gallery.pager.manyLabel')} page={119} total={2400} />,
    <Example id="one" heading={t('gallery.pager.one')} note={t('gallery.pager.one.note')} label={t('gallery.pager.oneLabel')} page={0} total={7} sizes={SIZES} />,
  );
}

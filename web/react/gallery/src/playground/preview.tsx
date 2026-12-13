/**
 * The component of the playground with the options chosen, live. A dialog, a sheet and the floating messages open
 * from a button, as an application opens them; the others are drawn in place.
 */
import type { Density, Icons, Width } from '@keanui/ui-core';
import {
  Button,
  EmptyState,
  LanguageMenu,
  Notice,
  type NoticeSurface,
  PageHeader,
  type PageHeaderLayout,
  Pager,
  type PagerLayout,
  StatusChip,
  useFeedback,
  useSheets,
  useStore,
} from '@keanui/ui-react';
import { type ReactNode, useState } from 'react';

import { element } from '../element.ts';
import { PlaceSheet, RenameDialog } from '../screens/sheets.tsx';
import { t } from '../texts.ts';
import { TEXTS } from './code.ts';
import { type OptionKey, valueOf } from './options.ts';
import { choice } from './state.ts';

export function PlaygroundPreview({ onAction }: { readonly onAction?: (action: 'create' | 'filter') => void }): ReactNode {
  const chosen = useStore(choice);
  // A new choice shows the notice again, if it was closed.
  const [closed, setClosed] = useState<typeof chosen | null>(null);
  const noticeShown = closed !== chosen;
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [top, setTop] = useState<HTMLElement | null>(null);
  const value = (key: OptionKey): string => valueOf(chosen, key);
  const icons = (value('icons') || undefined) as Icons | undefined;
  const density = value('density');
  const shown = density && density !== 'brand' ? (density as Density) : undefined;
  const feedback = useFeedback();
  const sheets = useSheets();
  const width = (value('width') || 'regular') as Width;
  const config = { width, ...(shown ? { density: shown } : {}) };
  return element('gallery-preview', { 'data-gallery': 'preview' }, preview());

  function preview(): ReactNode {
    switch (chosen.component) {
      case 'button':
        return (
          <div className="gallery-row">
            <Button type="button" className="keanu-button-primary" icon="add" icons={icons} density={shown}>
              {t(TEXTS.newProject)}
            </Button>
            <Button type="button" icon="filter" icons={icons} density={shown}>
              {t(TEXTS.filters)}
            </Button>
          </div>
        );
      case 'page-header':
        return (
          <PageHeader
            title={t(TEXTS.projects)}
            context={t(TEXTS.projectsContext)}
            description={t(TEXTS.projectsDescription)}
            phoneDetails={value('details') === 'on'}
            layout={(value('layout') || 'inline') as PageHeaderLayout}
            icons={icons}
            density={shown}
          >
            <Button type="button" icon="filter" onClick={() => onAction?.('filter')}>
              {t(TEXTS.filters)}
            </Button>
            <Button type="button" className="keanu-button-primary" icon="add" onClick={() => onAction?.('create')}>
              {t(TEXTS.newProject)}
            </Button>
          </PageHeader>
        );
      case 'notice':
        return noticeShown ? (
          <Notice
            tone="warning"
            surface={(value('surface') || 'inline') as NoticeSurface}
            heading={value('heading') === 'on' ? t(TEXTS.noticeHeading) : ''}
            message={t(TEXTS.noticeMessage)}
            icons={icons}
            density={shown}
            dismissible={value('surface') === 'toast'}
            onDismissed={() => setClosed(chosen)}
          >
            <button type="button" className="keanu-button" onClick={() => setClosed(chosen)}>
              {t(TEXTS.retry)}
            </button>
          </Notice>
        ) : (
          <button type="button" className="keanu-button" onClick={() => setClosed(null)}>
            {t('gallery.playground.showAgain')}
          </button>
        );
      case 'empty-state':
        return (
          <EmptyState kind="first-use" icons={icons} density={shown}>
            {value('action') === 'on' ? (
              <Button type="button" className="keanu-button-primary" icon="add" onClick={() => onAction?.('create')}>
                {t(TEXTS.addProject)}
              </Button>
            ) : null}
          </EmptyState>
        );
      case 'status-chip':
        return (
          <div className="gallery-row">
            <StatusChip tone="positive" icons={icons} density={shown}>
              {t(TEXTS.approved)}
            </StatusChip>
            <StatusChip tone="attention" icons={icons} density={shown}>
              {t(TEXTS.waiting)}
            </StatusChip>
            <StatusChip tone="critical" icons={icons} density={shown}>
              {t(TEXTS.rejected)}
            </StatusChip>
          </div>
        );
      case 'language-menu':
        return <LanguageMenu icons={icons} labelled={value('label') === 'name'} flags={value('flags') === 'on'} />;
      case 'pager':
        return (
          <>
            <p className="gallery-note" ref={setTop} tabIndex={-1}>
              {t('gallery.playground.pagerTop')}
            </p>
            <Pager
              label={t(TEXTS.pagerLabel)}
              page={page}
              onPageChange={setPage}
              size={size}
              onSizeChange={setSize}
              total={143}
              sizes={[10, 25, 50]}
              top={top}
              layout={(value('layout') || 'full') as PagerLayout}
              icons={icons}
              density={shown}
            />
          </>
        );
      case 'messages':
        // The messages float from the frame, where an application places them (Messages in app.tsx).
        return (
          <button
            type="button"
            className="keanu-button"
            data-gallery-open="preview"
            onClick={() => {
              feedback.success(t(TEXTS.saved));
              feedback.report('GET /projects', { kind: 'unavailable', code: 'GA-7F3A', message: t(TEXTS.unavailable), deadline: null });
            }}
          >
            {t('gallery.playground.showMessages')}
          </button>
        );
      case 'dialog':
        return (
          <button type="button" className="keanu-button" data-gallery-open="preview" onClick={() => sheets.openDialog(RenameDialog, { name: t(TEXTS.projectName) }, config)}>
            {t('gallery.sheets.rename.open')}
          </button>
        );
      case 'side-sheet':
        return (
          <button type="button" className="keanu-button" data-gallery-open="preview" onClick={() => sheets.openSideSheet(PlaceSheet, { area: 'north' }, config)}>
            {t('gallery.sheets.place.open')}
          </button>
        );
    }
  }
}

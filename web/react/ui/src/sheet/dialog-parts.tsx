'use client';
/**
 * The parts of a dialog or a sheet (`dialog-parts.ts` of `@keanui/ui`): its title, which names it (the id
 * `<dialog id>-title`); a header that holds the title and a close button; the body, which scrolls between the title
 * and the actions; the actions; and a button that closes the dialog with a result. Each renders the element of the
 * Angular directive and takes a `render` prop to swap it (`<DialogTitle render={<h3 />}>`).
 */
import { useRender } from '@base-ui/react/use-render';
import type { ButtonHTMLAttributes, HTMLAttributes, MouseEvent, ReactElement, ReactNode } from 'react';

import { classes, type RenderProp } from '../host.ts';
import { Icon } from '../icon/icon.tsx';
import { useText } from '../provider/texts.ts';
import { useTooltip } from '../variants/tooltip.tsx';
import { useSheet } from './sheets.tsx';

export interface DialogPartProps extends HTMLAttributes<HTMLElement> {
  readonly render?: RenderProp | undefined;
}

function usePart(tag: keyof HTMLElementTagNameMap, part: string, { render, className, ...props }: DialogPartProps): ReactElement {
  return useRender({ defaultTagName: tag, render, props: { ...props, className: classes(part, className) } });
}

/** The title of a dialog: it names the dialog for assistive technology. An `h2` unless `render` says otherwise. */
export function DialogTitle(props: DialogPartProps): ReactElement {
  const id = `${useSheet()?.id ?? 'keanu-dialog'}-title`;
  return usePart('h2', 'keanu-dialog-title', { ...props, id });
}

/** The body of a dialog: it scrolls between the title and the actions, which stay. */
export function DialogContent(props: DialogPartProps): ReactElement {
  return usePart('div', 'keanu-dialog-content', props);
}

/** The footer of a dialog, with its buttons; on a phone they share its width. */
export function DialogActions(props: DialogPartProps): ReactElement {
  return usePart('div', 'keanu-dialog-actions', props);
}

/**
 * The top of a dialog: its title (inside) and, at its end, a close button that closes it with no result, as Escape
 * does. The button shows an icon; its name ("Close", in the language of the page) is read by assistive technology and
 * shown in a tooltip. A dialog that only its actions close (`disableClose`) has none. The header never takes the
 * first focus: the sheet focuses the first control after it. A `header` unless `render` says otherwise.
 */
export function DialogHeader({ children, ...props }: DialogPartProps & { readonly children?: ReactNode }): ReactNode {
  const sheet = useSheet();
  const t = useText();
  const { ref, pane } = useTooltip('', true);
  const closable = sheet !== null && !sheet.disableClose;
  const element = usePart('header', 'keanu-dialog-header', {
    ...props,
    children: (
      <>
        {children}
        {closable ? (
          <button type="button" ref={ref} className="keanu-icon-button keanu-dialog-close" aria-label={t('keanu.dialog.close')} onClick={() => sheet.close()}>
            <Icon name="close" />
          </button>
        ) : null}
      </>
    ),
  });
  return (
    <>
      {element}
      {pane}
    </>
  );
}

export interface DialogCloseProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** What the dialog closes with. */
  readonly result?: unknown;
}

/** A button that closes the dialog it is in, with `result` (`[keanuDialogClose]="true"`). */
export function DialogClose({ result, onClick, type = 'button', ...props }: DialogCloseProps): ReactNode {
  const sheet = useSheet();
  const click = (event: MouseEvent<HTMLButtonElement>): void => {
    onClick?.(event);
    if (!event.defaultPrevented) sheet?.close(result);
  };
  return <button type={type} {...props} onClick={click} />;
}

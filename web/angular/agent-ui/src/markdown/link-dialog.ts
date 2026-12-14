import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { KeanuButton, KeanuDialogActions, KeanuDialogClose, KeanuDialogContent, KeanuDialogTitle } from '@keanui/ui';

import { agentLabel } from '../labels';

/** The link the reader is asked about: its whole address, and the host as the browser reads it. */
export interface LinkQuestion {
  readonly href: string;
  readonly host: string;
}

/**
 * Asks before a link of an answer leaves the application, and shows where it really goes: the host as the browser
 * reads it (a name in another script shows in its encoded form) and the whole address, whatever the words of the
 * link said. The focus starts on "Stay here". Opening is a real link, pressed by the reader, in a new tab that knows
 * nothing of this page.
 */
@Component({
  selector: 'keanu-agent-link-dialog',
  imports: [KeanuButton, KeanuDialogTitle, KeanuDialogContent, KeanuDialogActions, KeanuDialogClose],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './link-dialog.html',
})
export class KeanuAgentLinkDialog {
  protected readonly link = inject<LinkQuestion>(DIALOG_DATA);
  protected readonly ref = inject<DialogRef<boolean, KeanuAgentLinkDialog>>(DialogRef);
  protected readonly title = agentLabel('keanu.agentMarkdown.linkTitle');
  protected readonly body = agentLabel('keanu.agentMarkdown.linkBody', { HOST: this.link.host });
  protected readonly addressLabel = agentLabel('keanu.agentMarkdown.linkAddress');
  protected readonly cancel = agentLabel('keanu.agentMarkdown.linkCancel');
  protected readonly open = agentLabel('keanu.agentMarkdown.linkOpen', { HOST: this.link.host });
}

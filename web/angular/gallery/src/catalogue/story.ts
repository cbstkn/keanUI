import { ChangeDetectionStrategy, Component, computed, inject, LOCALE_ID, signal } from '@angular/core';
import {
  KeanuAreaChart, KeanuButton, KeanuCard, KeanuCell, KeanuHeadline, KeanuIcon, KeanuPageHeader, KeanuScene, KeanuSidebar, KeanuStatusChip, KeanuSteps, KeanuTable,
  type SidebarSection, type TableColumn,
} from '@keanui/ui';

import { type Order, orders, sources, steps, story, tones, total } from './story-data';

const copy = {
  heading: $localize`:@@gallery.story.heading:Every order in one place.`,
  quiet: $localize`:@@gallery.story.quiet:And you always know the next.`,
  lead: $localize`:@@gallery.story.lead:Orders from the phone, the mail and the counter become one list, with what waits for you on top.`,
  open: $localize`:@@gallery.story.open:Open the orders`,
  how: $localize`:@@gallery.story.how:See how it works`,
  back: $localize`:@@gallery.story.back:Back to the page`,
  problem: $localize`:@@gallery.story.problem:One by phone. One by mail. One on a note.`,
  problemLead: $localize`:@@gallery.story.problemLead:The fourth one the customer reminds you of, a week later.`,
  phone: $localize`:@@gallery.story.phone:Hardware North called`,
  phoneDetail: $localize`:@@gallery.story.phoneDetail:Three minutes, at 11:42`,
  mail: $localize`:@@gallery.story.mail:Two more shelves, please`,
  mailDetail: $localize`:@@gallery.story.mailDetail:From Riverside Workshop`,
  note: $localize`:@@gallery.story.note:1 lamp, by Thursday?`,
  noteDetail: $localize`:@@gallery.story.noteDetail:Written on the counter`,
  stepsHeading: $localize`:@@gallery.story.stepsHeading:It comes in, it queues, it leaves.`,
  stepsQuiet: $localize`:@@gallery.story.stepsQuiet:You only look at the first.`,
  stepsLabel: $localize`:@@gallery.story.stepsLabel:How it works`,
  gather: $localize`:@@gallery.story.gather:Gathers`,
  gatherText: $localize`:@@gallery.story.gatherText:Every order enters the same list, with its customer and address in place.`,
  queue: $localize`:@@gallery.story.queue:Puts in order`,
  queueText: $localize`:@@gallery.story.queueText:On top is what waits for you: a payment to chase, a parcel to close.`,
  follow: $localize`:@@gallery.story.follow:Follows`,
  followText: $localize`:@@gallery.story.followText:You see each parcel leave and arrive, before the customer asks.`,
  month: $localize`:@@gallery.story.month:The month,`,
  monthQuiet: $localize`:@@gallery.story.monthQuiet:without opening a spreadsheet.`,
  monthLead: $localize`:@@gallery.story.monthLead:Received so far in December`,
  chart: $localize`:@@gallery.story.chart:Received in December`,
  closing: $localize`:@@gallery.story.closing:The next order is already on top.`,
  closingQuiet: $localize`:@@gallery.story.closingQuiet:Go and see.`,
  orders: $localize`:@@gallery.story.orders:Orders`,
  customers: $localize`:@@gallery.story.customers:Customers`,
  customer: $localize`:@@gallery.story.customer:Customer`,
  date: $localize`:@@gallery.story.date:Date`,
  status: $localize`:@@gallery.story.status:Status`,
  total: $localize`:@@gallery.story.total:Total`,
  unpaid: $localize`:@@gallery.story.unpaid:To be paid`,
  ready: $localize`:@@gallery.story.ready:Ready to send`,
  sent: $localize`:@@gallery.story.sent:On its way`,
};
const COLUMNS: readonly TableColumn[] = [
  { key: 'customer', header: copy.customer, phone: 'title' },
  { key: 'day', header: copy.date, phone: 'detail' },
  { key: 'status', header: copy.status, phone: 'detail' },
  { key: 'total', header: copy.total, align: 'end', format: 'number', phone: 'detail' },
];
const SECTIONS: readonly SidebarSection[] = [{ items: [
  { id: 'orders', label: copy.orders, icon: 'receipt', href: '#orders', count: 1 },
  { id: 'customers', label: copy.customers, icon: 'people', href: '#customers' },
] }];

/** A whole page on scenes, the screen it leads to, and each of its parts alone. */
@Component({
  selector: 'gallery-story',
  imports: [KeanuAreaChart, KeanuButton, KeanuCard, KeanuCell, KeanuHeadline, KeanuIcon, KeanuPageHeader, KeanuScene, KeanuSidebar, KeanuStatusChip, KeanuSteps, KeanuTable],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'gallery-story' },
  template: `
    @switch (view.name) {
      @case ('headline') {
        <div kHeadline size="display" [level]="1" [heading]="copy.heading" [quiet]="copy.quiet" [lead]="copy.lead">
          <button type="button" kButton variant="primary">{{ copy.open }}</button>
        </div>
      }
      @case ('steps') {
        <div kSteps [label]="copy.stepsLabel" [items]="items" [(value)]="step"><section kScene [seed]="11.4"><article kCard surface="floating" class="gallery-story-step">
          <span kIcon [name]="picture().icon"></span><strong>{{ picture().title }}</strong><span>{{ picture().description }}</span>
        </article></section></div>
      }
      @case ('area-chart') {
        <div kAreaChart [label]="copy.chart" [points]="view.points"></div>
      }
      @default {
        @switch (layout()) {
          @case ('screen') {
            <section kScene layout="screen" [seed]="9.3"><div class="keanu-workspace">
              <div kSidebar [label]="copy.orders" [sections]="sections" current="orders" (navigate)="$event.event.preventDefault()"></div>
              <div class="keanu-workspace-body">
                <div kPageHeader [title]="copy.orders">
                  <button type="button" kButton (click)="layout.set('opening')">{{ copy.back }}</button>
                </div>
                <div kTable [label]="copy.orders" [rows]="orders" [columns]="columns" [rowKey]="key" [selectable]="false">
                  <ng-template kCell="day" let-row>{{ view.day(order(row).day) }}</ng-template>
                  <ng-template kCell="status" let-row><span kStatusChip [tone]="tones[order(row).status]">{{ copy[order(row).status] }}</span></ng-template>
                  <ng-template kCell="total" let-row>{{ view.money(order(row).total) }}</ng-template>
                </div>
              </div>
            </div></section>
          }
          @case ('well') {
            <section kScene><article kCard surface="floating" class="gallery-story-step">
              <span kIcon name="inbox"></span><strong>{{ copy.gather }}</strong><span>{{ copy.gatherText }}</span>
            </article></section>
          }
          @case ('closing') {
            <section kScene layout="closing" [seed]="2.6">
              <div kHeadline size="display" align="center" [heading]="copy.closing" [quiet]="copy.closingQuiet">
                <button type="button" kButton variant="primary" (click)="layout.set('screen')">{{ copy.open }}</button>
              </div>
            </section>
          }
          @default {
            <div class="keanu-story">
              <section kScene layout="opening" live>
                <div kHeadline size="display" align="center" [level]="1" [heading]="copy.heading" [quiet]="copy.quiet" [lead]="copy.lead">
                  <button type="button" kButton variant="primary" (click)="layout.set('screen')">{{ copy.open }}</button>
                  <button type="button" kButton (click)="how.scrollIntoView()">{{ copy.how }}</button>
                </div>
                <article kCard surface="floating">
                  <div kTable [label]="copy.orders" [rows]="orders" [columns]="columns" [rowKey]="key" [selectable]="false">
                    <ng-template kCell="day" let-row>{{ view.day(order(row).day) }}</ng-template>
                    <ng-template kCell="status" let-row><span kStatusChip [tone]="tones[order(row).status]">{{ copy[order(row).status] }}</span></ng-template>
                    <ng-template kCell="total" let-row>{{ view.money(order(row).total) }}</ng-template>
                  </div>
                </article>
              </section>
              <section class="keanu-story-row">
                <div kHeadline [heading]="copy.problem" [lead]="copy.problemLead"></div>
                <ul class="keanu-list-panel gallery-story-notes">
                  @for (source of sources; track source.id) {
                    <li><span kIcon [name]="source.icon"></span><div><strong>{{ copy[source.id] }}</strong><small>{{ details[source.id] }}</small></div></li>
                  }
                </ul>
              </section>
              <section #how>
                <div kHeadline [heading]="copy.stepsHeading" [quiet]="copy.stepsQuiet"></div>
                <div kSteps [label]="copy.stepsLabel" [items]="items" [(value)]="step"><section kScene [seed]="11.4"><article kCard surface="floating" class="gallery-story-step">
                  <span kIcon [name]="picture().icon"></span><strong>{{ picture().title }}</strong><span>{{ picture().description }}</span>
                </article></section></div>
              </section>
              <section>
                <div kHeadline [heading]="copy.month" [quiet]="copy.monthQuiet" [lead]="copy.monthLead + ': ' + view.money(total)"></div>
                <div kAreaChart [label]="copy.chart" [points]="view.points"></div>
              </section>
              <section kScene layout="closing" [seed]="2.6">
                <div kHeadline size="display" align="center" [heading]="copy.closing" [quiet]="copy.closingQuiet">
                  <button type="button" kButton variant="primary" (click)="layout.set('screen')">{{ copy.open }}</button>
                </div>
              </section>
            </div>
          }
        }
      }
    }
  `,
})
export class StoryDemo {
  protected readonly copy = copy;
  protected readonly details = { phone: copy.phoneDetail, mail: copy.mailDetail, note: copy.noteDetail };
  protected readonly view = story(location.search, inject(LOCALE_ID));
  protected readonly orders = orders;
  protected readonly tones = tones;
  protected readonly sources = sources;
  protected readonly total = total;
  protected readonly columns = COLUMNS;
  protected readonly sections = SECTIONS;
  protected readonly items = steps.map((item) => ({ ...item, title: copy[item.id], description: copy[`${item.id}Text`] }));
  protected readonly step = signal<string | undefined>(undefined);
  protected readonly layout = signal(this.view.layout);
  protected readonly order = (row: unknown) => row as Order;
  protected readonly key = (row: unknown) => this.order(row).id;

  protected readonly picture = computed(() => {
    const { id, icon } = steps.find((item) => item.id === this.step()) ?? steps[0];
    return { icon, title: copy[id], description: copy[`${id}Text`] };
  });
}

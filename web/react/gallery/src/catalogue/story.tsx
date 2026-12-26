import {
  AreaChart, Button, Card, Headline, Icon, PageHeader, Scene, Sidebar, type SidebarSection, StatusChip, Steps, Table, type TableColumn,
} from '@keanui/ui-react';
import { type ReactNode, useRef, useState } from 'react';

import { type Order, orders, sources, steps, story, tones, total } from '../../../../angular/gallery/src/catalogue/story-data.ts';
import { LOCALE, t } from '../texts.ts';

const copy = {
  heading: t('gallery.story.heading'),
  quiet: t('gallery.story.quiet'),
  lead: t('gallery.story.lead'),
  open: t('gallery.story.open'),
  how: t('gallery.story.how'),
  back: t('gallery.story.back'),
  problem: t('gallery.story.problem'),
  problemLead: t('gallery.story.problemLead'),
  phone: t('gallery.story.phone'),
  phoneDetail: t('gallery.story.phoneDetail'),
  mail: t('gallery.story.mail'),
  mailDetail: t('gallery.story.mailDetail'),
  note: t('gallery.story.note'),
  noteDetail: t('gallery.story.noteDetail'),
  stepsHeading: t('gallery.story.stepsHeading'),
  stepsQuiet: t('gallery.story.stepsQuiet'),
  stepsLabel: t('gallery.story.stepsLabel'),
  gather: t('gallery.story.gather'),
  gatherText: t('gallery.story.gatherText'),
  queue: t('gallery.story.queue'),
  queueText: t('gallery.story.queueText'),
  follow: t('gallery.story.follow'),
  followText: t('gallery.story.followText'),
  month: t('gallery.story.month'),
  monthQuiet: t('gallery.story.monthQuiet'),
  monthLead: t('gallery.story.monthLead'),
  chart: t('gallery.story.chart'),
  closing: t('gallery.story.closing'),
  closingQuiet: t('gallery.story.closingQuiet'),
  orders: t('gallery.story.orders'),
  customers: t('gallery.story.customers'),
  customer: t('gallery.story.customer'),
  date: t('gallery.story.date'),
  status: t('gallery.story.status'),
  total: t('gallery.story.total'),
  unpaid: t('gallery.story.unpaid'),
  ready: t('gallery.story.ready'),
  sent: t('gallery.story.sent'),
};
const details = { phone: copy.phoneDetail, mail: copy.mailDetail, note: copy.noteDetail };
const view = story(location.search, LOCALE);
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
const CELLS = {
  day: (row: Order) => view.day(row.day),
  status: (row: Order) => <StatusChip tone={tones[row.status]}>{copy[row.status]}</StatusChip>,
  total: (row: Order) => view.money(row.total),
};
const items = steps.map((item) => ({ ...item, title: copy[item.id], description: copy[`${item.id}Text`] }));

function Orders(): ReactNode {
  return <Table label={copy.orders} rows={orders} columns={COLUMNS} rowKey={(row) => row.id} cells={CELLS} selectable={false} />;
}

function Story(): ReactNode {
  const [step, setStep] = useState<string>();
  const picture = steps.find((item) => item.id === step) ?? steps[0];
  return (
    <Steps label={copy.stepsLabel} items={items} value={step} onValueChange={setStep}>
      <Scene seed={11.4}>
        <Card render={<article />} surface="floating" className="gallery-story-step">
          <Icon name={picture.icon} /><strong>{copy[picture.id]}</strong><span>{copy[`${picture.id}Text`]}</span>
        </Card>
      </Scene>
    </Steps>
  );
}

/** A whole page on scenes, the screen it leads to, and each of its parts alone. */
export function StoryDemo(): ReactNode {
  const [layout, setLayout] = useState(view.layout);
  const how = useRef<HTMLElement>(null);
  const open = <Button type="button" className="keanu-button-primary" onClick={() => setLayout('screen')}>{copy.open}</Button>;
  const closing = (
    <Scene layout="closing" seed={2.6}>
      <Headline size="display" align="center" heading={copy.closing} quiet={copy.closingQuiet}>{open}</Headline>
    </Scene>
  );

  function preview(): ReactNode {
    switch (view.name) {
      case 'headline':
        return <Headline size="display" level={1} heading={copy.heading} quiet={copy.quiet} lead={copy.lead}>{open}</Headline>;
      case 'steps':
        return <Story />;
      case 'area-chart':
        return <AreaChart label={copy.chart} points={view.points} />;
      default:
        return scene();
    }
  }
  function scene(): ReactNode {
    switch (layout) {
      case 'screen':
        return (
          <Scene layout="screen" seed={9.3}>
            <div className="keanu-workspace">
              <Sidebar label={copy.orders} sections={SECTIONS} current="orders" onNavigate={(_, event) => event.preventDefault()} />
              <div className="keanu-workspace-body">
                <PageHeader title={copy.orders}><Button type="button" onClick={() => setLayout('opening')}>{copy.back}</Button></PageHeader>
                <Orders />
              </div>
            </div>
          </Scene>
        );
      case 'well':
        return (
          <Scene>
            <Card render={<article />} surface="floating" className="gallery-story-step">
              <Icon name="inbox" /><strong>{copy.gather}</strong><span>{copy.gatherText}</span>
            </Card>
          </Scene>
        );
      case 'closing':
        return closing;
      default:
        return (
          <div className="keanu-story">
            <Scene layout="opening" live>
              <Headline size="display" align="center" level={1} heading={copy.heading} quiet={copy.quiet} lead={copy.lead}>
                {open}<Button type="button" onClick={() => how.current?.scrollIntoView()}>{copy.how}</Button>
              </Headline>
              <Card render={<article />} surface="floating"><Orders /></Card>
            </Scene>
            <section className="keanu-story-row">
              <Headline heading={copy.problem} lead={copy.problemLead} />
              <ul className="keanu-list-panel gallery-story-notes">
                {sources.map((source) => (
                  <li key={source.id}><Icon name={source.icon} /><div><strong>{copy[source.id]}</strong><small>{details[source.id]}</small></div></li>
                ))}
              </ul>
            </section>
            <section ref={how}>
              <Headline heading={copy.stepsHeading} quiet={copy.stepsQuiet} />
              <Story />
            </section>
            <section>
              <Headline heading={copy.month} quiet={copy.monthQuiet} lead={`${copy.monthLead}: ${view.money(total)}`} />
              <AreaChart label={copy.chart} points={view.points} />
            </section>
            {closing}
          </div>
        );
    }
  }
  return <div className="gallery-story">{preview()}</div>;
}

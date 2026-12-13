import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { renderPolicy, type CitationRange, type RenderPolicy } from '@keanui/agent-markdown';
import { ALLOWED_ATTRIBUTES, ALLOWED_ELEMENTS, ATTACK_CORPUS, BENIGN_CORPUS, CORPUS_ALLOW_LIST, KNOWN_GAPS } from '@keanui/agent-markdown/corpus';

import { liveRegions, prose } from '../testing/render';
import { provideAgentUi } from '../thread/options';
import { KeanuAgentMarkdownBlock } from './block';
import { KeanuAgentMarkdown, type CitationActivation } from './markdown';

@Component({
  imports: [KeanuAgentMarkdown],
  template: `<keanu-agent-markdown [text]="text()" [streaming]="streaming()" [citations]="citations()" (citationActivated)="activated.push($event)" />`,
})
class Host {
  readonly text = signal('');
  readonly streaming = signal(false);
  readonly citations = signal<readonly CitationRange[]>([]);
  readonly activated: CitationActivation[] = [];
}

async function draw(markdown: string, policy?: RenderPolicy, streaming = false) {
  TestBed.configureTestingModule({ providers: policy ? [provideAgentUi({ policy })] : [] });
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.text.set(markdown);
  fixture.componentInstance.streaming.set(streaming);
  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
  };
  await settle();
  const root = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('keanu-agent-markdown')!;
  return { fixture, host: fixture.componentInstance, root, settle };
}
/** The tree each block component was handed, in order. */
const trees = (fixture: ComponentFixture<unknown>): unknown[] =>
  fixture.debugElement.queryAll(By.directive(KeanuAgentMarkdownBlock)).map((block) => (block.componentInstance as KeanuAgentMarkdownBlock).nodes());
const overlay = (): HTMLElement | null => document.querySelector<HTMLElement>('.cdk-overlay-container .cdk-dialog-container');
const names = (root: Element): string[] => [...root.querySelectorAll('*')].map((element) => element.localName);

afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((container) => container.replaceChildren()));

describe('KeanuAgentMarkdown: what the tree becomes', () => {
  it('is a block element of the set that is not a live region', async () => {
    const { root } = await draw('Thirty days.');
    expect(root.classList.contains('keanu-agent-markdown')).toBe(true);
    expect(root.getAttribute('data-keanu-streaming')).toBeNull();
    expect(liveRegions(root)).toEqual([]);
    expect(root.querySelector('.keanu-agent-markdown-block > p')?.textContent).toBe('Thirty days.');
  });

  it('marks a text that is still arriving', async () => {
    const { root, host, settle } = await draw('Thirty', undefined, true);
    expect(root.getAttribute('data-keanu-streaming')).toBe('true');
    host.streaming.set(false);
    await settle();
    expect(root.getAttribute('data-keanu-streaming')).toBeNull();
    expect(liveRegions(root)).toEqual([]);
  });

  it('draws emphasis, strong, deleted text, code and line breaks as their elements, with no space added', async () => {
    const { root } = await draw('A *b* **c** ~~d~~ `e`  \nf');
    const paragraph = root.querySelector('p')!;
    expect(paragraph.textContent).toBe('A b c d e\nf'.replace('\n', ''));
    expect([...paragraph.children].map((child) => child.localName)).toEqual(['em', 'strong', 'del', 'code', 'br']);
    expect(paragraph.childNodes[0]?.nodeValue).toBe('A ');
  });

  it('places a heading under the heading of its message and keeps its own level for the look', async () => {
    const { root } = await draw('# One\n\n## Two\n\n### Three\n\n#### Four\n\n###### Six');
    const headings = [...root.querySelectorAll('h1, h2, h3, h4, h5, h6')];
    expect(headings.map((heading) => [heading.localName, heading.getAttribute('data-keanu-level'), heading.textContent])).toEqual([
      ['h4', '1', 'One'],
      ['h5', '2', 'Two'],
      ['h6', '3', 'Three'],
      ['h6', '4', 'Four'],
      ['h6', '6', 'Six'],
    ]);
  });

  it('never skips a heading level, from the heading of the message on, even when the answer does (axe heading-order)', async () => {
    const { root } = await draw('## Terms\n\ntext\n\n#### Notice\n\n# Top\n\n### Detail');
    const headings = [...root.querySelectorAll('h1, h2, h3, h4, h5, h6')];
    expect(headings.map((heading) => [heading.localName, heading.getAttribute('data-keanu-level')])).toEqual([
      ['h4', '2'],
      ['h5', '4'],
      ['h4', '1'],
      ['h5', '3'],
    ]);
  });

  it('follows the heading level of the application', async () => {
    TestBed.configureTestingModule({ providers: [provideAgentUi({ headingLevel: 2 })] });
    const { root } = await draw('# One\n\n## Two');
    expect(names(root).filter((name) => /^h\d$/.test(name))).toEqual(['h3', 'h4']);
  });

  it('draws lists, with their start, their nesting and their task boxes', async () => {
    const { root } = await draw('3. three\n4. four\n\n- a\n  - nested\n- [x] done\n- [ ] open');
    const ordered = root.querySelector('ol')!;
    expect([ordered.getAttribute('start'), ordered.children.length]).toEqual(['3', 2]);
    expect(root.querySelector('ul ul li')?.textContent).toBe('nested');
    const boxes = [...root.querySelectorAll<HTMLInputElement>('li.keanu-agent-markdown-task > input')];
    expect(boxes.map((box) => [box.type, box.disabled, box.checked, box.getAttribute('aria-label')])).toEqual([
      ['checkbox', true, true, 'Done'],
      ['checkbox', true, false, 'Not done'],
    ]);
    expect(root.querySelectorAll('li.keanu-agent-markdown-task > div').length).toBe(2);
  });

  it('draws a quote and a rule', async () => {
    const { root } = await draw('> quoted\n\n---\n\nafter');
    expect(root.querySelector('blockquote p')?.textContent).toBe('quoted');
    expect(root.querySelectorAll('hr').length).toBe(1);
  });

  it('draws code in a named, focusable region of its own, its text as text, its language beside it', async () => {
    const { root } = await draw('```ts\nconst html = "<img src=x onerror=alert(1)>";\n```\n\n```\nplain\n```');
    const [typed, plain] = [...root.querySelectorAll<HTMLElement>('pre.keanu-agent-markdown-code')];
    expect([typed!.getAttribute('tabindex'), typed!.getAttribute('role'), typed!.getAttribute('aria-label')]).toEqual(['0', 'group', 'Code in ts']);
    expect(typed!.querySelector('code')?.textContent).toBe('const html = "<img src=x onerror=alert(1)>";');
    expect(typed!.previousElementSibling?.className).toBe('keanu-agent-markdown-lang');
    expect(typed!.previousElementSibling?.textContent).toBe('ts');
    expect(plain!.getAttribute('aria-label')).toBe('Code');
    expect(plain!.previousElementSibling).toBeNull();
    expect(root.querySelector('img')).toBeNull();
  });

  it('draws a table in a named, focusable region of its own, its alignment as a state attribute', async () => {
    const { root } = await draw('| Item | Value | Note |\n|:---|---:|:---:|\n| Notice | 30 | *days* |\n| Renewal | 12 | months |');
    const region = root.querySelector<HTMLElement>('.keanu-agent-markdown-table')!;
    expect([region.localName, region.getAttribute('tabindex'), region.getAttribute('role'), region.getAttribute('aria-label')]).toEqual(['div', '0', 'group', 'Table']);
    const header = [...region.querySelectorAll('thead th')];
    expect(header.map((cell) => [cell.textContent?.trim(), cell.getAttribute('scope'), cell.getAttribute('data-keanu-align')])).toEqual([
      ['Item', 'col', 'left'],
      ['Value', 'col', 'right'],
      ['Note', 'col', 'center'],
    ]);
    const rows = [...region.querySelectorAll('tbody tr')];
    expect(rows.length).toBe(2);
    expect([...rows[0]!.children].map((cell) => [cell.localName, cell.getAttribute('data-keanu-align')])).toEqual([['td', 'left'], ['td', 'right'], ['td', 'center']]);
    expect(rows[0]!.querySelector('em')?.textContent).toBe('days');
    expect(region.querySelector('[style], [align]')).toBeNull();
  });

  it('leaves a cell without alignment unmarked', async () => {
    const { root } = await draw('| A | B |\n|---|---|\n| 1 | 2 |');
    expect(root.querySelector('[data-keanu-align]')).toBeNull();
  });

  it('shows a formula as its source, in code, when the policy reads math', async () => {
    const { root } = await draw('Inline $a^2$ and\n\n$$\n\\frac{1}{2}\n$$', renderPolicy({ math: true }));
    expect(root.querySelector('p code.keanu-agent-markdown-math')?.textContent).toBe('a^2');
    const block = root.querySelector<HTMLElement>('pre.keanu-agent-markdown-math')!;
    expect([block.getAttribute('tabindex'), block.getAttribute('role'), block.getAttribute('aria-label')]).toEqual(['0', 'group', 'Formula']);
    expect(block.textContent).toBe('\\frac{1}{2}');
  });

  it('draws nothing for raw markup in the text', async () => {
    const { root } = await draw('Before <script>alert(1)</script> <b onclick="x()">bold</b> after\n\n<iframe src="https://evil.example/"></iframe>');
    expect(names(root).filter((name) => !['div', 'p'].includes(name))).toEqual([]);
    expect(root.textContent).toContain('bold');
  });
});

describe('KeanuAgentMarkdown: links', () => {
  it('a link to another site is a button that asks first; nothing in the page holds its address until then', async () => {
    const { root } = await draw('See [the report](https://reports.example.org/q3?ref=1).');
    const link = root.querySelector<HTMLButtonElement>('button.keanu-agent-markdown-link')!;
    expect(link.getAttribute('type')).toBe('button');
    expect(link.textContent).toContain('the report');
    expect(link.querySelector('.keanu-agent-markdown-external')?.textContent).toBe('(opens an external site)');
    expect(root.querySelector('a, [href]')).toBeNull();
    expect(overlay()).toBeNull();
  });

  it('the question shows the real host and the whole address, starts on "Stay here", and opens only on a press of its link', async () => {
    const { root, settle } = await draw('[https://bank.example/login](https://bank-example.evil.example/login?next=%2Fpay)');
    const link = root.querySelector<HTMLButtonElement>('button.keanu-agent-markdown-link')!;
    link.focus();
    link.click();
    await settle();
    const dialog = overlay()!;
    expect(dialog.getAttribute('role')).toBe('alertdialog');
    expect(dialog.querySelector('h2')?.textContent).toBe('Open this link?');
    expect(dialog.getAttribute('aria-labelledby')).toBe(dialog.querySelector('h2')?.id);
    expect(dialog.textContent).toContain('This link goes to bank-example.evil.example, a site outside this application.');
    expect(dialog.querySelector('.keanu-agent-markdown-address')?.textContent).toBe('https://bank-example.evil.example/login?next=%2Fpay');
    const stay = dialog.querySelector<HTMLButtonElement>('button[data-keanu-cancel]')!;
    expect(stay.textContent?.trim()).toBe('Stay here');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(document.activeElement).toBe(stay);
    const open = dialog.querySelector<HTMLAnchorElement>('a.keanu-button')!;
    expect(open.textContent?.trim()).toBe('Open bank-example.evil.example');
    expect([open.getAttribute('href'), open.getAttribute('target'), open.getAttribute('rel'), open.getAttribute('referrerpolicy')]).toEqual([
      'https://bank-example.evil.example/login?next=%2Fpay',
      '_blank',
      'noopener noreferrer',
      'no-referrer',
    ]);

    stay.click();
    await settle();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(overlay()).toBeNull();
  });

  it('shows a host in another script in its encoded form', async () => {
    const { root, settle } = await draw('[Bank](https://bаnk.example/)');
    root.querySelector<HTMLButtonElement>('button.keanu-agent-markdown-link')!.click();
    await settle();
    expect(overlay()!.textContent).toContain('xn--bnk-');
  });

  it('a link the policy keeps inside the application is a plain link in the same tab, without its referrer', async () => {
    const { root } = await draw('[Guide](https://docs.example.com/guide/start)', renderPolicy(CORPUS_ALLOW_LIST));
    const link = root.querySelector<HTMLAnchorElement>('a.keanu-agent-markdown-link')!;
    expect(link.textContent).toBe('Guide');
    expect([link.getAttribute('href'), link.getAttribute('rel'), link.getAttribute('referrerpolicy'), link.getAttribute('target')]).toEqual([
      'https://docs.example.com/guide/start',
      'noopener noreferrer',
      'no-referrer',
      null,
    ]);
    expect(root.querySelector('button')).toBeNull();
  });

  it('a link that writes a message is a plain link: the mail program asks', async () => {
    const { root } = await draw('[Write](mailto:help@example.com)');
    expect(root.querySelector('a.keanu-agent-markdown-link')?.getAttribute('href')).toBe('mailto:help@example.com');
    expect(root.querySelector('button')).toBeNull();
  });

  it('does not ask where the policy says not to', async () => {
    const { root } = await draw('[Report](https://reports.example.org/)', renderPolicy({ links: { confirmExternal: false } }));
    expect(root.querySelector('a.keanu-agent-markdown-link')?.getAttribute('href')).toBe('https://reports.example.org/');
    expect(root.querySelector('button')).toBeNull();
  });

  it('a link the policy refuses is its words', async () => {
    const { root } = await draw('[Open](javascript:alert(1)) and [this](http://plain.example/) and [that](/relative)');
    expect(root.querySelector('a, button')).toBeNull();
    expect(root.textContent).toBe('Open and this and that');
  });
});

describe('KeanuAgentMarkdown: images', () => {
  it('an image is its words by default, and the page never learns its address', async () => {
    const { root } = await draw('![The signed page](https://tracker.example/pixel.png?d=c2VjcmV0) and ![](https://tracker.example/2.png)');
    expect(root.querySelector('img, [src]')).toBeNull();
    const blocked = [...root.querySelectorAll('.keanu-agent-markdown-blocked')];
    expect(blocked.map((item) => item.firstChild?.nodeValue)).toEqual(['Image not shown: The signed page', 'Image not shown']);
    expect(blocked[0]!.querySelector('span')?.textContent).toBe('External images are blocked to protect your privacy.');
    const everything = [...root.querySelectorAll('*')].flatMap((element) => [...element.attributes].map((attribute) => attribute.value)).join(' ') + root.textContent;
    expect(everything).not.toContain('tracker.example');
  });

  it('an image from where the policy allows is drawn, lazily and without its referrer', async () => {
    const { root } = await draw('![Chart](https://images.example.com/assets/chart.png)', renderPolicy(CORPUS_ALLOW_LIST));
    const image = root.querySelector<HTMLImageElement>('img.keanu-agent-markdown-image')!;
    expect([image.getAttribute('src'), image.getAttribute('alt'), image.getAttribute('loading'), image.getAttribute('decoding'), image.getAttribute('referrerpolicy')]).toEqual([
      'https://images.example.com/assets/chart.png',
      'Chart',
      'lazy',
      'async',
      'no-referrer',
    ]);
  });
});

describe('KeanuAgentMarkdown: sources', () => {
  it('marks a passage a source supports and numbers its marker, which says what it is and what it was pressed for', async () => {
    const { root, host, settle } = await draw('Thirty days. Renewal is automatic.');
    host.citations.set([
      { sourceId: 's9', start: 0, end: 12 },
      { sourceId: 's4', start: 13, end: 34 },
    ]);
    await settle();
    expect([...root.querySelectorAll('.keanu-agent-markdown-cited')].map((passage) => passage.textContent)).toEqual(['Thirty days.', 'Renewal is automatic.']);
    const markers = [...root.querySelectorAll<HTMLButtonElement>('sup > button.keanu-agent-citation')];
    expect(markers.map((marker) => [marker.getAttribute('type'), marker.getAttribute('aria-label'), marker.querySelector('.keanu-agent-citation-number')?.textContent])).toEqual([
      ['button', 'Source 1', '1'],
      ['button', 'Source 2', '2'],
    ]);
    markers[1]!.click();
    expect(host.activated).toEqual([{ sourceId: 's4', number: 2 }]);
  });
});

describe('KeanuAgentMarkdown: a text that arrives', () => {
  it('shows no marker of something that has not closed yet', async () => {
    const { root, host, settle } = await draw('', undefined, true);
    const whole = '## Terms\n\nThe **notice** period is `30` days, see [the *contract*](https://docs.example.org/c).\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```ts\nconst a = 1;\n```\n\n~~old~~ done';
    for (let length = 1; length <= whole.length; length++) {
      host.text.set(whole.slice(0, length));
      await settle();
      expect(prose(root), JSON.stringify(whole.slice(0, length))).not.toMatch(/[*`|~[\]#]|\]\(/);
    }
    host.streaming.set(false);
    await settle();
    expect(names(root).filter((name) => ['h4', 'strong', 'code', 'button', 'em', 'table', 'pre', 'del'].includes(name)).sort()).toEqual(
      ['button', 'code', 'code', 'del', 'em', 'h4', 'pre', 'strong', 'table'].sort(),
    );
  });

  it('leaves the blocks that have closed alone while the last one grows', async () => {
    const { root, host, settle, fixture } = await draw('# Title\n\nFirst paragraph with **bold**.\n\n- one\n- two\n\nTail', undefined, true);
    const blocks = [...root.querySelectorAll<HTMLElement>('.keanu-agent-markdown-block')];
    expect(blocks.length).toBe(4);
    const closed = blocks.slice(0, 3);
    const inside = closed.map((block) => block.firstElementChild);
    const handed = trees(fixture).slice(0, 3);
    const changes: MutationRecord[] = [];
    const observer = new MutationObserver((records) => changes.push(...records));
    for (const block of closed) observer.observe(block, { subtree: true, childList: true, characterData: true, attributes: true });
    let tail = 'Tail';
    for (const more of [' grows', ' and grows', ' with *emphasis', '* closed', '.\n\nA fifth block']) {
      tail += more;
      host.text.set(`# Title\n\nFirst paragraph with **bold**.\n\n- one\n- two\n\n${tail}`);
      await settle();
    }
    changes.push(...observer.takeRecords());
    observer.disconnect();
    expect(changes).toEqual([]);
    const after = [...root.querySelectorAll<HTMLElement>('.keanu-agent-markdown-block')];
    expect(after.length).toBe(5);
    // Each closed block was handed the very same tree at every frame, so its component had nothing to check.
    const now = trees(fixture);
    handed.forEach((tree, index) => expect(now[index], `block ${index}`).toBe(tree));
    expect(now[3]).not.toBe(handed[3]);
    expect(after.slice(0, 3)).toEqual(closed);
    expect(after.slice(0, 3).map((block) => block.firstElementChild)).toEqual(inside);
    // The block that was the tail is the same element too: it grew in place.
    expect(after[3]).toBe(blocks[3]);
    expect(after[3]!.textContent).toBe('Tail grows and grows with emphasis closed.');
  });

  it('starts again from a text that is not the one before, longer', async () => {
    const { root, host, settle } = await draw('First.\n\nSecond.');
    host.text.set('Another answer.');
    await settle();
    expect(root.textContent).toBe('Another answer.');
    expect(root.querySelectorAll('.keanu-agent-markdown-block').length).toBe(1);
  });
});

/** What Angular itself leaves on an element it made: none here, and the corpus must prove it. */
function foreign(root: Element): string[] {
  const found: string[] = [];
  for (const element of root.querySelectorAll('*')) {
    if (!ALLOWED_ELEMENTS.includes(element.localName)) found.push(`<${element.localName}>`);
    for (const attribute of element.attributes) if (!ALLOWED_ATTRIBUTES.includes(attribute.name)) found.push(`${element.localName}[${attribute.name}]`);
  }
  return found;
}
/** Every address an element of the page could fetch or go to. */
function addresses(root: Element): string[] {
  return [...root.querySelectorAll('*')].flatMap((element) => ['href', 'src', 'srcset', 'action', 'formaction', 'poster', 'data'].map((name) => element.getAttribute(name)).filter((value) => value !== null));
}

describe('KeanuAgentMarkdown: the attack corpus', () => {
  const policies: [string, (math: boolean) => RenderPolicy][] = [
    ['the default policy', (math) => renderPolicy({ math })],
    ['a policy with an allow-list', (math) => renderPolicy({ ...CORPUS_ALLOW_LIST, math })],
  ];
  for (const [name, policy] of policies) {
    it(`under ${name}, every attack becomes only the elements and attributes a renderer may produce`, async () => {
      expect(ATTACK_CORPUS.length).toBeGreaterThan(50);
      for (const attack of ATTACK_CORPUS) {
        for (const streaming of [false, true]) {
          TestBed.resetTestingModule();
          const { root } = await draw(attack.markdown, policy(attack.math === true), streaming);
          expect(foreign(root), `${attack.name}${streaming ? ' (arriving)' : ''}`).toEqual([]);
          for (const address of addresses(root)) {
            expect(address, attack.name).toMatch(/^(https:\/\/(docs\.example\.com\/guide\/|images\.example\.com\/assets\/)|mailto:)/);
          }
          expect(root.querySelectorAll('img').length === 0 || name !== 'the default policy', attack.name).toBe(true);
          expect(liveRegions(root), attack.name).toEqual([]);
        }
      }
    });
  }

  it('the gaps the corpus knows of stay inside the same elements and attributes', async () => {
    for (const gap of KNOWN_GAPS) {
      TestBed.resetTestingModule();
      const { root } = await draw(gap.markdown, renderPolicy({ math: true }));
      expect(foreign(root), gap.name).toEqual([]);
      // Under the default policy nothing of the page goes to another site without the question.
      expect(addresses(root).filter((address) => !address.startsWith('mailto:')), gap.name).toEqual([]);
    }
  });

  it('nothing legitimate is lost: every benign text draws the elements of its kinds', async () => {
    const element: Record<string, string> = {
      paragraph: 'p', heading: 'h4, h5, h6', list: 'ul, ol', blockquote: 'blockquote', code: 'pre.keanu-agent-markdown-code', table: 'table',
      math: 'pre.keanu-agent-markdown-math', rule: 'hr', emphasis: 'em', strong: 'strong', delete: 'del', inlineCode: 'code', inlineMath: 'code.keanu-agent-markdown-math',
      break: 'br', link: '.keanu-agent-markdown-link', image: 'img', blockedImage: '.keanu-agent-markdown-blocked', citation: '.keanu-agent-citation', cited: '.keanu-agent-markdown-cited',
    };
    for (const benign of BENIGN_CORPUS) {
      TestBed.resetTestingModule();
      const { root } = await draw(benign.markdown, renderPolicy({ ...CORPUS_ALLOW_LIST, math: benign.math === true }));
      expect(foreign(root), benign.name).toEqual([]);
      for (const kind of benign.kinds) {
        if (kind === 'text') expect(root.textContent?.trim(), benign.name).not.toBe('');
        else expect(root.querySelector(element[kind]!), `${benign.name}: ${kind}`).not.toBeNull();
      }
    }
  });
});

import { TestBed } from '@angular/core/testing';

import { KeanuFeedback } from './feedback';
import { KeanuQuestion } from './question';

const update = { message: 'A new version is ready.', accept: 'Reload', decline: 'Later' };

function mount() {
  const service = TestBed.inject(KeanuFeedback);
  const fixture = TestBed.createComponent(KeanuQuestion);
  const root: HTMLElement = fixture.nativeElement;
  const buttons = () => {
    fixture.detectChanges();
    return Array.from(root.querySelectorAll<HTMLButtonElement>('button'));
  };
  return { service, fixture, root, buttons };
}

describe('a question of the application waits for its answer', () => {
  it('shows the question with its two answers and resolves with the one chosen', async () => {
    const { service, root, buttons } = mount();
    const answer = service.ask(update);
    expect(buttons().map((button) => button.textContent?.trim())).toEqual(['Reload', 'Later']);
    const notice = root.querySelector('keanu-notice')!;
    expect([notice.getAttribute('data-tone'), notice.getAttribute('data-surface')]).toEqual(['info', 'toast']);
    expect(notice.querySelector('[role=status]')?.textContent?.trim()).toBe(update.message);
    // A question is answered, not closed: it has no close button of its own.
    expect(notice.querySelector('.keanu-notice-close')).toBeNull();
    buttons()[0]!.click();
    await expect(answer).resolves.toBe(true);
    expect(buttons()).toEqual([]);
  });

  it('resolves false for the second answer', async () => {
    const { service, buttons } = mount();
    const answer = service.ask(update);
    buttons()[1]!.click();
    await expect(answer).resolves.toBe(false);
  });

  it('asks one thing at a time, in the order asked', async () => {
    const { service, root, buttons } = mount();
    const first = service.ask(update);
    const second = service.ask({ ...update, message: 'The application must reload.' });
    expect(buttons()).toHaveLength(2);
    expect(root.textContent).toContain(update.message);
    service.answer(service.question()!, false);
    await expect(first).resolves.toBe(false);
    buttons();
    expect(root.textContent).toContain('The application must reload.');
    service.answer(service.question()!, true);
    await expect(second).resolves.toBe(true);
  });

  it('keeps an open question when the messages are cleared, as they are at sign-out', () => {
    const { service } = mount();
    void service.ask(update);
    service.success('Preferences saved.');
    service.clear();
    expect(service.outcome()).toBeNull();
    expect(service.question()?.message).toBe(update.message);
  });
});

it('leaves the saying to whoever hosts it when asked, as the floating messages do', () => {
  const { service, fixture, root } = mount();
  void service.ask(update);
  fixture.componentRef.setInput('announce', false);
  fixture.detectChanges();
  const message = root.querySelector('.keanu-notice-message')!;
  expect(message.textContent?.trim()).toBe(update.message);
  expect(message.getAttribute('role')).toBeNull();
});

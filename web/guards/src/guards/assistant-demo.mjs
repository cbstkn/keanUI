/** Interaction tests for the local data, timers and branches shared by both assistant examples. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

const turn = (panel, role) => panel.locator(`.keanu-assistant-turn[data-role="${role}"]`);
const action = (scope, name) => scope.locator(`[data-action="${name}"]`);
const body = (scope) => scope.locator('.keanu-assistant-body');
async function streamReply(panel) {
  await panel.locator('[role=log][aria-busy=true]').waitFor();
  await panel.locator('[role=log][aria-busy=false]').waitFor();
}

// A click can finish before the adapter commits the new turn and its descendants.
async function switchBranch(scope, direction, position) {
  await action(scope, direction).click();
  await scope.locator('.keanu-assistant-branch').getByText(position, { exact: true }).waitFor();
}

export function assistantDemo(getGallery) {
  async function example(layout, exercise, width = 1120) {
    const gallery = getGallery();
    const page = await gallery.page({ viewport: { width, height: 720 } });
    try {
      await page.goto(`${gallery.origin}/en/?embed=assistant&layout=${layout}`);
      const panel = page.locator(`.keanu-assistant[data-layout="${layout}"]`);
      await panel.waitFor();
      await exercise(panel, page);
      assert.deepEqual(page.errors, []);
    } finally {
      await page.context().close();
    }
  }

  test('editing, retrying and forking keep the earlier branches and their replies', async () => {
    await example('chat', async (panel) => {
      const first = turn(panel, 'user').first();
      const answer = turn(panel, 'assistant').first();
      const original = await body(first).innerText();
      const initial = await body(answer).innerText();
      const field = panel.locator('.keanu-assistant-composer textarea');
      await field.fill('Save this follow-up');
      await field.press('Enter');
      await streamReply(panel);
      await action(first, 'edit').click();
      await panel.locator('.keanu-assistant-editor textarea').fill('Review the milestones');
      await action(first, 'save').click();
      await streamReply(panel);
      assert.equal(await body(first).innerText(), 'Review the milestones');
      assert.equal(await turn(panel, 'user').count(), 1);
      await switchBranch(first, 'previous', '1 / 2');
      assert.equal(await body(first).innerText(), original);
      assert.equal(await body(turn(panel, 'user').last()).innerText(), 'Save this follow-up');
      await switchBranch(first, 'next', '2 / 2');
      assert.equal(await body(first).innerText(), 'Review the milestones');
      await switchBranch(first, 'previous', '1 / 2');
      await action(answer, 'retry').click();
      await streamReply(panel);
      assert.notEqual(await body(answer).innerText(), initial);
      await switchBranch(answer, 'previous', '1 / 2');
      assert.equal(await body(answer).innerText(), initial);
      assert.equal(await turn(panel, 'user').count(), 2);
      await action(answer, 'fork').click();
      await answer.locator('.keanu-assistant-branch').getByText('3 / 3', { exact: true }).waitFor();
      assert.equal(await turn(panel, 'user').count(), 1);
      await field.fill('Different follow-up');
      await field.press('Enter');
      await streamReply(panel);
      await switchBranch(answer, 'previous', '2 / 3');
      await switchBranch(answer, 'previous', '1 / 3');
      assert.equal(await body(turn(panel, 'user').last()).innerText(), 'Save this follow-up');
      await switchBranch(answer, 'next', '2 / 3');
      await switchBranch(answer, 'next', '3 / 3');
      assert.equal(await body(turn(panel, 'user').last()).innerText(), 'Different follow-up');
    });
  });

  test('suggestions stream a reply, stop retains its partial text, and feedback and copying work', async () => {
    await example('workbench', async (panel, page) => {
      await page.context().grantPermissions(['clipboard-write', 'clipboard-read']);
      const first = turn(panel, 'assistant').first();
      await first.locator('.keanu-assistant-steps summary').click();
      await first.locator('.keanu-assistant-tool').first().waitFor();
      await action(first, 'up').click();
      await first.locator('[data-action="up"][aria-pressed=true]').waitFor();
      assert.equal(await action(first, 'up').getAttribute('aria-pressed'), 'true');
      await action(first, 'down').click();
      await first.locator('[data-action="down"][aria-pressed=true]').waitFor();
      assert.equal(await action(first, 'up').getAttribute('aria-pressed'), 'false');
      assert.equal(await action(first, 'down').getAttribute('aria-pressed'), 'true');
      await first.locator('.keanu-copy-feedback button').first().click();
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), await body(first).innerText());
      const suggestion = panel.locator('.keanu-assistant-suggestions button').first();
      const text = await suggestion.innerText();
      await suggestion.click();
      await panel.locator('[role=log][aria-busy=true]').waitFor();
      assert.equal(await body(turn(panel, 'user').last()).innerText(), text);
      const reply = turn(panel, 'assistant').last();
      await body(reply).waitFor();
      await panel.locator('.keanu-assistant-composer button').click();
      await panel.locator('[role=log][aria-busy=false]').waitFor();
      const stopped = await body(reply).innerText();
      assert.ok(stopped.length > 0);
      await action(reply, 'retry').click();
      await streamReply(panel);
      await switchBranch(reply, 'previous', '1 / 2');
      assert.equal(await body(reply).innerText(), stopped);
    });
  });

  test('sidecar drafts a handoff from the live checklist and inserts only a current, approved version', async () => {
    for (const width of [320, 1120]) {
      await example('sidecar', async (panel, page) => {
        const plan = page.locator('[data-gallery=project]');
        const draft = plan.getByRole('button', { name: 'Draft a handoff' });
        const note = plan.locator('[data-gallery=handoff]');
        const decision = panel.getByRole('group', { name: 'Insert this handoff in the plan?' });
        assert.equal(await draft.count(), 1);
        await draft.click();
        await decision.waitFor();
        assert.equal(await note.count(), 0);
        await plan.getByRole('checkbox').first().check();
        await decision.waitFor({ state: 'hidden' });
        await draft.click();
        await decision.getByRole('button', { name: 'Reject' }).click();
        assert.equal(await note.count(), 0);
        await draft.click();
        await decision.getByRole('button', { name: 'Approve' }).click();
        await note.waitFor();
        assert.equal(await plan.getByText('Thursday reminder').count(), 0);
        assert.match(await note.innerText(), /Send the review notes/);
        assert.doesNotMatch(await note.innerText(), /Check the draft/);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        await plan.getByRole('button', { name: 'Remove handoff' }).click();
        await note.waitFor({ state: 'hidden' });
        assert.ok(await draft.isEnabled());
      }, width);
    }
  });

  test('sidecar and floating share a real project at desktop and phone widths', async () => {
    for (const width of [320, 1120]) {
      for (const layout of ['sidecar', 'floating']) {
        await example(layout, async (panel, page) => {
          const project = page.locator('[data-gallery=project]');
          await project.waitFor();
          await project.getByRole('checkbox').first().check();
          if (layout === 'floating') {
            const toggle = panel.locator('.keanu-assistant-toggle');
            assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
            await toggle.click();
            await panel.locator('[role=log]').waitFor();
            await toggle.click();
            await panel.locator('[role=log]').waitFor({ state: 'hidden' });
            assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
            assert.ok(await project.getByRole('checkbox').first().isChecked());
            await toggle.click();
            await panel.locator('[role=log]').waitFor();
            assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight));
          }
          await panel.locator('.keanu-assistant-composer').waitFor();
          if (width > 1000 && layout === 'sidecar') {
            const content = await project.boundingBox();
            const chat = await panel.boundingBox();
            assert.ok(content.x + content.width <= chat.x);
          }
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        }, width);
      }
    }
  });
}

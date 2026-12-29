import { expect, type Page, test } from '@playwright/test';
import { localEndpoint } from '../test/backend/local-endpoint';
import { cleanUp, newPerson, teamName } from '../test/backend/stack';
import { axe, status } from './helpers';

test.skip(!localEndpoint(), 'Needs the local backend: aws amplifygen3 local run');
test.afterAll(cleanUp);

const createAccount = async (page: Page, tag: string) => {
  const { email, password } = newPerson(tag);
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
};

test('two people share the records, and a merge never erases what the other one just wrote', async ({
  page: office,
  browser,
}, testInfo) => {
  test.setTimeout(60_000);
  await office.goto('/');
  await createAccount(office, 'office');
  await expect(office.getByLabel('Name your team')).toBeVisible();
  await axe(office);
  await office.screenshot({ path: testInfo.outputPath('new-team.png') });
  await office.getByLabel('Name your team').fill(teamName('North kitchen'));
  await office.getByRole('button', { name: 'Create the team' }).click();
  await expect(office.getByText('Everyone in the team sees these records.')).toBeVisible();

  const invite = office.getByRole('button', { name: 'Invite someone' });
  await invite.press('Enter');
  await expect(invite).toHaveAttribute('aria-expanded', 'true');
  const link = await office.getByLabel(/Anyone with this link can join/).inputValue();
  await axe(office);
  await office.screenshot({ path: testInfo.outputPath('team.png') });

  const elsewhere = await browser.newContext();
  const helper = await elsewhere.newPage();
  await helper.goto(link);
  await expect(helper.getByText('You have been invited to a team.')).toBeVisible();
  expect(helper.url()).not.toContain('join');
  await createAccount(helper, 'helper');
  await helper.getByRole('button', { name: 'Join the team' }).click();
  await expect(helper.getByText('Everyone in the team sees these records.')).toBeVisible();

  // The office prints; the page comes back and a photo of it is read.
  const sent: string[] = [];
  office.on('request', (request) => sent.push(request.postData() ?? ''));
  await office.getByRole('button', { name: 'Make the page' }).click();
  await office.getByRole('button', { name: 'Fill in an example and read it' }).click();
  await office.getByLabel('Note for the next visit: what does it say?').fill('Knock on the window');
  const merge = office.getByRole('button', { name: 'Merge into the records' });
  await expect(merge).toBeEnabled();

  await office
    .getByRole('region', { name: '2. Bring the page back' })
    .screenshot({ path: testInfo.outputPath('return.png') });

  // While the office checks the ink, the helper changes the same note.
  const theirs = helper.getByLabel('Note for the next visit, Ines Carvalho');
  await theirs.fill('Key is with the neighbour');
  await theirs.press('Tab');
  await status(helper, 'Saved.');

  await merge.click();
  await status(office, 'The records changed while you were checking.');
  await expect(merge).toBeDisabled();
  await expect(office.getByRole('radio', { name: 'Key is with the neighbour' })).toBeVisible();
  await office.getByRole('radio', { name: 'Knock on the window' }).check();
  await merge.click();
  await status(office, 'Merged. 5 changes written');

  await helper.reload();
  await expect(theirs).toHaveValue('Knock on the window');
  await expect(helper.getByLabel('Delivered, Ruth Abbott')).toBeChecked();
  // Marks and text are shared. The picture is not: it would weigh far more than this.
  expect(Math.max(...sent.map((body) => body.length))).toBeLessThan(10_000);

  await office.getByRole('button', { name: 'Sign out' }).click();
  await expect(office.getByText('This is the demo, and it stays in your browser.')).toBeVisible();
  await expect(office.getByLabel('Note for the next visit, Ines Carvalho')).toHaveValue(
    'Key under the blue pot',
  );
  await elsewhere.close();
});

test('an invitation nobody made is explained', async ({ page }) => {
  await page.goto(`/#join=${'0'.repeat(32)}`);
  await createAccount(page, 'lost');
  await page.getByRole('button', { name: 'Join the team' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'does not match any team' })).toBeVisible();
});

test('the demo keeps working when the backend does not answer', async ({ page }) => {
  await page.route(`${localEndpoint() ?? ''}/**`, (route) => route.abort());
  await page.goto('/');
  await expect(page.getByText('Team sign-in is not available right now.')).toBeVisible({ timeout: 40_000 });
  await page.getByRole('button', { name: 'Make the page' }).click();
  await status(page, 'is ready');
});

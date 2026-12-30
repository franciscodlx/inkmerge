import { expect, type Page, test } from '@playwright/test';
import { localEndpoint } from '../test/backend/local-endpoint';
import { cleanUp, newPerson, teamName } from '../test/backend/stack';
import { axe, fitsSmallPhone, status } from './helpers';

test.skip(!localEndpoint(), 'Needs the local backend: aws amplifygen3 local run');
test.afterAll(cleanUp);

const createAccount = async (page: Page, tag: string, name = '') => {
  const { email, password } = newPerson(tag);
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel(/^Name/).fill(name);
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
  await createAccount(office, 'office', 'Ana');
  await expect(office.getByLabel('Name your team')).toBeVisible();
  await axe(office);
  await fitsSmallPhone(office);
  await office.screenshot({ path: testInfo.outputPath('new-team.png') });
  await office.getByLabel('Name your team').fill(teamName('North kitchen'));
  await office.getByRole('button', { name: 'Create the team' }).click();
  await expect(office.getByText('Everyone in the team sees these records.')).toBeVisible();

  const invite = office.getByRole('button', { name: 'Invite someone' });
  await invite.press('Enter');
  await expect(invite).toHaveAttribute('aria-expanded', 'true');
  const link = await office.getByLabel(/Anyone with this link can join/).inputValue();
  await axe(office);
  await fitsSmallPhone(office);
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
  // Marks, text and the ink of five cells are shared. The picture of the page is not: it weighs far more.
  expect(Math.max(...sent.map((body) => body.length))).toBeLessThan(25_000);

  // The helper sees who merged it and the ink behind it, and undoes it without erasing a later change.
  const meal = helper.getByLabel('Note for the next visit, Ruth Abbott');
  await expect(meal).toHaveValue('Ring twice');
  await theirs.fill('Moved to the back door');
  await theirs.press('Tab');
  await status(helper, 'Saved.');
  await helper.getByText('What was merged').click();
  await expect(helper.getByText(/, by Ana$/)).toBeVisible();
  await expect(helper.getByRole('img', { name: /^Ink for Note/ })).toBeVisible();
  await axe(helper);
  await fitsSmallPhone(helper);
  await helper.getByRole('button', { name: 'Undo this merge' }).press('Enter');
  await status(helper, 'Undid 4 of 5 changes.');
  await expect(helper.getByRole('heading', { name: /^Page / })).toBeFocused();
  await expect(theirs).toHaveValue('Moved to the back door');
  await expect(helper.getByLabel('Delivered, Ruth Abbott')).not.toBeChecked();

  // A second list sits next to the first, and the other person can open both.
  await office.getByText('Use your own list').click();
  await office.getByLabel(/Choose a CSV file/).setInputFiles({
    name: 'Tool loans.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Tool,Returned\nDrill,no\nSaw,no'),
  });
  await office.getByRole('button', { name: 'Use this list' }).click();
  await status(office, 'Tool loans is ready, and the team can see it.');
  await office.getByLabel('Returned, Saw').check();
  await status(office, 'Saved.');
  await axe(office);
  await fitsSmallPhone(office);
  await helper.reload();
  await expect(helper.getByLabel('Returned, Saw')).toBeChecked();
  await helper.getByRole('combobox', { name: 'List' }).selectOption('Tuesday lunch round, North side');
  await expect(theirs).toHaveValue('Moved to the back door');

  await office.getByRole('button', { name: 'Sign out' }).click();
  await expect(office.getByText('This is the demo, and it stays in your browser.')).toBeVisible();
  await expect(office.getByLabel('Note for the next visit, Ines Carvalho')).toHaveValue(
    'Key under the blue pot',
  );
  await elsewhere.close();
});

test('the handwriting is suggested, and nothing merges until a person agrees', async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  await page.goto('/');
  await createAccount(page, 'reader');
  await page.getByLabel('Name your team').fill(teamName('Reading room'));
  await page.getByRole('button', { name: 'Create the team' }).click();
  await page.getByRole('button', { name: 'Make the page' }).click();
  await page.getByRole('button', { name: 'Fill in an example and read it' }).click();

  const read = page.getByRole('button', { name: 'Read the handwriting' });
  const note = page.getByLabel('Note for the next visit: what does it say?');
  const merge = page.getByRole('button', { name: 'Merge into the records' });

  // The model is down: say so, and let the person type.
  await page.route('**/api/readings', (route) => route.fulfill({ status: 503, json: {} }), { times: 1 });
  await read.click();
  await status(page, 'could not be read right now');
  await expect(note).toHaveValue('');

  // The day is spent.
  await page.route('**/api/readings', (route) => route.fulfill({ status: 429, json: {} }), { times: 1 });
  await read.click();
  await status(page, 'readings are used up');

  // Too hard to read.
  await page.route('**/api/readings', (route) => route.fulfill({ json: { note: null } }), { times: 1 });
  await read.click();
  await expect(page.getByText('Could not read it. Type what it says.')).toBeVisible();

  await read.click();
  await expect(note).toHaveValue('Knock on the window');
  await status(page, '1 of 1 note read');
  await expect(merge).toBeDisabled();
  await axe(page);
  await fitsSmallPhone(page);
  await page.getByRole('region', { name: '3. Merge the ink' }).screenshot({
    path: testInfo.outputPath('suggested.png'),
  });

  await page.getByRole('button', { name: /^Looks right/ }).press('Enter');
  await expect(note).toBeFocused();
  await expect(merge).toBeEnabled();
});

test('nobody reads handwriting without signing in', async ({ page, request }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Make the page' }).click();
  await page.getByRole('button', { name: 'Fill in an example and read it' }).click();
  await expect(page.getByLabel('Note for the next visit: what does it say?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Read the handwriting' })).toHaveCount(0);
  expect((await request.post('/api/readings', { data: Buffer.from('x') })).status()).toBe(401);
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

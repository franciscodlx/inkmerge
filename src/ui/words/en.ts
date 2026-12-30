const plural = (count: number, one: string, many = `${one}s`): string =>
  `${count} ${count === 1 ? one : many}`;

/** Everything the app says. Spanish must say the same things: TypeScript checks that nothing is missing. */
export const en = {
  title: 'Inkmerge: your clipboard is a branch',
  language: 'Language',
  hero: {
    heading: 'Your clipboard is a branch.',
    lead: 'Volunteers write on paper. The office keeps changing the records. Photograph the page when it comes back, and Inkmerge combines both without losing a change.',
    printed: 'Key under the blue pot',
    pen: 'Knock on the window',
    record: 'Key is with the neighbour',
  },
  sides: { printed: 'The page said', pen: 'The pen wrote', record: 'The record says now' },
  unreachable: 'The records could not be reached. Check your connection and try again.',

  lost: {
    heading: 'This page is not here.',
    lead: 'The address may be incomplete.',
    home: 'Go to Inkmerge',
  },
  failed: {
    heading: 'Something went wrong.',
    lead: 'What you had already saved is still there.',
    again: 'Try again',
  },

  account: {
    label: 'Account',
    checking: 'Checking whether you are signed in. The demo below is ready.',
    unavailable: 'This is the demo, and it stays in your browser. Team sign-in is not available right now.',
    demo: 'This is the demo, and it stays in your browser. Sign in to share live records with your team.',
    invitedOut: 'You have been invited to a team. Sign in or create an account to join it.',
    invited: 'You have been invited to a team.',
    signIn: 'Sign in',
    signUp: 'Create an account',
    signOut: 'Sign out',
    join: 'Join the team',
    notNow: 'Not now',
    badInvitation: 'This invitation does not match any team. Ask for a new link.',
    teamLimit: 'You are already in 5 teams, which is the limit.',
    teamUnreachable: 'The team records could not be reached. Check your connection and try again.',
    nameTeam: 'Name your team',
    createTeam: 'Create the team',
    createTeamHelp: 'It starts with the example round, and you can invite people by link.',
    team: 'Team',
    shared: 'Everyone in the team sees these records.',
    invite: 'Invite someone',
    inviteLink: (team: string) => `Anyone with this link can join ${team}`,
    copy: 'Copy the link',
    copied: 'Copied',
  },

  lists: {
    pick: 'List',
    demoEffect: 'It replaces the list in this browser, so download that one first if you need it.',
    teamEffect: 'It is added next to your team’s other lists.',
    ready: (title: string) => `${title} is ready.`,
    readyForTeam: (title: string) => `${title} is ready, and the team can see it.`,
    exampleBack: 'The example is back.',
    noRoom: 'This browser has no room left for the list.',
    limit: 'Your team already has 20 lists, which is the limit.',
    notSaved: 'Your list was not saved. Check your connection and try again.',
    opening: 'Opening your list…',
  },

  records: {
    label: 'Records',
    heading: '1. Print the records',
    loading: 'Loading the records…',
    tryAgain: 'Try again',
    exampleLead:
      'This is today’s delivery round. Change anything you like, then make a page for the volunteer.',
    lead: 'Change anything you like, then make the pages to take along.',
    make: (pages: number) => (pages === 1 ? 'Make the page' : `Make ${pages} pages`),
    print: (pages: number, id: string) => (pages === 1 ? `Print page ${id}` : `Print ${pages} pages`),
    ready: (pages: number, id: string) =>
      pages === 1 ? `Page ${id} is ready.` : `${pages} pages are ready.`,
    download: 'Download as CSV',
    startOver: 'Start the demo over',
    saved: 'Saved.',
    movedFirst: 'Someone else changed that first, so yours was not saved. The table shows what it says now.',
    notSaved: 'Your change was not saved. Check your connection and try again.',
  },

  ownList: {
    summary: 'Use your own list',
    choose: 'Choose a CSV file, saved from any spreadsheet',
    help: 'The file is read on this device. Its first line names the columns, and its first column names each row.',
    name: 'Name of the list',
    unnamed: 'My list',
    columns: 'What is each column for?',
    sample: (value: string) => `For example: ${value}`,
    empty: 'Empty in every row',
    first: 'Printed. It names each row.',
    uses: { context: 'Print only', check: 'Tick box', text: 'Written note', 'left-out': 'Leave out' },
    use: 'Use this list',
    size: (rows: number, pages: number) => `${plural(rows, 'row')}, ${plural(pages, 'page')}.`,
    row: (number: number) => `Row ${number}`,
    column: (number: number) => `Column ${number}`,
    tooWide: 'These columns do not fit across a page. Leave some out.',
    nothingToWrite: 'Choose at least one tick box or written note, so there is something to fill in by hand.',
    notText: 'That is not a CSV file. In your spreadsheet, choose “Save as” or “Download” and pick CSV.',
    noRows: 'That file needs a first line with the column names, and at least one row below it.',
    tooManyRows: (rows: number, most: number) =>
      `That file has ${rows} rows. A list holds up to ${most}, so split it first.`,
    longRow: (row: number) =>
      `Row ${row} has too much text for a printed page. Shorten it and choose the file again.`,
    yes: 'yes',
    no: 'no',
  },

  back: {
    heading: '2. Bring the page back',
    lead: 'Keep editing the table above while the paper is out. Both sides are compared when it returns.',
    exampleLead:
      'The page is out on the road and the phone rings. Edit the table above, or let us make two changes the volunteer cannot know about.',
    office: 'Make two office changes',
    officeDone: 'Changed the note for Ines Carvalho and the meal for Joan Petrie.',
    photo: 'Photograph the printed page, or choose pictures of one or more pages',
    noPrinter: 'No printer? Write on the page here. It goes through the same reader as a photo.',
    pickPage: 'Page to write on',
    pageOf: (number: number, of: number) => `Page ${number} of ${of}`,
    fillIn: 'Fill in an example and read it',
    readMine: 'Read what I wrote',
    clear: 'Clear the pen',
    canvas: (id: string) =>
      `Page ${id}. Draw on it with a mouse, finger or stylus, or use the buttons above.`,
    reading: (pictures: number) => (pictures === 1 ? 'Reading the page…' : `Reading ${pictures} pictures…`),
    read: (id: string) => `Read page ${id}.`,
    readMany: (pages: number) => `Read ${plural(pages, 'page')}.`,
    unusable: (bad: number, all: number) => `${bad} of ${all} pictures could not be used.`,
    notAPicture: 'That file could not be opened as a picture. Use a JPEG or PNG photo of the page.',
    noMarkers:
      'No Inkmerge page in this picture. Fit the whole page in the frame, with its square codes in the corners.',
    corners: { A: 'top left', B: 'top right', C: 'bottom right', D: 'bottom left' },
    missing: (corners: string) => `Take it again with these corners in view: ${corners}.`,
    several: 'There is more than one page in this picture. Photograph them one at a time.',
    unknown: (id: string) =>
      `Page ${id} was not made from this list. Open the list, or the team, that printed it.`,
    notFlat:
      'The page is bent or folded, so a mark could land on the wrong person. Lay it flat and take it again.',
  },

  phone: {
    open: 'Continue on your phone',
    help: 'Scan this with your phone, then photograph the page there. The phone gets its own copy of this page. Nothing is sent to a server.',
    stays: 'What you merge on the phone stays on the phone. To share live records, create a team.',
    code: (id: string) => `Code that opens page ${id} on a phone`,
    tooLong: 'This page has too much text to fit in a code. To use a phone, sign in and create a team.',
    arrived: (id: string) => `Page ${id} is ready on this device. Photograph it below.`,
    asks: (title: string) =>
      `This link brings a printed page of “${title}”. Opening it replaces the list in this browser.`,
    openPage: 'Open the page',
    signedIn: 'This link brings a page from the demo. Sign out to open it.',
    broken: 'This link does not hold a page. Make a new code and scan it again.',
  },

  review: {
    heading: '3. Merge the ink',
    place: (number: number, of: number, left: number) =>
      `Page ${number} of ${of}${left > 0 ? `, and ${left} more to check after this one` : ''}.`,
    nothing: 'Nobody wrote on this page, so there is nothing to merge.',
    marks: (count: number) => `The pen left ${plural(count, 'mark')}. Check each one against its picture.`,
    readInk: 'Read the handwriting',
    readInkHelp: 'Sends only the pictures of the notes.',
    readingNotes: (count: number) => `Reading ${plural(count, 'note')}…`,
    usedUp: 'Today’s readings are used up. Type the notes that are left.',
    cannotRead: 'The handwriting could not be read right now. Type the notes that are left.',
    notesRead: (read: number, all: number) =>
      `${read} of ${plural(all, 'note')} read. Check each one against its picture.`,
    stale: (printed: string, column: string, now: string) =>
      `The page said “${printed}” for ${column}. It is now “${now}”.`,
    ticked: 'Ticked',
    unticked: 'Empty box',
    blank: 'Nothing',
    merge: 'Merge into the records',
    keepsInk: 'The team keeps a picture of each mark, not of the page.',
    typeNotes: (count: number) =>
      `Type what ${count} handwritten ${count === 1 ? 'note says' : 'notes say'} to continue.`,
    checkNotes: (count: number) => `Check ${count} suggested ${count === 1 ? 'note' : 'notes'} to continue.`,
    chooseSides: (count: number) => `Choose a side for ${plural(count, 'conflict')} to continue.`,
    changesReady: (count: number) => `${plural(count, 'change')} ready.`,
    picture: (column: string, name: string) => `Picture of ${column} for ${name}`,
    faint: '(faint mark, please check)',
    whatDoesItSay: (column: string) => `${column}: what does it say?`,
    suggested: 'Suggested. Check it against the picture.',
    unclear: 'Could not read it. Type what it says.',
    looksRight: 'Looks right',
    looksRightFor: (column: string, name: string) => `Looks right: ${column} for ${name}`,
    conflict: 'Both sides changed this. Which one is right?',
    outcome: {
      apply: 'Nobody changed this since printing, so the pen wins.',
      already: 'The record already says this.',
      'row-gone': 'This person was removed while the page was out. Nothing will be written.',
    },
    movedMeanwhile: 'The records changed while you were checking. Nothing was written yet: look again.',
    merged: (changes: number, left: number) =>
      `Merged. ${plural(changes, 'change')} written to the records.${left > 0 ? ` ${left} more to check.` : ''}`,
  },

  history: {
    summary: 'What was merged',
    help: 'Every page that came back, with the ink behind each change.',
    loading: 'Loading the history…',
    empty: 'Nothing yet. Pages you merge will appear here.',
    page: (id: string) => `Page ${id}`,
    by: (name: string) => `by ${name}`,
    you: 'you',
    someone: 'someone in the team',
    before: 'Before',
    now: 'Pen',
    ink: (column: string, name: string) => `Ink for ${column}, ${name}`,
    changes: (count: number) => `${plural(count, 'change')}.`,
    undo: 'Undo this merge',
    undone: (done: number, all: number) => `Undid ${done} of ${plural(all, 'change')}.`,
    undoneBy: (name: string, when: string) => `Undone by ${name}, ${when}.`,
    kept: (cells: string, count: number) =>
      `Changed again later, so ${count === 1 ? 'it stays' : 'they stay'} as ${count === 1 ? 'it is' : 'they are'}: ${cells}.`,
    already: 'Somebody had already undone this merge.',
    older: 'Show older',
  },

  paper: {
    locale: 'en-US',
    page: 'Page',
    of: 'of',
    code: 'code',
    printed: 'printed',
    instruction: 'Tick a box or write below the dotted line. Leave the rest blank.',
  },
};

export type Words = typeof en;

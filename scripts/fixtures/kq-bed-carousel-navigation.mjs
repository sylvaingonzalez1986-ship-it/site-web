// Some stand-alone bed fixtures still show individual commands. Only rotate
// the carousel in Mon bac, and let the caller activate the real command.
export async function selectKqBedCarouselCommand(page, command, press) {
  const carousel = 'dialog[data-bed-ecosystem][open] [data-bed-command-carousel]';
  if (!await page.$(carousel)) return;
  for (let step = 0; step < 3; step++) {
    if (await page.$(carousel + '[data-bed-command="' + command + '"]')) return;
    await press(carousel + ' [data-bed-command-next]');
  }
  throw new Error('Commande introuvable dans Mon bac : ' + command);
}

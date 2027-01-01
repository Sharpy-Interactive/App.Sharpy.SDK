import recap, { type RecapScope, type RecapClient, type RecapReadResult } from '@sharpichka/sdk/recap';
const scope: RecapScope = recap.scopes.getCurrentSeason;
const client: RecapClient = recap.bind({ getCurrentSeason: () => ({status: 'unavailable'}) }, value => value === scope, 2027);
const projection: Promise<RecapReadResult> = client.getCurrentSeason();
void projection;
// @ts-expect-error no account selector
client.getCurrentSeason('target-account');
// @ts-expect-error no caller-supplied playlist
client.createTopTracksPlaylist('other-playlist');
// @ts-expect-error no upload destination
client.prepareShareCard('https://example.org/');
// @ts-expect-error broad read scope not part of recap
const broad: RecapScope = 'music:recap:all:read';
void broad;

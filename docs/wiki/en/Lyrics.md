# Lyrics providers

Use `@sharpichka/sdk/lyrics` to describe a recording and resolve a provider without coupling any UI, credential or database to the SDK. A provider is enabled only after the trusted host configures it and verifies use rights.

```ts
import lyrics, { bestLyricsRepresentation } from '@sharpichka/sdk/lyrics';

const lrclib = lyrics.createLrcLibProvider({
  client: 'MyPlayer 1.0 (https://example.invalid)',
  request: (url, init) => fetch(url, init),
  authorize: async recording => myRightsStore.mayDisplay(recording),
});
const boidu = lyrics.createBoiduProvider({
  request: (url, init) => fetch(url, init),
  authorize: async recording => myRightsStore.mayDisplayBetterLyrics(recording),
});
const resolver = lyrics.createResolver({ providers: [lrclib, boidu] });
const result = await resolver.resolve({
  title: 'Example title', artist: 'Example artist', album: 'Example release',
  durationSeconds: 120,
}, 'auto');
if (result.status === 'found') {
  const content = bestLyricsRepresentation(result.record);
  // Render as data, preserving credits, rights and timing; never use raw HTML.
}
```

Auto tries only configured providers and prefers synchronized content to a
plain-text fallback. Explicit source selection never switches providers.
Matching keeps meaningful live/remix/version text; artist and title must
match, known durations must be within 3.5 seconds, and synchronized results
cannot replace a known-duration recording with unknown-duration metadata.
Cancellation and per-provider deadlines bound fallback. Successful records
may be cached in a bounded **memory-only** cache when the provider permits it;
licensed Musixmatch and Boidu records are non-cacheable by default. Never share
a resolver across authorization contexts. Call `clearCache()` when revoking
access or discard the resolver when changing accounts.

A result contains an opaque provider identifier when available, recording
metadata, credits and representations. LRC with explicit word markers, TTML
with timed spans and LRCLIB's word-synced Lyricsfile are retained; timings are
not fabricated. TTML and YAML are inert data: use a safe parser, never
inject them into HTML or execute active content.

## Migration of manual search and edits

LRCLIB uses the documented **beta v2 metadata-only search**. Call
`lrclib.search(query, signal)` for bounded discovery, and
`lrclib.getSelection(candidate, signal)` for the exact chosen ID and recording.
A beta outage does not fall back to bulk lyric text. The current platform can
reuse its established cleaned search candidates and translations. Stable
`LyricsPreference` values can back a source selector; show only registered
providers as configured, and keep credit near the lyrics.

`LyricsEditDraft` describes user-owned edits. Keep the existing trusted
Sharpy edit authorization, owner/revision fence and validation at the host.
The SDK does not publish to third parties or overwrite provider text.

## Provider availability (reviewed January 1, 2027)

| Provider | Integration |
| --- | --- |
| LRCLIB | Documented no-key lookup and optional registration. App identification and Retry-After required. Lyricsfile word timing retained as opaque data. |
| Boidu / Better Lyrics | Public cache-hit-only GET. Exact title, artist, album and duration required; only an explicit HIT is accepted. No fresh-fetch key, privileged cache endpoint, or cache priming. The cache key binds the submitted metadata; no independent provider track ID is fabricated. |
| Musixmatch | Private licensed API transport. Server key, licensed full-text approval, recording match and copyright/pixel display required; don't cache results. |
| Genius / LyricsGenius | Metadata/link-only until an authorized full-text API is confirmed. |
| Unison | Not available to Sharpy by default: the published Nov 13, 2026 terms exclude businesses, and eligible open-source apps must be fully open-source with free lyrics and cite the service and submitter. |
| LyricsPlus, YouTube Music, NetEase, QQ Music, Kugou, Lyrics.ovh | No authorized full-text use established for Sharpy; do not scrape or impersonate provider clients. |
| LyricFind | Partner API and contract required; no invented endpoint. |
| Local | Trusted user-owned input through host permission checks. |

References: [LRCLIB API](https://lrclib.net/docs), [LRCLIB terms](https://lrclib.net/terms),
[Better Lyrics API](https://docs.betterlyrics.org/reference/get-lyrics),
[Better Lyrics authentication](https://docs.betterlyrics.org/docs/authentication),
[Unison terms and attribution](https://docs.betterlyrics.org/unison),
[Musixmatch official API](https://www.postman.com/musixmatch-dev/musixmatch-apis/collection/pqm8o6w/lyrics-api).
API accessibility is not a grant of rights over the lyrics. The host decides
whether each recording and surface may display the text. Keep secrets in
private integrations only.

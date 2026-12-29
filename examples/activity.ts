import activities from '@sharpichka/sdk/activities';
import en from './locales/en.json' with { type: 'json' };
import ru from './locales/ru.json' with { type: 'json' };
import uk from './locales/uk.json' with { type: 'json' };
import be from './locales/be.json' with { type: 'json' };

export const winterPuzzle = activities.define({
  id: 'winter-puzzle',
  locales: { en, ru, uk, be },
  views: ['overview', 'game'],
  immersiveViews: ['game'],
  scopes: ['activity:launch:account'],
  availability: {
    kind: 'seasonal',
    startsAt: new Date(Date.UTC(2026, 11, 1)),
    endsAt: new Date(Date.UTC(2027, 0, 15)),
  },
});

// Metadata only. Save JSON at sharpy.activity.json; the host reviews immutable revisions.
export const manifest = JSON.stringify(winterPuzzle, null, 2);

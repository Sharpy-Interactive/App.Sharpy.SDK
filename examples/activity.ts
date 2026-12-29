import activities from '@sharpichka/sdk/activities';

export const winterPuzzle = activities.newActivity('winter-puzzle')
  .setName({ ru: 'Зимняя головоломка', en: 'Winter puzzle', uk: 'Зимова головоломка', be: 'Зімовая галаваломка' })
  .setDescription({ ru: 'Демонстрационный манифест', en: 'Example manifest', uk: 'Демонстраційний маніфест', be: 'Дэманстрацыйны маніфест' })
  .setEntrypoint('dist/activity.js')
  .setViews(['overview', 'game'])
  .setImmersiveViews(['game'])
  .setScopes(['activity:launch:account'])
  .setSeasonal('2026-12-01T00:00:00Z', '2027-01-15T00:00:00Z')
  .build();

// Metadata only. Save JSON at sharpy.activity.json; the host reviews immutable revisions.
export const manifest = JSON.stringify(winterPuzzle, null, 2);

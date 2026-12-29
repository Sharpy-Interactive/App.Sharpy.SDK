import achievements from '@sharpichka/sdk/achievements';
import activities from '@sharpichka/sdk/activities';
import metadata from './activity-achievements.json' with { type: 'json' };

type RaceEvidence = Readonly<{
  finished: boolean;
  disqualified: boolean;
  placement: number;
  completedRuns: number;
}>;

// The manifest contains declarative reviewed definitions; TS implements their conditions.
const manifest = activities.openManifest(metadata).toJSON();
export const raceAchievements = achievements.createRuleCatalog<RaceEvidence>(manifest.achievements ?? [], {
  winner: evidence => {
    if (!evidence.finished || evidence.disqualified) return false;
    return evidence.placement === 1;
  },
  'three-runs': evidence => Math.min(evidence.completedRuns, 3),
});

// Pure local proposals; neither a permission grant nor a server receipt.
export const preview = raceAchievements.evaluate({finished:true,disqualified:false,placement:1,completedRuns:2});

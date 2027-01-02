const crypto = require('crypto');
const { Logger } = require('./logger');

class SceneRetentionEngine {
  constructor(db) {
    this.db = db;
    this.logger = new Logger('SceneRetention');
  }

  async capture(retentionReport = {}, context = {}, measurementWindow = 'rolling', exposure = {}) {
    if (!retentionReport || typeof retentionReport !== 'object' || retentionReport.simulated || retentionReport.available === false) return null;
    const safeContext = context && typeof context === 'object' ? context : {};
    const points = this.normalizePoints(retentionReport.points || []);
    const sourceScenes = Array.isArray(safeContext.retentionScenes) ? safeContext.retentionScenes.filter(scene => scene && typeof scene === 'object') : [];
    if (points.length < 10 || !sourceScenes.length) {
      this.logger.warn(`Retention curve for ${retentionReport.videoId || 'unknown video'} was not stored because it lacks real curve or scene evidence`);
      return null;
    }

    const durationSeconds = Math.max(
      1,
      this.number(retentionReport.durationSeconds) ||
      this.number(safeContext.retentionDuration) ||
      sourceScenes.reduce((sum, scene) => sum + this.number(scene.duration), 0)
    );
    const timeline = this.scaleTimeline(sourceScenes, durationSeconds);
    const sceneMetrics = this.mapPointsToScenes(points, timeline, durationSeconds);
    if (!sceneMetrics.length) return null;

    const confidence = this.confidenceFor(points, exposure);
    const summary = this.summarize(sceneMetrics, points);
    const snapshot = await this.db.saveRetentionSnapshot({
      videoId: retentionReport.videoId,
      productionId: safeContext.productionId || null,
      shortClipId: safeContext.shortClipId || null,
      title: retentionReport.title || safeContext.title || '',
      surface: safeContext.contentFormat === 'short' ? 'shorts' : 'long_form',
      measurementWindow,
      publishedAt: retentionReport.publishedAt || safeContext.publishedAt || null,
      durationSeconds,
      points: points.map(point => ({
        ...point,
        elapsedSeconds: Number((point.elapsedRatio * durationSeconds).toFixed(2))
      })),
      sceneMetrics,
      summary,
      confidence
    });

    const recommendation = this.buildRecommendation(snapshot, exposure);
    if (recommendation) {
      await this.db.saveLearningRecommendation({
        ...recommendation,
        fingerprint: this.fingerprint(recommendation)
      });
    }
    return snapshot;
  }

  normalizePoints(points) {
    return normalizeRetentionPoints(points);
  }

  scaleTimeline(scenes, durationSeconds) {
    const lengths = scenes.map(scene => Math.max(0, this.number(scene.duration)));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    if (!total) return [];
    const scale = durationSeconds / total;
    // The last scene with a length ends exactly with the video. Empty scenes after it start and end there.
    const lastPlayable = lengths.findLastIndex(length => length > 0);
    let cursor = 0;
    return scenes.map((scene, index) => {
      const duration = lengths[index] * scale;
      const startSeconds = index > lastPlayable ? durationSeconds : Math.min(durationSeconds, Number(cursor.toFixed(2)));
      cursor += duration;
      return {
        id: scene.id || `scene_${index}`,
        position: Number.isFinite(Number(scene.position)) ? Number(scene.position) : index,
        label: String(scene.label || `Scene ${index + 1}`),
        startSeconds,
        endSeconds: index >= lastPlayable ? durationSeconds : Math.min(durationSeconds, Number(cursor.toFixed(2))),
        duration: Number(duration.toFixed(2))
      };
    });
  }

  mapPointsToScenes(points, timeline, durationSeconds) {
    return timeline.map((scene, sceneIndex) => {
      const selected = points.filter(point => {
        const second = point.elapsedRatio * durationSeconds;
        return second > scene.startSeconds && (second <= scene.endSeconds || sceneIndex === timeline.length - 1);
      });
      if (!selected.length) return null;
      const firstPointIndex = points.indexOf(selected[0]);
      const preceding = firstPointIndex > 0 ? points[firstPointIndex - 1] : selected[0];
      let largestDrop = Math.max(0, preceding.audienceWatchRatio - selected[0].audienceWatchRatio);
      let largestLift = Math.max(0, selected[0].audienceWatchRatio - preceding.audienceWatchRatio);
      for (let index = 1; index < selected.length; index++) {
        largestDrop = Math.max(largestDrop, selected[index - 1].audienceWatchRatio - selected[index].audienceWatchRatio);
        largestLift = Math.max(largestLift, selected[index].audienceWatchRatio - selected[index - 1].audienceWatchRatio);
      }
      const start = selected[0].audienceWatchRatio;
      const end = selected.at(-1).audienceWatchRatio;
      const stopped = selected.reduce((sum, point) => sum + point.stoppedWatching, 0);
      const impressions = selected.reduce((sum, point) => sum + point.totalSegmentImpressions, 0);
      const metric = {
        ...scene,
        pointCount: selected.length,
        startWatchRatio: this.round(start),
        endWatchRatio: this.round(end),
        averageWatchRatio: this.round(this.average(selected.map(point => point.audienceWatchRatio))),
        averageRelativeRetention: this.round(this.average(selected.map(point => point.relativeRetentionPerformance))),
        changePoints: this.round((end - start) * 100, 1),
        largestDropPoints: this.round(largestDrop * 100, 1),
        largestLiftPoints: this.round(largestLift * 100, 1),
        stopRate: impressions > 0 ? this.round((stopped / impressions) * 100, 1) : null,
        replayPeak: this.round(Math.max(...selected.map(point => point.audienceWatchRatio)) * 100, 1)
      };
      metric.signal = this.classify(metric);
      return metric;
    }).filter(Boolean);
  }

  classify(scene) {
    if (scene.pointCount < 2) return 'insufficient';
    if (scene.changePoints <= -8 || scene.largestDropPoints >= 10 || scene.stopRate >= 12) return 'drop_off';
    if (scene.replayPeak >= 105 || scene.largestLiftPoints >= 8) return 'rewatch';
    if (scene.changePoints >= -4 && scene.averageRelativeRetention >= 0.6) return 'strong_hold';
    return 'steady';
  }

  summarize(sceneMetrics, points) {
    const dropoffs = sceneMetrics.filter(scene => scene.signal === 'drop_off')
      .sort((a, b) => this.dropSeverity(b) - this.dropSeverity(a));
    const positive = sceneMetrics.filter(scene => ['strong_hold', 'rewatch'].includes(scene.signal))
      .sort((a, b) => (b.averageRelativeRetention + b.replayPeak / 100) - (a.averageRelativeRetention + a.replayPeak / 100));
    return {
      pointCount: points.length,
      sceneCount: sceneMetrics.length,
      dropoffCount: dropoffs.length,
      rewatchCount: sceneMetrics.filter(scene => scene.signal === 'rewatch').length,
      strongHoldCount: sceneMetrics.filter(scene => scene.signal === 'strong_hold').length,
      primaryDropoff: dropoffs[0] || null,
      strongestScene: positive[0] || null
    };
  }

  buildRecommendation(snapshot, exposure = {}) {
    if (this.number(exposure.views) < 20 || snapshot.points.length < 20) return null;
    const drop = snapshot.summary?.primaryDropoff;
    const strong = snapshot.summary?.strongestScene;
    if (!drop && !strong) return null;
    const source = drop || strong;
    const surface = snapshot.surface === 'shorts' ? 'Shorts' : 'long-form videos';
    const sourceIdentity = {
      sourceVideoId: snapshot.videoId,
      measurementWindow: snapshot.measurementWindow,
      sceneId: source.id
    };

    if (drop) {
      return {
        category: 'scene_retention',
        title: `Rework the ${drop.label} beat in future ${surface}`,
        rationale: `${drop.label} lost ${Math.abs(drop.changePoints).toFixed(1)} audience percentage points across ${drop.pointCount} measured curve segments; its sharpest single decline was ${drop.largestDropPoints.toFixed(1)} points.`,
        evidence: {
          metric: 'audience_retention_curve',
          ...sourceIdentity,
          surface: snapshot.surface,
          scene: drop
        },
        proposedChange: {
          target: 'future_scripts',
          experiment: 'scene_retention',
          surface: snapshot.surface,
          sceneRole: this.slug(drop.label),
          action: /hook|intro/i.test(drop.label) ? 'shorten_and_front_load_value' : 'tighten_transition_and_pacing',
          autoEditPublishedContent: false,
          ...sourceIdentity
        },
        confidence: snapshot.confidence
      };
    }

    return {
      category: 'scene_retention',
      title: `Reuse the ${strong.label} pattern in future ${surface}`,
      rationale: `${strong.label} held viewers with ${(strong.averageWatchRatio * 100).toFixed(1)}% average absolute retention and ${(strong.averageRelativeRetention * 100).toFixed(1)}% relative retention across ${strong.pointCount} curve segments.`,
      evidence: {
        metric: 'audience_retention_curve',
        ...sourceIdentity,
        surface: snapshot.surface,
        scene: strong
      },
      proposedChange: {
        target: 'future_scripts',
        experiment: 'scene_retention',
        surface: snapshot.surface,
        sceneRole: this.slug(strong.label),
        action: 'reuse_structure_and_pacing',
        autoEditPublishedContent: false,
        ...sourceIdentity
      },
      confidence: snapshot.confidence
    };
  }

  confidenceFor(points, exposure = {}) {
    const views = this.number(exposure.views);
    if (points.length >= 80 && views >= 500) return 'high';
    if (points.length >= 40 && views >= 100) return 'medium';
    return 'low';
  }

  fingerprint(candidate) {
    const identity = {
      category: candidate.category,
      title: candidate.title,
      proposedChange: candidate.proposedChange
    };
    return crypto.createHash('sha256').update(JSON.stringify(identity)).digest('hex');
  }

  dropSeverity(scene) {
    return Math.abs(Math.min(0, scene.changePoints)) + scene.largestDropPoints + (scene.stopRate || 0);
  }

  average(values) {
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
  }

  number(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  round(value, precision = 4) {
    const factor = 10 ** precision;
    return Math.round(value * factor) / factor;
  }

  slug(value) {
    return String(value || 'scene').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'scene';
  }
}

// Keep missing analytics distinct from measured zero. Replays may exceed 100%.
function normalizeRetentionPoints(points) {
  if (!Array.isArray(points)) return [];
  const unique = new Map();
  const fields = ['elapsedRatio', 'audienceWatchRatio', 'relativeRetentionPerformance',
    'startedWatching', 'stoppedWatching', 'totalSegmentImpressions'];
  for (const row of points) {
    const point = {};
    for (const field of fields) {
      const raw = row?.[field];
      const value = typeof raw === 'string' && raw.trim() ? Number(raw) : raw;
      if (!Number.isFinite(value) || value < 0) break;
      point[field] = value;
    }
    if (point.totalSegmentImpressions === undefined || point.elapsedRatio <= 0 ||
      point.elapsedRatio > 1 || point.relativeRetentionPerformance > 1) continue;
    if (!unique.has(point.elapsedRatio)) unique.set(point.elapsedRatio, point);
  }
  return [...unique.values()].sort((a, b) => a.elapsedRatio - b.elapsedRatio);
}

module.exports = { SceneRetentionEngine, normalizeRetentionPoints };

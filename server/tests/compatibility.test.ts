import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://postgres:postgres@127.0.0.1:5432/swiggy_smartmatch?schema=public';

const { computeCompatibilityScore } = await import('../services/matchingService.js');
const { isValidCoordinates } = await import('../services/geospatialService.js');

test('isValidCoordinates validates latitude/longitude bounds', () => {
  assert.equal(isValidCoordinates(23.2491, 77.5021), true);
  assert.equal(isValidCoordinates(95, 77.5), false);
  assert.equal(isValidCoordinates(23.2, -190), false);
  assert.equal(isValidCoordinates(undefined, 77.5), false);
  assert.equal(isValidCoordinates(NaN, 77.5), false);
});

test('computeCompatibilityScore excludes geographically incompatible sessions', () => {
  const result = computeCompatibilityScore(
    {
      restaurantSlug: 'burger-house',
      primaryCategory: 'Burgers',
      campusSlug: 'manit-h4',
      institution: 'MANIT Bhopal',
      hostelZone: 'Hostel 4',
      budgetCap: 200,
      deliveryMinutes: 25,
      remainingSeconds: 180,
      currentParticipants: 3,
      requiredParticipants: 4,
      distanceMeters: 6200,
    },
    {
      preferredRestaurantSlug: 'burger-house',
      campusSlug: 'oist-hostel-a',
      institution: 'OIST Bhopal',
      hostelZone: 'Hostel A',
      budgetCap: 200,
      maxDistanceMeters: 3000,
    }
  );

  assert.equal(result.eligible, false);
  assert.equal(result.score, 0);
  assert.match(result.ineligibleReason || '', /exceeds 3000m radius/);
});

test('computeCompatibilityScore scores nearby compatible session highly', () => {
  const result = computeCompatibilityScore(
    {
      restaurantSlug: 'momo-junction',
      primaryCategory: 'Momos',
      campusSlug: 'oist-hostel-a',
      institution: 'OIST Bhopal',
      hostelZone: 'Hostel A',
      budgetCap: 200,
      deliveryMinutes: 24,
      remainingSeconds: 180,
      currentParticipants: 3,
      requiredParticipants: 4,
      distanceMeters: 150,
    },
    {
      preferredRestaurantSlug: 'momo-junction',
      campusSlug: 'oist-hostel-a',
      institution: 'OIST Bhopal',
      hostelZone: 'Hostel A',
      budgetCap: 220,
      maxDistanceMeters: 3000,
    }
  );

  assert.equal(result.eligible, true);
  assert.equal(result.score, 100);
  assert.ok(result.reasons.includes('Exact restaurant match'));
  assert.ok(result.reasons.includes('Only 1 spot left to lock'));
});

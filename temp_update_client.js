const fs = require('fs');

const path = 'c:/APP_yo/Zhi/Vive_tu_viaje/app/project/detail/TripDetailClient.js';
let content = fs.readFileSync(path, 'utf8');

// Replace the condition for showing the button
const targetCondition = /(trip\?\.status === 'live' && viewMode === 'itinerary' &&\s*)stages\.filter\(s => s\.status === 'confirmado' \|\| s\.type === 'flight' \|\| s\.type === 'hotel'\)\.length >= 3/g;
content = content.replace(targetCondition, '$1calculateValidationMetrics(trip, stages).is_ready');

// Replace the animate condition
const animateTarget = /animate={stages\.filter\(s => s\.status === 'confirmado' \|\| s\.type === 'flight' \|\| s\.type === 'hotel'\)\.length >= 3 \? {/g;
content = content.replace(animateTarget, 'animate={calculateValidationMetrics(trip, stages).is_ready ? {');

// Replace the disabled condition
const disabledTarget = /disabled={stages\.filter\(s => s\.status === 'confirmado' \|\| s\.type === 'flight' \|\| s\.type === 'hotel'\)\.length < 3}/g;
content = content.replace(disabledTarget, 'disabled={!calculateValidationMetrics(trip, stages).is_ready}');

// Replace className condition
const classTarget = /\n(\s*)stages\.filter\(s => s\.status === 'confirmado' \|\| s\.type === 'flight' \|\| s\.type === 'hotel'\)\.length >= 3/g;
content = content.replace(classTarget, '\n$1calculateValidationMetrics(trip, stages).is_ready');

// Replace onClick to include validation metrics save
const onClickTarget = /onClick={handleStartTrip}/g;
const onClickReplacement = `onClick={async () => {
                  const metrics = calculateValidationMetrics(trip, stages);
                  if (metrics.is_ready) {
                    await updateTrip(user.uid, tripId, { validation_metrics: metrics });
                    handleStartTrip();
                  }
                }}`;
content = content.replace(onClickTarget, onClickReplacement);

fs.writeFileSync(path, content, 'utf8');
console.log('Successfully updated TripDetailClient.js');

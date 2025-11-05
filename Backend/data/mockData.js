// Mock database
const locationClassifications = [
    {
        id: 1,
        latitude: 40.7128,
        longitude: -74.0060,
        safety_level: 'Danger',
        total_classifications: 5,
        safe_votes: 1,
        danger_votes: 3,
        most_dangerous_votes: 1,
        last_classified_at: new Date().toISOString()
    },
    {
        id: 2,
        latitude: 34.0522,
        longitude: -118.2437,
        safety_level: 'Safe',
        total_classifications: 3,
        safe_votes: 2,
        danger_votes: 1,
        most_dangerous_votes: 0,
        last_classified_at: new Date().toISOString()
    }
];

module.exports = locationClassifications;
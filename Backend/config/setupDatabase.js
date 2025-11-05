const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');

// connection WITH database
const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'yash3114@',
    database: 'safety_classification'
});

// database and table
connection.execute('CREATE DATABASE IF NOT EXISTS safety_classification', (err) => {
    if (err) {
        console.error('Error creating database:', err);
        return;
    }
    console.log(' Database created or already exists');
    
    // locations table
    const createLocationsTableSQL = `
        CREATE TABLE IF NOT EXISTS locations (
            id INT AUTO_INCREMENT PRIMARY KEY,
            latitude DECIMAL(10, 8) NOT NULL,
            longitude DECIMAL(11, 8) NOT NULL,
            safety_level ENUM('Safe', 'Danger', 'Most Dangerous') NOT NULL,
            total_classifications INT DEFAULT 1,
            safe_votes INT DEFAULT 0,
            danger_votes INT DEFAULT 0,
            most_dangerous_votes INT DEFAULT 0,
            last_classified_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY unique_coordinates (latitude, longitude)
        )
    `;
    
    connection.execute(createLocationsTableSQL, (err) => {
        if (err) {
            console.error('Error creating locations table:', err);
            return;
        }
        console.log('Locations table created or already exists');

        // labeled_images table
        const createLabeledImagesTableSQL = `
            CREATE TABLE IF NOT EXISTS labeled_images (
                id INT AUTO_INCREMENT PRIMARY KEY,
                image_name VARCHAR(255) NOT NULL,
                image_path VARCHAR(500) NOT NULL,
                latitude DECIMAL(10, 8) NOT NULL,
                longitude DECIMAL(11, 8) NOT NULL,
                label_color ENUM('red', 'orange', 'green') NOT NULL,
                safety_level ENUM('Safe', 'Danger', 'Most Dangerous') NOT NULL,
                drawing_data JSON,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `;
        
        connection.execute(createLabeledImagesTableSQL, (err) => {
            if (err) {
                console.error('Error creating labeled_images table:', err);
                return;
            }
            console.log('Labeled images table created or already exists');
            
            // creating uploads directory if it doesn't exist
            const uploadsDir = path.join(__dirname, '../uploads');
            const labeledDir = path.join(__dirname, '../uploads/labeled');
            
            if (!fs.existsSync(uploadsDir)) {
                fs.mkdirSync(uploadsDir, { recursive: true });
                console.log('Uploads directory created');
            }
            
            if (!fs.existsSync(labeledDir)) {
                fs.mkdirSync(labeledDir, { recursive: true });
                console.log('Labeled images directory created');
            }
            
            console.log('Database setup completed successfully!');
            connection.end();
        });
    });
});
const express = require('express');
const router = express.Router();
const db = require('../config/database');
const fs = require('fs');
const path = require('path');

// GET all locations
router.get('/locations', (req, res) => {
    const sql = 'SELECT * FROM locations';
    
    db.execute(sql, (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

// Check if coordinates exist
router.post('/check-coordinates', (req, res) => {
    const { latitude, longitude } = req.body;
    
    if (!latitude || !longitude) {
        return res.status(400).json({ error: 'Missing coordinates' });
    }

    const sql = 'SELECT * FROM locations WHERE latitude = ? AND longitude = ?';
    
    db.execute(sql, [latitude, longitude], (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (results.length > 0) {
            res.json({ 
                exists: true, 
                data: results[0] 
            });
        } else {
            res.json({ 
                exists: false 
            });
        }
    });
});

// POST classify a location
router.post('/save-classification', (req, res) => {
    const { latitude, longitude, safety_level } = req.body;
    
    if (!latitude || !longitude || !safety_level) {
        return res.status(400).json({ 
            error: 'Missing required fields: latitude, longitude, safety_level' 
        });
    }

    const sql = `
        INSERT INTO locations (latitude, longitude, safety_level) 
        VALUES (?, ?, ?)
        ON DUPLICATE KEY UPDATE 
            safety_level = VALUES(safety_level),
            total_classifications = total_classifications + 1,
            last_classified_at = CURRENT_TIMESTAMP
    `;
    
    db.execute(sql, [latitude, longitude, safety_level], (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }
        
        res.json({ 
            message: 'Location classified successfully',
            id: results.insertId 
        });
    });
});

// POST save labeled image
router.post('/save-labeled-image', (req, res) => {
    const { imageData, latitude, longitude, labelColor, safetyLevel, drawingData } = req.body;
    
    if (!imageData || !latitude || !longitude || !safetyLevel) {
        return res.status(400).json({ 
            error: 'Missing required fields' 
        });
    }

    try {
        // Generate unique filename
        const timestamp = Date.now();
        const imageName = `labeled_${timestamp}.png`;
        const imagePath = path.join(__dirname, '../uploads/labeled', imageName);

        // Convert base64 to image file
        const base64Data = imageData.replace(/^data:image\/png;base64,/, "");
        fs.writeFileSync(imagePath, base64Data, 'base64');

        // Save to database
        const sql = `
            INSERT INTO labeled_images 
            (image_name, image_path, latitude, longitude, label_color, safety_level, drawing_data) 
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;
        
        db.execute(sql, [
            imageName, 
            `/uploads/labeled/${imageName}`,
            latitude, 
            longitude, 
            labelColor, 
            safetyLevel,
            JSON.stringify(drawingData || {})
        ], (err, results) => {
            if (err) {
                console.error('Database error:', err);
                // Delete the uploaded file if database fails
                fs.unlinkSync(imagePath);
                return res.status(500).json({ error: 'Database error' });
            }
            
            res.json({ 
                message: 'Labeled image saved successfully',
                id: results.insertId,
                imagePath: `/uploads/labeled/${imageName}`
            });
        });

    } catch (error) {
        console.error('Error saving image:', error);
        res.status(500).json({ error: 'Error saving image file' });
    }
});

// GET all labeled images for history
router.get('/labeled-images', (req, res) => {
    const sql = 'SELECT * FROM labeled_images ORDER BY created_at DESC';
    
    db.execute(sql, (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }
        res.json(results);
    });
});

// DELETE labeled image
router.delete('/labeled-images/:id', (req, res) => {
    const { id } = req.params;
    
    // First get the image path
    const getSql = 'SELECT image_path FROM labeled_images WHERE id = ?';
    
    db.execute(getSql, [id], (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).json({ error: 'Database error' });
        }
        
        if (results.length === 0) {
            return res.status(404).json({ error: 'Image not found' });
        }
        
        const imagePath = path.join(__dirname, '..', results[0].image_path);
        
        // Delete from database
        const deleteSql = 'DELETE FROM labeled_images WHERE id = ?';
        db.execute(deleteSql, [id], (err, results) => {
            if (err) {
                console.error('Database error:', err);
                return res.status(500).json({ error: 'Database error' });
            }
            
            // Delete the image file
            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
            }
            
            res.json({ 
                message: 'Image deleted successfully'
            });
        });
    });
});

module.exports = router;
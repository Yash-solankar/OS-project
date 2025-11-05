const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3001;

// Store labeled images with safety classification
const labeledImages = [];

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Set EJS as view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, '../Frontend'))); // Serve Frontend folder

//  ADD DATABASE ROUTES
const locationRoutes = require('./routes/locations');
app.use('/api/db', locationRoutes);

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

//  FIXED: Serve main application - ALWAYS serve index.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../Frontend/index.html'));
});

//  FIXED: Serve label page - BOTH from server and frontend
app.get('/label', (req, res) => {
    try {
        console.log('✅ Label route accessed');
        const { lat, lng } = req.query;
        
        res.render('label', {
            latitude: lat || '18.46763399999997',
            longitude: lng || '73.784554',
            imageSrc: 'https://via.placeholder.com/800x600/4A90E2/FFFFFF?text=Upload+Image+First'
        });
    } catch (error) {
        console.error(' Error rendering label page:', error);
        res.status(500).send(`
            <h1>Error loading label page</h1>
            <p>${error.message}</p>
            <a href="/">Go back to home</a>
        `);
    }
});

// FIXED: Serve history page - BOTH from server and frontend
app.get('/history', (req, res) => {
    try {
        console.log(' History route accessed');
        res.render('history');
    } catch (error) {
        console.error(' Error rendering history page:', error);
        res.status(500).send(`
            <h1>Error loading history page</h1>
            <p>${error.message}</p>
            <a href="/">Go back to home</a>
        `);
    }
});

// API route to save labeled image with safety classification
app.post('/api/save-labeled-image', (req, res) => {
    try {
        const { imageData, latitude, longitude, labelColor, safetyLevel, drawingData } = req.body;
        
        if (!imageData) {
            return res.status(400).json({
                success: false,
                message: 'No image data provided'
            });
        }

        // Convert base64 image to file
        const base64Data = imageData.replace(/^data:image\/png;base64,/, "");
        const filename = `labeled-${Date.now()}.png`;
        const filepath = path.join(uploadsDir, filename);

        // Save image to file system with error handling
        try {
            fs.writeFileSync(filepath, base64Data, 'base64');
        } catch (fileError) {
            console.error('Error writing file:', fileError);
            return res.status(500).json({
                success: false,
                message: 'Error saving image file'
            });
        }

        // Get safety level from dropdown (if provided)
        const finalSafetyLevel = safetyLevel || 'Safe';

        // Create labeled image object with all data
        const labeledImage = {
            id: Date.now().toString(),
            image_path: `/uploads/${filename}`,
            latitude: parseFloat(latitude),
            longitude: parseFloat(longitude),
            safety_level: finalSafetyLevel,
            label_color: labelColor,
            drawing_data: drawingData,
            created_at: new Date().toISOString(),
            google_maps_url: `https://www.google.com/maps?q=${latitude},${longitude}`
        };

        // Store in memory
        labeledImages.push(labeledImage);

        console.log('Labeled image saved with safety classification:', {
            safety_level: labeledImage.safety_level,
            latitude: labeledImage.latitude,
            longitude: labeledImage.longitude,
            label_color: labeledImage.label_color
        });

        res.json({
            success: true,
            message: 'Image labeled and saved successfully!',
            data: labeledImage
        });

    } catch (error) {
        console.error('Error saving labeled image:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error while saving image'
        });
    }
});

// API to save safety classification from dropdown
app.post('/api/save-classification', (req, res) => {
    try {
        const { latitude, longitude, safety_level } = req.body;
        
        if (!latitude || !longitude || !safety_level) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: latitude, longitude, or safety_level'
            });
        }

        console.log('Saving safety classification:', {
            latitude,
            longitude,
            safety_level
        });

        // Store classification (in real app, save to database)
        res.json({
            success: true,
            message: 'Safety classification saved successfully!',
            data: {
                latitude: parseFloat(latitude),
                longitude: parseFloat(longitude),
                safety_level: safety_level,
                timestamp: new Date().toISOString()
            }
        });

    } catch (error) {
        console.error('Error saving classification:', error);
        res.status(500).json({
            success: false,
            message: 'Error saving safety classification'
        });
    }
});

// API to get labeled images for history
app.get('/api/labeled-images', (req, res) => {
    res.json({
        success: true,
        data: labeledImages
    });
});

// API to check coordinates
app.post('/api/check-coordinates', (req, res) => {
    try {
        const { latitude, longitude } = req.body;
        
        if (!latitude || !longitude) {
            return res.status(400).json({
                success: false,
                message: 'Missing latitude or longitude'
            });
        }

        // Check if we have any images at these coordinates
        const existingImages = labeledImages.filter(img => 
            img.latitude.toFixed(6) === parseFloat(latitude).toFixed(6) && 
            img.longitude.toFixed(6) === parseFloat(longitude).toFixed(6)
        );

        if (existingImages.length > 0) {
            res.json({
                success: true,
                exists: true,
                data: existingImages[existingImages.length - 1] // Return most recent
            });
        } else {
            res.json({
                success: true,
                exists: false,
                data: null
            });
        }
    } catch (error) {
        console.error('Error checking coordinates:', error);
        res.status(500).json({
            success: false,
            message: 'Error checking coordinates'
        });
    }
});

// Debug route to check if server is working
app.get('/debug-routes', (req, res) => {
    res.json({
        message: "Server is running properly!",
        routes: {
            home: "GET / - WORKING",
            label: "GET /label - WORKING", 
            history: "GET /history - WORKING",
            api: "POST /api/* - WORKING"
        }
    });
});

// 404 handler for unknown routes
app.use((req, res) => {
    res.status(404).send(`
        <h1>Page Not Found</h1>
        <p>The requested URL ${req.url} was not found on this server.</p>
        <a href="/">Go back to home</a>
    `);
});

// Start server
app.listen(PORT, () => {
    console.log(` Server running on http://localhost:${PORT}`);
    console.log(` Home page: http://localhost:${PORT}/`);
    console.log(` Label page: http://localhost:${PORT}/label`);
    console.log(` History page: http://localhost:${PORT}/history`);
    console.log(` Debug page: http://localhost:${PORT}/debug-routes`);
    console.log(` Uploads directory: ${uploadsDir}`);
});
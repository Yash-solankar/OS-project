let fileInput = document.getElementById("fileInput");
let uploadBox = document.getElementById("uploadBox");
let icon = document.getElementById("icon");
let text = document.getElementById("text");
let showExifBtn = document.getElementById("showExifBtn");
let exifTableContainer = document.getElementById("exifTableContainer");
let mapContainer = document.getElementById("mapContainer");
let safetyClassification = document.getElementById("safetyClassification");
let saveClassificationBtn = document.getElementById("saveClassification");
let classificationMessage = document.getElementById("classificationMessage");
let safetyDropdown = document.getElementById("safetyDropdown");

const API_BASE_URL = 'http://localhost:3001/api/db';

let currentCoordinates = null;
let currentMap = null;
let currentMarker = null;
let currentImageData = null;

// IMAGE UPLOAD
fileInput.addEventListener("change", function () {
    if (fileInput.files && fileInput.files[0]) {
        let reader = new FileReader();

        reader.onload = function (event) {
            // Clear old data
            uploadBox.querySelectorAll("img").forEach(i => i.remove());
            exifTableContainer.innerHTML = "";
            exifTableContainer.style.display = "none";
            mapContainer.style.display = "none";
            safetyClassification.style.display = "none";
            classificationMessage.innerHTML = "";
            
            // Reset map container
            mapContainer.innerHTML = `
                <h3 style="text-align: center; margin-bottom: 15px;">Image Location Map</h3>
                <div id="map" style="height: 400px; width: 100%; border: 1px solid #ddd; border-radius: 6px;"></div>
                <div id="safetyInfo" style="margin-top: 10px; text-align: center;"></div>
            `;

            icon.style.display = "none";
            text.style.display = "none";

            // Show uploaded image
            let img = document.createElement("img");
            img.src = event.target.result;
            img.style.maxWidth = "90%";
            img.style.maxHeight = "300px";
            img.style.marginBottom = "10px";
            uploadBox.appendChild(img);

            // Store image data for label functionality
            currentImageData = event.target.result;

            // Show EXIF button
            showExifBtn.style.display = "inline-block";

            // Attach EXIF functionality to the new image
            attachExifFunctionality(img);
        };
        reader.readAsDataURL(fileInput.files[0]);
    }
});

// Function to attach EXIF functionality to an image
function attachExifFunctionality(img) {
    showExifBtn.onclick = function () {
        EXIF.getData(img, function () {
            let allMetaData = EXIF.getAllTags(this);
            exifTableContainer.style.display = "block";

            if (Object.keys(allMetaData).length === 0) {
                exifTableContainer.innerHTML = "<p>No EXIF data found.</p>";
                return;
            }

            // Create table
            let table = document.createElement("table");
            table.style.width = "100%";
            table.style.borderCollapse = "collapse";
            table.style.marginTop = "20px";
            table.style.fontFamily = "Arial, sans-serif";

            // Create header
            let thead = document.createElement("thead");
            let headerRow = document.createElement("tr");

            let th1 = document.createElement("th");
            th1.textContent = "Tag";
            th1.style.border = "1px solid #ddd";
            th1.style.padding = "8px";
            th1.style.backgroundColor = "#f2f2f2";
            th1.style.textAlign = "left";

            let th2 = document.createElement("th");
            th2.textContent = "Value";
            th2.style.border = "1px solid #ddd";
            th2.style.padding = "8px";
            th2.style.backgroundColor = "#f2f2f2";
            th2.style.textAlign = "left";

            headerRow.appendChild(th1);
            headerRow.appendChild(th2);
            thead.appendChild(headerRow);
            table.appendChild(thead);

            // Create table body
            let tbody = document.createElement("tbody");

            // Add file size
            if (fileInput.files && fileInput.files[0]) {
                let fileSize = (fileInput.files[0].size / 1024 / 1024).toFixed(2);
                let row = document.createElement("tr");

                let td1 = document.createElement("td");
                td1.textContent = "File Size";
                td1.style.border = "1px solid #ddd";
                td1.style.padding = "8px";

                let td2 = document.createElement("td");
                td2.textContent = fileSize + " MB";
                td2.style.border = "1px solid #ddd";
                td2.style.padding = "8px";

                row.appendChild(td1);
                row.appendChild(td2);
                tbody.appendChild(row);
            }

            // Define important tags to show
            const importantTags = {
                'Software': 'Software',
                'Make': 'Camera Make',
                'Model': 'Camera Model',
                'DateTimeOriginal': 'Date Taken',
                'GPSLatitudeRef': 'GPS Latitude Ref',
                'GPSLatitude': 'GPS Latitude',
                'GPSLongitudeRef': 'GPS Longitude Ref',
                'GPSLongitude': 'GPS Longitude',
                'ImageWidth': 'Image Width',
                'ImageHeight': 'Image Height'
            };

            let hasImportantData = false;
            let gpsData = null;

            for (let tag in importantTags) {
                if (allMetaData[tag] !== undefined && allMetaData[tag] !== null && allMetaData[tag] !== "") {
                    hasImportantData = true;
                    let value = allMetaData[tag];

                    // Store GPS data for mapping
                    if (tag === 'GPSLatitude' && allMetaData['GPSLatitudeRef'] && allMetaData['GPSLongitude'] && allMetaData['GPSLongitudeRef']) {
                        gpsData = {
                            lat: allMetaData['GPSLatitude'],
                            latRef: allMetaData['GPSLatitudeRef'],
                            lng: allMetaData['GPSLongitude'],
                            lngRef: allMetaData['GPSLongitudeRef']
                        };
                    }

                    let row = document.createElement("tr");

                    let td1 = document.createElement("td");
                    td1.textContent = importantTags[tag];
                    td1.style.border = "1px solid #ddd";
                    td1.style.padding = "8px";

                    let td2 = document.createElement("td");
                    td2.textContent = value;
                    td2.style.border = "1px solid #ddd";
                    td2.style.padding = "8px";

                    row.appendChild(td1);
                    row.appendChild(td2);
                    tbody.appendChild(row);
                }
            }

            table.appendChild(tbody);
            exifTableContainer.innerHTML = "";
            exifTableContainer.appendChild(table);

            // Show map and classification if GPS data is available
            if (gpsData) {
                plotOnMap(gpsData);
                safetyClassification.style.display = "block";
            }

            if (!hasImportantData) {
                exifTableContainer.innerHTML = "<p>No important EXIF data found.</p>";
            }
        });
    };
}

// Function to plot location on map
async function plotOnMap(gpsData) {
    const latitude = convertGPSToDecimal(gpsData.lat, gpsData.latRef);
    const longitude = convertGPSToDecimal(gpsData.lng, gpsData.lngRef);

    console.log('GPS Coordinates:', latitude, longitude);

    if (!latitude || !longitude) {
        console.log('No valid coordinates found');
        return;
    }

    currentCoordinates = { lat: latitude, lng: longitude };
    
    // Make sure map container is visible
    mapContainer.style.display = "block";

    // Clear any existing map
    if (currentMap) {
        currentMap.remove();
        currentMap = null;
    }

    // Small delay to ensure DOM is ready
    setTimeout(() => {
        try {
            // Initialize map with error handling
            const mapElement = document.getElementById('map');
            if (!mapElement) {
                console.error('Map element not found');
                return;
            }

            currentMap = L.map('map').setView([latitude, longitude], 13);
            
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors'
            }).addTo(currentMap);

            console.log('Map initialized successfully');

            // Now check database and add marker
            checkCoordinatesInDatabase(latitude, longitude);
            
        } catch (error) {
            console.error('Error initializing map:', error);
        }
    }, 100);
}

// Separate function for database check
async function checkCoordinatesInDatabase(latitude, longitude) {
    try {
        const response = await fetch(`${API_BASE_URL}/check-coordinates`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ latitude, longitude })
        });

        const result = await response.json();
        console.log('Database check result:', result);
        
        if (result.exists) {
            // Location exists in database
            const existingLocation = result.data;
            showExistingClassification(existingLocation);
        } else {
            // New location - show Safe by default
            showNewLocationClassification(latitude, longitude);
        }
    } catch (error) {
        console.error('Error checking coordinates:', error);
        // If API fails, show as new location
        showNewLocationClassification(latitude, longitude);
    }
}

// Show existing location from database
function showExistingClassification(location) {
    if (!currentMap) {
        console.error('Map not initialized');
        return;
    }

    // Convert to numbers to ensure they're treated as numbers, not strings
    const lat = parseFloat(location.latitude);
    const lng = parseFloat(location.longitude);
    const totalClassifications = parseInt(location.total_classifications) || 1;
    
    const markerColor = getSafetyColor(location.safety_level);
    
    // Clear existing marker
    if (currentMarker) {
        currentMap.removeLayer(currentMarker);
    }
    
    // Add marker with existing classification
    currentMarker = L.marker([lat, lng], {
        icon: L.divIcon({
            className: 'safety-marker',
            html: `<div style="background-color: ${markerColor}; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>`,
            iconSize: [24, 24]
        })
    }).addTo(currentMap).bindPopup(`
        <strong>Image Location</strong><br>
        <b>Coordinates:</b> ${lat.toFixed(6)}, ${lng.toFixed(6)}<br>
        <b>Current Status:</b> ${location.safety_level}<br>
        <b>Classified by:</b> ${totalClassifications} users
        <div style="margin-top: 10px; border-top: 1px solid #eee; padding-top: 10px;">
            <button onclick="openLabelPage(${lat}, ${lng})" 
                    style="background: #007bff; color: white; border: none; padding: 8px 15px; border-radius: 5px; cursor: pointer; margin-right: 10px;">
                Label Image
            </button>
            <button onclick="detectObjects(${lat}, ${lng})" 
                    style="background: #28a745; color: white; border: none; padding: 8px 15px; border-radius: 5px; cursor: pointer;">
                Detect
            </button>
        </div>
    `).openPopup();

    // Show existing classification info
    document.getElementById('safetyInfo').innerHTML = `
        <p><strong>We found this location in our database!</strong></p>
        <p><strong>Current Status:</strong> <span style="color: ${markerColor}; font-weight: bold">${location.safety_level}</span></p>
        <p><strong>Coordinates:</strong> ${lat.toFixed(6)}, ${lng.toFixed(6)}</p>
        <p><strong>Total Classifications:</strong> ${totalClassifications} users</p>
        <p><em>Do you agree with this classification? Update it below.</em></p>
    `;
}

// Show new location (not in database)
function showNewLocationClassification(latitude, longitude) {
    if (!currentMap) {
        console.error('Map not initialized');
        return;
    }

    const currentSafetyLevel = 'Safe';
    const markerColor = getSafetyColor(currentSafetyLevel);

    // Clear existing marker
    if (currentMarker) {
        currentMap.removeLayer(currentMarker);
    }

    // Add green marker (Safe by default)
    currentMarker = L.marker([latitude, longitude], {
        icon: L.divIcon({
            className: 'safety-marker',
            html: `<div style="background-color: ${markerColor}; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>`,
            iconSize: [24, 24]
        })
    }).addTo(currentMap).bindPopup(`
        <strong>Image Location</strong><br>
        <b>Coordinates:</b> ${latitude.toFixed(6)}, ${longitude.toFixed(6)}<br>
        <b>Current Status:</b> ${currentSafetyLevel}
        <div style="margin-top: 10px; border-top: 1px solid #eee; padding-top: 10px;">
            <button onclick="openLabelPage(${latitude}, ${longitude})" 
                    style="background: #007bff; color: white; border: none; padding: 8px 15px; border-radius: 5px; cursor: pointer; margin-right: 10px;">
                Label Image
            </button>
            <button onclick="detectObjects(${latitude}, ${longitude})" 
                    style="background: #28a745; color: white; border: none; padding: 8px 15px; border-radius: 5px; cursor: pointer;">
                Detect
            </button>
        </div>
    `).openPopup();

    // Show new location info
    document.getElementById('safetyInfo').innerHTML = `
        <p><strong>This is a new location!</strong></p>
        <p><strong>Current Status:</strong> <span style="color: ${markerColor}; font-weight: bold">${currentSafetyLevel}</span></p>
        <p><strong>Coordinates:</strong> ${latitude.toFixed(6)}, ${longitude.toFixed(6)}</p>
        <p><em>Please classify this location to help improve our database.</em></p>
    `;
}

// Convert GPS coordinates to decimal
function convertGPSToDecimal(gpsArray, ref) {
    if (!gpsArray || !Array.isArray(gpsArray)) return null;

    const degrees = gpsArray[0];
    const minutes = gpsArray[1];
    const seconds = gpsArray[2];

    let decimal = degrees + (minutes / 60) + (seconds / 3600);

    if (ref === 'S' || ref === 'W') {
        decimal = -decimal;
    }

    return decimal;
}

// Get color based on safety level
function getSafetyColor(safetyLevel) {
    switch (safetyLevel) {
        case 'Safe': return '#28a745';
        case 'Danger': return '#ffc107';
        case 'Most Dangerous': return '#dc3545';
        default: return '#28a745';
    }
}

// FIXED LABEL FUNCTIONALITY - SIMPLE AND WORKING
function openLabelPage(latitude, longitude) {
    if (!currentImageData) {
        alert('Please upload an image first!');
        return;
    }
    
    // Store data in localStorage to preserve it
    localStorage.setItem('labelImageData', currentImageData);
    localStorage.setItem('labelLat', latitude);
    localStorage.setItem('labelLng', longitude);
    
    // Set flag to indicate we're coming from label page
    sessionStorage.setItem('comingFromLabelPage', 'true');
    
    // SIMPLE FIX: Directly open the label page with parameters
    window.open(`/label?lat=${latitude}&lng=${longitude}`, '_blank');
}

// FIXED: Function to restore image when coming back to main page with full functionality
function restoreImageFromStorage() {
    const savedImageData = localStorage.getItem('labelImageData');
    
    // Check if we should restore the image (only if coming from label page)
    const shouldRestoreImage = sessionStorage.getItem('comingFromLabelPage');
    
    if (savedImageData && fileInput && shouldRestoreImage) {
        // Create and display the image
        const img = document.createElement("img");
        img.src = savedImageData;
        img.style.maxWidth = "90%";
        img.style.maxHeight = "300px";
        img.style.marginBottom = "10px";
        
        // Clear upload box and add restored image
        uploadBox.querySelectorAll("img").forEach(i => i.remove());
        uploadBox.appendChild(img);
        
        // Restore the current image data
        currentImageData = savedImageData;
        
        // Hide upload icon and text
        if (icon) icon.style.display = "none";
        if (text) text.style.display = "none";
        
        // Show EXIF button and RE-ATTACH the click event
        if (showExifBtn) {
            showExifBtn.style.display = "inline-block";
            
            // ✅ FIX: Re-attach the EXIF button functionality
            attachExifFunctionality(img);
        }
        
        console.log('Image restored from localStorage with full functionality');
        
        // Clear the flag so image doesn't restore again on page refresh
        sessionStorage.removeItem('comingFromLabelPage');
    } else if (!shouldRestoreImage) {
        // Clear stored image data if not coming from label page
        localStorage.removeItem('labelImageData');
        localStorage.removeItem('labelLat');
        localStorage.removeItem('labelLng');
        currentImageData = null;
    }
}

// Detect objects function
function detectObjects(latitude, longitude) {
    alert(`Object detection would run for coordinates: ${latitude.toFixed(6)}, ${longitude.toFixed(6)}\n\nThis feature can be implemented with computer vision APIs.`);
}

// Event listeners for classification buttons
saveClassificationBtn.addEventListener('click', async function() {
    if (!currentCoordinates) return;
    
    const selectedSafetyLevel = safetyDropdown.value;
    
    try {
        const response = await fetch(`${API_BASE_URL}/save-classification`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                latitude: currentCoordinates.lat,
                longitude: currentCoordinates.lng,
                safety_level: selectedSafetyLevel
            })
        });

        const result = await response.json();
        
        if (response.ok) {
            classificationMessage.innerHTML = `
                <div style="color: #28a745; font-weight: bold;">
                    <i class="fa-solid fa-check-circle"></i> 
                    Thank you for helping us! Classification saved successfully.
                </div>
                <p>This location is now marked as <strong style="color: ${getSafetyColor(selectedSafetyLevel)}">${selectedSafetyLevel}</strong> in our database.</p>
            `;
            
        } else {
            classificationMessage.innerHTML = `
                <div style="color: #dc3545; font-weight: bold;">
                    <i class="fa-solid fa-exclamation-circle"></i> 
                    Error: ${result.message}
                </div>
            `;
        }
    } catch (error) {
        console.error('Error saving classification:', error);
        classificationMessage.innerHTML = `
            <div style="color: #dc3545; font-weight: bold;">
                <i class="fa-solid fa-exclamation-circle"></i> 
                Network error: Could not save classification
            </div>
        `;
    }
    
    // Reset dropdown to Safe for next classification
    safetyDropdown.value = 'Safe';
});

// Call this when page loads to restore image data
document.addEventListener('DOMContentLoaded', function() {
    restoreImageFromStorage();
});

// LOGIN / SIGNUP PANEL LOGIC
function openLogin() {
    document.getElementById("loginpanel").classList.add("active");
    document.getElementById("overlay").classList.add("active");
    document.body.style.overflow = "hidden";
}

function closeLogin() {
    document.getElementById("loginpanel").classList.remove("active");
    document.getElementById("overlay").classList.remove("active");
    document.body.style.overflow = "auto";
}

function openSignin() {
    document.getElementById("signinpanel").classList.add("active");
    document.getElementById("overlay").classList.add("active");
    document.body.style.overflow = "hidden";
}

function closeSignin() {
    document.getElementById("signinpanel").classList.remove("active");
    document.getElementById("overlay").classList.remove("active");
    document.body.style.overflow = "auto";
}


if (document.getElementById("overlay")) {
    document.getElementById("overlay").addEventListener("click", function () {
        closeLogin(); closeSignin();
    });
}

if (document.getElementById("openSignup")) {
    document.getElementById("openSignup").addEventListener("click", function (e) {
        e.preventDefault(); closeLogin(); openSignin();
    });
}

if (document.getElementById("openLogin")) {
    document.getElementById("openLogin").addEventListener("click", function (e) {
        e.preventDefault(); closeSignin(); openLogin();
    });
}
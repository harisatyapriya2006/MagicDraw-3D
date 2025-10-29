document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('drawing-canvas');
    const ctx = canvas.getContext('2d');
    const brushPreview = document.getElementById('brush-preview');
    const colorPicker = document.getElementById('color-picker');
    const sizeSlider = document.getElementById('brush-size');
    const glowMode = document.getElementById('glow-mode');
    const textInputBox = document.getElementById('text-input-box');
    
    let isDrawing = false;
    let currentTool = 'pencil';
    let startX, startY; 
    let history = [];
    let historyIndex = -1;
    const MAX_HISTORY = 30;

    // --- Core Setup & State Management ---

    function resizeCanvas() {
        const tempImage = historyIndex > -1 ? history[historyIndex] : null;
        canvas.width = canvas.parentElement.clientWidth;
        canvas.height = canvas.parentElement.clientHeight;
        
        if (tempImage) {
            restoreStateFromURL(tempImage);
        } else {
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            if (history.length === 0) saveState();
        }
    }

    window.addEventListener('load', resizeCanvas);
    window.addEventListener('resize', resizeCanvas);
    setTimeout(saveState, 50);

    // --- Brush Style Functions (Enhanced Differentiation) ---

    function setBrushSettings() {
        let color = colorPicker.value;
        const size = sizeSlider.value;
        const glow = glowMode.value;
        
        let alpha = 1.0;
        let lineCap = 'round';
        let lineJoin = 'round';
        let lineWidth = size;

        // Apply Tool Specifics
        if (currentTool === 'pencil') {
            alpha = 0.6; 
            lineWidth = size * 0.7; 
        } else if (currentTool === 'pen') {
            lineCap = 'butt';
            lineWidth = size * 0.8;
            lineJoin = 'miter';
        } else if (currentTool === 'paintbrush') {
            lineWidth = size * 1.5;
        }

        // Apply Alpha/Opacity
        const r = parseInt(color.substring(1, 3), 16);
        const g = parseInt(color.substring(3, 5), 16);
        const b = parseInt(color.substring(5, 7), 16);
        const finalColor = `rgba(${r}, ${g}, ${b}, ${alpha})`;

        ctx.strokeStyle = finalColor;
        ctx.fillStyle = finalColor;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = lineCap;
        ctx.lineJoin = lineJoin;
        
        // Apply Glow
        if (glow === 'White Neon') {
            ctx.shadowColor = 'white';
            ctx.shadowBlur = size * 2;
        } else if (glow === 'Soft Halo') {
            ctx.shadowColor = colorPicker.value;
            ctx.shadowBlur = size * 0.75;
        } else {
            ctx.shadowBlur = 0;
            ctx.shadowColor = 'transparent';
        }
        
        // Eraser Mode
        if (currentTool === 'eraser') {
             ctx.globalCompositeOperation = 'destination-out';
             ctx.shadowBlur = 0;
        } else {
             ctx.globalCompositeOperation = 'source-over';
        }
    }

    function updateBrushPreview(x, y) {
        const size = sizeSlider.value;
        const color = colorPicker.value;
        const glow = glowMode.value;

        brushPreview.style.width = `${size * 2}px`;
        brushPreview.style.height = `${size * 2}px`;
        brushPreview.style.left = `${x}px`;
        brushPreview.style.top = `${y}px`;
        brushPreview.style.backgroundColor = currentTool === 'eraser' ? 'rgba(255, 255, 255, 0.8)' : color;
        
        if (glow === 'White Neon') {
            brushPreview.style.boxShadow = `0 0 ${size}px white`;
        } else if (glow === 'Soft Halo') {
            brushPreview.style.boxShadow = `0 0 ${size / 2}px ${color}`;
        } else {
             brushPreview.style.boxShadow = 'none';
        }
    }
    
    function getCoords(e) {
        const rect = canvas.getBoundingClientRect();
        let clientX = e.clientX;
        let clientY = e.clientY;

        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        }
        return {
            x: clientX - rect.left,
            y: clientY - rect.top
        };
    }

    // --- Core Drawing Logic ---

    function startDrawing(e) {
        if (currentTool === 'text') return;
        const { x, y } = getCoords(e);
        isDrawing = true;
        startX = x;
        startY = y;
        setBrushSettings();
        ctx.beginPath();
        ctx.moveTo(x, y);
        canvas.snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    }

    function drawing(e) {
        const { x, y } = getCoords(e);
        updateBrushPreview(x, y);

        if (!isDrawing) return;
        
        if (['pencil', 'pen', 'paintbrush', 'eraser'].includes(currentTool)) {
            ctx.lineTo(x, y);
            ctx.stroke();
        } 
        else if (currentTool === 'spray') {
            drawSpray(x, y);
        }
        else if (['rectangle', 'circle', 'star'].includes(currentTool)) {
             ctx.putImageData(canvas.snapshot, 0, 0);
             drawShapePreview(startX, startY, x, y);
        }
    }

    function stopDrawing(e) {
        if (!isDrawing) return;
        isDrawing = false;
        ctx.closePath();
        
        if (['rectangle', 'circle', 'star'].includes(currentTool)) {
             ctx.putImageData(canvas.snapshot, 0, 0); 
             drawShapePreview(startX, startY, getCoords(e).x, getCoords(e).y);
        }
        
        saveState();
    }
    
    // --- Fixed Spraypaint Implementation ---
    function drawSpray(x, y) {
        const density = 8; 
        const radius = sizeSlider.value;
        
        const color = ctx.strokeStyle; 
        const originalAlpha = color.match(/(\d\.\d+|\d+)\)/) ? parseFloat(color.match(/(\d\.\d+|\d+)\)/)[1]) : 1.0;
        const sprayAlpha = originalAlpha * 0.1; 
        
        for (let i = 0; i < density; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = Math.random() * radius;
            const sprayX = x + Math.cos(angle) * dist;
            const sprayY = y + Math.sin(angle) * dist;
            
            ctx.beginPath();
            ctx.arc(sprayX, sprayY, 0.5, 0, Math.PI * 2);
            ctx.fillStyle = color.replace(/[^,]+?\)/, `${sprayAlpha})`);
            ctx.fill();
        }
        setBrushSettings();
    }
    
    // --- Working Shape Drawing Functions ---
    function drawShapePreview(x1, y1, x2, y2) {
        setBrushSettings();
        ctx.beginPath();
        const width = x2 - x1;
        const height = y2 - y1;
        const radiusX = Math.abs(width) / 2;
        const radiusY = Math.abs(height) / 2;
        const centerX = x1 + width / 2;
        const centerY = y1 + height / 2;

        if (currentTool === 'rectangle') {
            ctx.rect(x1, y1, width, height);
        } else if (currentTool === 'circle') {
            const radius = Math.min(Math.abs(width), Math.abs(height)) / 2;
            ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        } else if (currentTool === 'star') {
            drawStar(centerX, centerY, 5, Math.min(radiusX, radiusY), Math.min(radiusX, radiusY) / 2);
        }
        
        ctx.stroke(); 
    }
    
    function drawStar(cx, cy, spikes, outerRadius, innerRadius) {
        let rot = Math.PI / 2 * 3; 
        let step = Math.PI / spikes;
        
        ctx.moveTo(cx, cy - outerRadius);

        for (let i = 0; i < spikes; i++) {
            let x = cx + Math.cos(rot) * outerRadius;
            let y = cy + Math.sin(rot) * outerRadius;
            ctx.lineTo(x, y);
            rot += step;

            x = cx + Math.cos(rot) * innerRadius;
            y = cy + Math.sin(rot) * innerRadius;
            ctx.lineTo(x, y);
            rot += step;
        }
        ctx.lineTo(cx, cy - outerRadius);
    }
    
    // Attach Event Listeners
    canvas.addEventListener('mousedown', startDrawing);
    canvas.addEventListener('mousemove', drawing);
    canvas.addEventListener('mouseup', stopDrawing);
    canvas.addEventListener('mouseout', stopDrawing);
    canvas.addEventListener('touchstart', startDrawing);
    canvas.addEventListener('touchmove', drawing);
    canvas.addEventListener('touchend', stopDrawing);
    canvas.addEventListener('mousemove', (e) => {
        const { x, y } = getCoords(e);
        brushPreview.style.display = 'block';
        updateBrushPreview(x, y);
    });
    canvas.addEventListener('mouseout', () => {
        brushPreview.style.display = 'none';
    });

    // --- History (Undo/Redo) ---

    function saveState() {
        if (historyIndex < history.length - 1) {
            history.length = historyIndex + 1;
        }
        history.push(canvas.toDataURL());
        historyIndex++;
        if (history.length > MAX_HISTORY) {
            history.shift();
            historyIndex--;
        }
    }

    function restoreStateFromURL(dataURL, newIndex = historyIndex) {
        const img = new Image();
        img.onload = function () {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        };
        img.src = dataURL;
        historyIndex = newIndex;
    }
    
    function restoreState(index) {
        if (index >= 0 && index < history.length) {
            restoreStateFromURL(history[index], index);
        }
    }

    document.getElementById('undo-btn').addEventListener('click', () => {
        if (historyIndex > 0) {
            restoreState(historyIndex - 1);
        }
    });

    document.getElementById('redo-btn').addEventListener('click', () => {
        if (historyIndex < history.length - 1) {
            restoreState(historyIndex + 1);
        }
    });

    // --- Toolbar Interaction ---

    document.querySelectorAll('.tool-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelector('.tool-btn.active')?.classList.remove('active');
            btn.classList.add('active');
            currentTool = btn.dataset.tool;
            textInputBox.style.display = 'none'; 
            setBrushSettings(); 
        });
    });

    document.querySelectorAll('.swatch').forEach(swatch => {
        swatch.addEventListener('click', () => {
            colorPicker.value = swatch.dataset.color;
            setBrushSettings();
        });
    });

    colorPicker.addEventListener('input', setBrushSettings);
    sizeSlider.addEventListener('input', setBrushSettings);
    glowMode.addEventListener('change', setBrushSettings);
    
    document.getElementById('clear-btn').addEventListener('click', () => {
        if (confirm('Are you sure you want to clear the canvas?')) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            saveState();
        }
    });

    // --- Save Function ---
    
    document.getElementById('save-btn').addEventListener('click', () => {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tCtx = tempCanvas.getContext('2d');
        
        const frameSize = 20;
        tCtx.fillStyle = '#E0FFFF';
        tCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        
        const image = new Image();
        image.onload = () => {
            tCtx.drawImage(image, frameSize, frameSize, tempCanvas.width - frameSize * 2, tempCanvas.height - frameSize * 2);

            tCtx.font = '20px Nunito';
            tCtx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            tCtx.shadowColor = 'white';
            tCtx.shadowBlur = 5;
            tCtx.textAlign = 'right';
            tCtx.fillText('MagicDraw 3D 💫', tempCanvas.width - 25, tempCanvas.height - 25);
            
            const dataURL = tempCanvas.toDataURL('image/png');
            const a = document.createElement('a');
            a.href = dataURL;
            a.download = 'MagicDraw_Creation.png';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            
            const popup = document.getElementById('save-popup');
            popup.classList.add('show');
            setTimeout(() => popup.classList.remove('show'), 1500);
        };
        image.src = canvas.toDataURL(); 
    });
    
    // --- Text Tool Implementation ---
    document.querySelector('.tool-btn[data-tool="text"]').addEventListener('click', () => {
        canvas.addEventListener('click', activateTextTool, { once: true });
    });
    
    function activateTextTool(e) {
        const { x, y } = getCoords(e);
        textInputBox.style.left = `${x}px`;
        textInputBox.style.top = `${y}px`;
        textInputBox.style.display = 'block';
        textInputBox.focus();
        
        textInputBox.onblur = () => {
            const text = textInputBox.value;
            if (text) {
                setBrushSettings();
                const fontSize = sizeSlider.value * 2;
                ctx.font = `${fontSize}px Nunito, sans-serif`; 
                restoreState(historyIndex);

                ctx.strokeText(text, x, y + (fontSize * 0.75));
                ctx.fillText(text, x, y + (fontSize * 0.75));
                saveState();
            }
            textInputBox.value = '';
            textInputBox.style.display = 'none';
            if (currentTool === 'text') {
                 canvas.addEventListener('click', activateTextTool, { once: true });
            }
        };
    }
});
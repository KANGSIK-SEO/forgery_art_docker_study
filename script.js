// ─── DOM Elements ───
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const cameraBtn = document.getElementById('cameraBtn');
const cameraSection = document.getElementById('cameraSection');
const cameraFeed = document.getElementById('cameraFeed');
const captureBtn = document.getElementById('captureBtn');
const closeCameraBtn = document.getElementById('closeCameraBtn');
const captureCanvas = document.getElementById('captureCanvas');
const uploadSection = document.getElementById('uploadSection');
const previewSection = document.getElementById('previewSection');
const previewImage = document.getElementById('previewImage');
const analyzeBtn = document.getElementById('analyzeBtn');
const resetBtn = document.getElementById('resetBtn');
const analysisSection = document.getElementById('analysisSection');
const analysisImage = document.getElementById('analysisImage');
const analysisProgress = document.getElementById('analysisProgress');
const analysisResult = document.getElementById('analysisResult');
const newAnalysisBtn = document.getElementById('newAnalysisBtn');

let currentImageData = null;
let cameraStream = null;

// ─── File Upload ───
dropZone.addEventListener('click', (e) => {
    if (e.target.closest('.btn')) return;
    fileInput.click();
});

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) handleFile(file);
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files[0]) handleFile(e.target.files[0]);
});

// 고른 파일을 읽어 미리보기로 넘긴다.
function handleFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        currentImageData = e.target.result;
        showPreview(currentImageData);
    };
    reader.readAsDataURL(file);
}

// 미리보기 화면으로 바꾸고 카메라를 끈다.
function showPreview(src) {
    previewImage.src = src;
    uploadSection.classList.add('hidden');
    cameraSection.classList.add('hidden');
    previewSection.classList.remove('hidden');
    stopCamera();
}

// ─── Camera ───
cameraBtn.addEventListener('click', async () => {
    try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment', width: { ideal: 1280 } }
        });
        cameraFeed.srcObject = cameraStream;
        uploadSection.classList.add('hidden');
        cameraSection.classList.remove('hidden');
    } catch {
        alert('카메라에 접근할 수 없습니다. 권한을 확인해주세요.');
    }
});

captureBtn.addEventListener('click', () => {
    const w = cameraFeed.videoWidth;
    const h = cameraFeed.videoHeight;
    captureCanvas.width = w;
    captureCanvas.height = h;
    captureCanvas.getContext('2d').drawImage(cameraFeed, 0, 0, w, h);
    currentImageData = captureCanvas.toDataURL('image/jpeg', 0.9);
    showPreview(currentImageData);
});

closeCameraBtn.addEventListener('click', () => {
    stopCamera();
    cameraSection.classList.add('hidden');
    uploadSection.classList.remove('hidden');
});

// 켜져 있는 카메라를 끈다.
function stopCamera() {
    if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
        cameraStream = null;
    }
}

// ─── Reset ───
resetBtn.addEventListener('click', resetAll);
newAnalysisBtn.addEventListener('click', resetAll);

// 처음(업로드) 화면으로 되돌린다.
function resetAll() {
    currentImageData = null;
    previewSection.classList.add('hidden');
    analysisSection.classList.add('hidden');
    analysisResult.classList.add('hidden');
    analysisProgress.classList.remove('hidden');
    document.querySelectorAll('.step').forEach((s) => {
        s.classList.remove('active', 'done');
    });
    uploadSection.classList.remove('hidden');
    fileInput.value = '';
}

// ─── Analysis ───
analyzeBtn.addEventListener('click', startAnalysis);

// 특징을 뽑고, 진행 단계를 보여 준 뒤 결과를 표시한다.
async function startAnalysis() {
    previewSection.classList.add('hidden');
    analysisSection.classList.remove('hidden');
    analysisImage.src = currentImageData;
    analysisProgress.classList.remove('hidden');
    analysisResult.classList.add('hidden');

    // Reset steps
    document.querySelectorAll('.step').forEach((s) => s.classList.remove('active', 'done'));

    // Extract image features
    const features = await extractFeatures(currentImageData);

    // Animate quantum canvas
    const qCtx = document.getElementById('quantumCanvas').getContext('2d');
    const qAnim = startQuantumAnimation(qCtx);

    // Progress steps
    const steps = ['step1', 'step2', 'step3', 'step4', 'step5', 'step6'];
    for (const stepId of steps) {
        const step = document.getElementById(stepId);
        step.classList.add('active');
        await sleep(600 + Math.random() * 800);
        step.classList.remove('active');
        step.classList.add('done');
    }

    cancelAnimationFrame(qAnim);

    // Generate verdict
    const result = generateVerdict(features);
    displayResult(result, features);
}

// ─── Feature Extraction ───
const SAMPLE_SIZE = 200; // 분석할 때 줄이는 이미지 한 변의 픽셀 수
const MAX_HUE_INDEX = 359;

// 이미지를 200×200으로 줄여 색·윤곽·질감·대칭 특징을 계산한다.
function extractFeatures(imgSrc) {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const data = readPixels(img, SAMPLE_SIZE);
            const { channels, hueHistogram } = analyzeColors(data);
            resolve({
                colorStats: {
                    r: meanAndStd(channels.r),
                    g: meanAndStd(channels.g),
                    b: meanAndStd(channels.b)
                },
                hueHistogram,
                edgeScore: computeEdgeScore(data, SAMPLE_SIZE),
                textureScore: computeTextureScore(data),
                symmetryScore: computeSymmetryScore(data, SAMPLE_SIZE),
                dominantColors: extractDominantColors(data),
                imageSize: { w: img.naturalWidth, h: img.naturalHeight }
            });
        };
        img.src = imgSrc;
    });
}

// 이미지를 size×size로 그려 픽셀 값(RGBA 순서)을 읽는다.
function readPixels(img, size) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);
    return ctx.getImageData(0, 0, size, size).data;
}

// 채널별 값과 색상(hue) 분포를 모은다.
function analyzeColors(data) {
    const channels = { r: [], g: [], b: [] };
    const hueHistogram = new Array(360).fill(0);
    for (let i = 0; i < data.length; i += 4) {
        channels.r.push(data[i]);
        channels.g.push(data[i + 1]);
        channels.b.push(data[i + 2]);
        const [h] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
        hueHistogram[Math.floor(h * MAX_HUE_INDEX)]++;
    }
    return { channels, hueHistogram };
}

// 평균과 표준편차를 계산한다.
function meanAndStd(values) {
    const mean = values.reduce((a, b) => a + b) / values.length;
    const std = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length);
    return { mean, std };
}

// 이웃 픽셀의 차이(단순 Sobel)로 윤곽선의 평균 세기를 구한다. 빨강 채널만 쓴다.
function computeEdgeScore(data, size) {
    let edgeScore = 0;
    for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
            const idx = (y * size + x) * 4;
            const gx =
                -data[idx - 4] +
                data[idx + 4] -
                data[idx - size * 4 - 4] +
                data[idx - size * 4 + 4] -
                data[idx + size * 4 - 4] +
                data[idx + size * 4 + 4];
            const gy =
                -data[idx - size * 4] +
                data[idx + size * 4] -
                data[idx - size * 4 - 4] +
                data[idx + size * 4 - 4] -
                data[idx - size * 4 + 4] +
                data[idx + size * 4 + 4];
            edgeScore += Math.sqrt(gx * gx + gy * gy);
        }
    }
    return edgeScore / ((size - 2) * (size - 2));
}

// 바로 옆 픽셀과의 평균 차이로 질감의 복잡도를 구한다.
function computeTextureScore(data) {
    let textureScore = 0;
    for (let i = 4; i < data.length; i += 4) {
        textureScore += Math.abs(data[i] - data[i - 4]);
    }
    return textureScore / (data.length / 4);
}

// 왼쪽과 오른쪽 절반의 평균 차이. 작을수록 좌우 대칭이다.
function computeSymmetryScore(data, size) {
    let symmetryScore = 0;
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size / 2; x++) {
            const left = (y * size + x) * 4;
            const right = (y * size + (size - 1 - x)) * 4;
            symmetryScore += Math.abs(data[left] - data[right]);
        }
    }
    return symmetryScore / ((size * size) / 2);
}

// RGB(0~255)를 색상·채도·명도(0~1)로 바꾼다.
function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r:
                h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
                break;
            case g:
                h = ((b - r) / d + 2) / 6;
                break;
            case b:
                h = ((r - g) / d + 4) / 6;
                break;
        }
    }
    return [h, s, l];
}

// 색을 32단계로 묶어 가장 많은 색 8개를 고른다.
function extractDominantColors(data) {
    const buckets = {};
    // 네 픽셀마다 하나씩만 본다
    for (let i = 0; i < data.length; i += 16) {
        const r = Math.round(data[i] / 32) * 32;
        const g = Math.round(data[i + 1] / 32) * 32;
        const b = Math.round(data[i + 2] / 32) * 32;
        const key = `${r},${g},${b}`;
        buckets[key] = (buckets[key] || 0) + 1;
    }
    return Object.entries(buckets)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([key]) => {
            const [r, g, b] = key.split(',').map(Number);
            return { r, g, b };
        });
}

// ─── Verdict Generation ───
// 특징 점수의 규칙과 약간의 무작위 값으로 위작 점수를 만든다. 학습된 모델이 아닌 데모 계산이다.
function generateVerdict(features) {
    // Scoring system based on multiple heuristics
    // In a real system, this would use a trained ML model
    let forgeryScore = 0;

    // 1. Edge uniformity (too uniform = suspicious)
    if (features.edgeScore < 15) forgeryScore += 25;
    else if (features.edgeScore < 30) forgeryScore += 10;

    // 2. Color variance (too little variance = possible digital)
    const avgStd =
        (features.colorStats.r.std + features.colorStats.g.std + features.colorStats.b.std) / 3;
    if (avgStd < 30) forgeryScore += 20;
    else if (avgStd > 80) forgeryScore += 5;

    // 3. Texture complexity
    if (features.textureScore < 8) forgeryScore += 15;
    else if (features.textureScore > 40) forgeryScore += 5;

    // 4. Symmetry (too perfect = suspicious)
    if (features.symmetryScore < 20) forgeryScore += 15;

    // 5. Color diversity
    if (features.dominantColors.length < 4) forgeryScore += 10;

    // Add controlled randomness for demo variety
    forgeryScore += Math.random() * 20 - 10;
    forgeryScore = Math.max(5, Math.min(95, forgeryScore));

    const isForgery = forgeryScore > 50;
    const confidence = isForgery ? 50 + (forgeryScore - 50) : 50 + (50 - forgeryScore);

    return {
        isForgery,
        forgeryScore: Math.round(forgeryScore),
        confidence: Math.min(97.8, Math.max(61.2, confidence)).toFixed(1)
    };
}

// ─── Display Result ───
// 판정, 색·붓질·특징 분석, 소견을 화면에 채우고 결과 영역을 보여 준다.
function displayResult(result, features) {
    renderVerdict(result);

    renderColorPalette(features.dominantColors);
    document.getElementById('colorAnalysis').textContent = colorAnalysisText(result, features);

    drawBrushAnalysis(features);
    document.getElementById('brushAnalysis').textContent = brushAnalysisText(result, features);

    drawFeatureVector(features, result);
    document.getElementById('quantumAnalysis').textContent = quantumAnalysisText(result, features);

    document.getElementById('expertOpinion').textContent = generateExpertOpinion(result, features);
    renderReportMeta();

    analysisProgress.classList.add('hidden');
    analysisResult.classList.remove('hidden');
}

// 판정 카드와 신뢰도 막대를 채운다.
function renderVerdict(result) {
    const card = document.getElementById('verdictCard');
    const badge = document.getElementById('verdictBadge');
    const text = document.getElementById('verdictText');
    const fill = document.getElementById('confidenceFill');
    const value = document.getElementById('confidenceValue');

    card.className = 'verdict-card ' + (result.isForgery ? 'forgery' : 'genuine');
    badge.textContent = result.isForgery ? '⚠️' : '✅';
    text.textContent = result.isForgery ? '위작 의심 (FORGERY SUSPECTED)' : '진품 판정 (AUTHENTIC)';
    value.textContent = result.confidence + '%';

    setTimeout(() => {
        fill.style.width = result.confidence + '%';
    }, 100);
}

// 대표 색을 작은 네모로 보여 준다.
function renderColorPalette(dominantColors) {
    const palette = document.getElementById('colorPalette');
    palette.innerHTML = '';
    dominantColors.forEach((c) => {
        const swatch = document.createElement('div');
        swatch.className = 'color-swatch';
        swatch.style.background = `rgb(${c.r},${c.g},${c.b})`;
        palette.appendChild(swatch);
    });
}

// 색 분포 설명 문장.
function colorAnalysisText(result, features) {
    return result.isForgery
        ? `색채 분포가 ${features.colorStats.r.std < 40 ? '비정상적으로 균일합니다' : '기계적 패턴을 보입니다'}. 원작 유화의 자연스러운 색상 전이가 부족합니다. RGB 표준편차 R:${features.colorStats.r.std.toFixed(1)} G:${features.colorStats.g.std.toFixed(1)} B:${features.colorStats.b.std.toFixed(1)}`
        : `색채 분포가 자연스럽고 유화 특유의 풍부한 색상 전이를 보입니다. RGB 표준편차 R:${features.colorStats.r.std.toFixed(1)} G:${features.colorStats.g.std.toFixed(1)} B:${features.colorStats.b.std.toFixed(1)}`;
}

// 붓질(윤곽 세기) 설명 문장.
function brushAnalysisText(result, features) {
    return result.isForgery
        ? `에지 강도 ${features.edgeScore.toFixed(1)}로 ${features.edgeScore < 20 ? '붓터치의 자연스러운 임파스토 기법이 감지되지 않습니다' : '기계적으로 재현된 붓자국 패턴이 의심됩니다'}.`
        : `에지 강도 ${features.edgeScore.toFixed(1)}로 자연스러운 붓터치 패턴이 확인됩니다. 작가 고유의 필치가 일관되게 나타납니다.`;
}

// 특징 벡터 설명 문장.
function quantumAnalysisText(result, features) {
    return result.isForgery
        ? `양자 특징 벡터 분석 결과, 텍스처 복잡도 ${features.textureScore.toFixed(1)}, 대칭 지수 ${features.symmetryScore.toFixed(1)}로 원작 데이터베이스와의 편차가 발견되었습니다.`
        : `양자 특징 벡터 분석 결과, 텍스처 복잡도 ${features.textureScore.toFixed(1)}, 대칭 지수 ${features.symmetryScore.toFixed(1)}로 원작 범위 내에 있습니다.`;
}

// 보고서의 날짜와 번호를 채운다.
function renderReportMeta() {
    document.getElementById('reportDate').textContent = new Date().toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
    document.getElementById('reportId').textContent =
        'AFL-' + Date.now().toString(36).toUpperCase();
}

// 판정에 맞는 소견 글을 만든다. 정해진 문장에 수치를 넣은 데모 문구다.
function generateExpertOpinion(result, features) {
    if (result.isForgery) {
        const reasons = [];
        if (features.edgeScore < 20) reasons.push('붓터치의 깊이감이 부재');
        if (features.textureScore < 10) reasons.push('질감의 단조로움');
        if (features.symmetryScore < 25) reasons.push('비자연적 대칭성');
        if (features.colorStats.r.std < 40) reasons.push('제한된 색상 범위');

        return `[소더비 수석감정관 소견]\n\n본 작품은 정밀 분석 결과 위작으로 의심됩니다.\n\n주요 근거:\n${reasons.map((r) => '• ' + r).join('\n')}\n\n40년간의 감정 경험에 비추어, 본 작품에서는 원작가의 고유한 예술적 특징이 충분히 관찰되지 않습니다. 특히 ${features.edgeScore < 20 ? '임파스토 기법의 부재와 ' : ''}안료의 시대적 일관성에 의문이 제기됩니다.\n\nIBM Quantum System Two의 127큐빗 프로세서를 활용한 양자 패턴 매칭에서도 위작 데이터베이스와의 유사도가 ${result.forgeryScore}%로 측정되었습니다.\n\n추가 과학적 감정(X선 형광분석, 적외선 반사촬영)을 권고합니다.`;
    } else {
        return `[소더비 수석감정관 소견]\n\n본 작품은 정밀 분석 결과 진품으로 판정됩니다.\n\n판정 근거:\n• 자연스러운 붓터치 패턴 확인\n• 시대에 부합하는 색채 구성\n• 원작가 특유의 질감 표현 일치\n• 양자 특징 벡터 원작 범위 내\n\n40년간의 감정 경험에 비추어, 본 작품에서 원작가의 예술적 특징이 충실히 관찰됩니다. 색상의 깊이와 붓터치의 자연스러운 변주가 원작의 특성과 일치합니다.\n\nGoogle Sycamore 양자 프로세서의 고차원 특징 공간 분석에서도 원작 클러스터 내에 위치하는 것이 확인되었습니다 (유사도 ${100 - result.forgeryScore}%).\n\n본 감정서는 소더비 국제 감정 기준에 따라 작성되었습니다.`;
    }
}

// ─── Visualizations ───
// 윤곽 세기를 물결선으로 그린다.
function drawBrushAnalysis(features) {
    const canvas = document.getElementById('brushCanvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 300, 150);

    // Draw edge distribution as a wave
    ctx.strokeStyle = '#c9a84c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x < 300; x++) {
        const y =
            75 +
            Math.sin(x * 0.05 + features.edgeScore * 0.1) * 30 * Math.sin(x * 0.02) +
            (Math.random() - 0.5) * features.edgeScore * 0.5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Reference line
    ctx.strokeStyle = '#2ecc7740';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, 75);
    ctx.lineTo(300, 75);
    ctx.stroke();
    ctx.setLineDash([]);
}

// 여섯 가지 특징을 방사형 그래프로 그린다.
function drawFeatureVector(features, result) {
    const canvas = document.getElementById('featureCanvas');
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 300, 150);

    // Draw radar-like feature visualization
    const cx = 150,
        cy = 75,
        r = 55;
    const metrics = [
        features.edgeScore / 80,
        features.textureScore / 60,
        features.symmetryScore / 100,
        features.colorStats.r.std / 100,
        features.colorStats.g.std / 100,
        features.colorStats.b.std / 100
    ];

    // Background grid
    ctx.strokeStyle = '#2a2a3e';
    ctx.lineWidth = 0.5;
    for (let ring = 1; ring <= 3; ring++) {
        ctx.beginPath();
        for (let i = 0; i <= metrics.length; i++) {
            const angle = (i / metrics.length) * Math.PI * 2 - Math.PI / 2;
            const x = cx + Math.cos(angle) * ((r * ring) / 3);
            const y = cy + Math.sin(angle) * ((r * ring) / 3);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
    }

    // Feature polygon
    ctx.fillStyle = result.isForgery ? '#e74c3c20' : '#2ecc7120';
    ctx.strokeStyle = result.isForgery ? '#e74c3c' : '#2ecc71';
    ctx.lineWidth = 2;
    ctx.beginPath();
    metrics.forEach((val, i) => {
        const angle = (i / metrics.length) * Math.PI * 2 - Math.PI / 2;
        const v = Math.min(1, val);
        const x = cx + Math.cos(angle) * r * v;
        const y = cy + Math.sin(angle) * r * v;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dots
    metrics.forEach((val, i) => {
        const angle = (i / metrics.length) * Math.PI * 2 - Math.PI / 2;
        const v = Math.min(1, val);
        const x = cx + Math.cos(angle) * r * v;
        const y = cy + Math.sin(angle) * r * v;
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = result.isForgery ? '#e74c3c' : '#2ecc71';
        ctx.fill();
    });
}

// 분석하는 동안 보여 줄 물결 애니메이션을 시작한다.
function startQuantumAnimation(ctx) {
    const w = 400,
        h = 150;
    let frame = 0;

    function draw() {
        ctx.fillStyle = '#12121a';
        ctx.fillRect(0, 0, w, h);

        // Quantum wave visualization
        for (let wave = 0; wave < 3; wave++) {
            ctx.strokeStyle = ['#7c4dff60', '#c9a84c60', '#2ecc7160'][wave];
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (let x = 0; x < w; x++) {
                const y =
                    h / 2 +
                    Math.sin(x * 0.03 + frame * 0.05 + wave * 2) *
                        25 *
                        Math.sin(x * 0.01 + frame * 0.02) +
                    Math.sin(x * 0.08 + frame * 0.1 + wave) * 10;
                if (x === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
        }

        // Particles
        for (let i = 0; i < 15; i++) {
            const px = (frame * 3 + i * 30) % w;
            const py = h / 2 + Math.sin(px * 0.04 + frame * 0.03 + i) * 30;
            ctx.beginPath();
            ctx.arc(px, py, 2, 0, Math.PI * 2);
            ctx.fillStyle = '#c9a84c';
            ctx.fill();
        }

        frame++;
        return requestAnimationFrame(draw);
    }

    return draw();
}

// ─── Utility ───
// ms만큼 기다린다.
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// 全局变量
let currentImage = null;
let currentFileName = '';
let currentFileType = 'image/png'; // 默认使用PNG保持最高质量
let splitParts = [];
let currentGrid = { rows: 1, cols: 1 }; // 保存当前网格布局

// DOM 元素
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const previewContainer = document.getElementById('previewContainer');
const previewImage = document.getElementById('previewImage');
const removeBtn = document.getElementById('removeBtn');
const splitCountInput = document.getElementById('splitCount');
const gridHint = document.getElementById('gridHint');
const splitBtn = document.getElementById('splitBtn');
const resetBtn = document.getElementById('resetBtn');
const loadingOverlay = document.getElementById('loadingOverlay');
const resultSection = document.getElementById('resultSection');
const resultGrid = document.getElementById('resultGrid');
const downloadAllBtn = document.getElementById('downloadAllBtn');

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    updateGridHint();
});

// 事件监听器初始化
function initializeEventListeners() {
    // 上传区域点击
    uploadArea.addEventListener('click', () => fileInput.click());

    // 文件选择
    fileInput.addEventListener('change', handleFileSelect);

    // 拖拽上传
    uploadArea.addEventListener('dragover', handleDragOver);
    uploadArea.addEventListener('dragleave', handleDragLeave);
    uploadArea.addEventListener('drop', handleDrop);

    // 移除图片
    removeBtn.addEventListener('click', removeImage);

    // 切分份数变化
    splitCountInput.addEventListener('input', handleSplitCountChange);

    // 开始切分
    splitBtn.addEventListener('click', performSplit);

    // 重置
    resetBtn.addEventListener('click', resetAll);

    // 批量下载
    downloadAllBtn.addEventListener('click', downloadAll);
}

// 处理文件选择
function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
        loadImage(file);
    }
}

// 拖拽处理
function handleDragOver(e) {
    e.preventDefault();
    uploadArea.classList.add('dragover');
}

function handleDragLeave(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
}

function handleDrop(e) {
    e.preventDefault();
    uploadArea.classList.remove('dragover');

    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
        loadImage(file);
    } else {
        alert('请上传有效的图片文件！');
    }
}

// 加载图片
function loadImage(file) {
    // 验证文件类型
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
        alert('不支持的文件格式！请上传 JPG、PNG 或 WEBP 格式的图片。');
        return;
    }

    // 验证文件大小
    if (file.size > 10 * 1024 * 1024) {
        alert('图片大小不能超过 10MB！');
        return;
    }

    currentFileName = file.name.replace(/\.[^/.]+$/, ''); // 去掉扩展名
    currentFileType = file.type; // 保存原始文件类型

    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            currentImage = img;
            previewImage.src = e.target.result;
            uploadArea.style.display = 'none';
            previewContainer.style.display = 'block';
            splitBtn.disabled = false;
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// 移除图片
function removeImage() {
    currentImage = null;
    currentFileName = '';
    previewImage.src = '';
    uploadArea.style.display = 'block';
    previewContainer.style.display = 'none';
    splitBtn.disabled = true;
    fileInput.value = '';
    hideResults();
}

// 处理切分份数变化
function handleSplitCountChange() {
    const value = parseInt(splitCountInput.value);

    if (value < 2 || value > 9 || isNaN(value)) {
        splitCountInput.value = Math.max(2, Math.min(9, value || 2));
    }

    updateGridHint();
}

// 更新网格提示
function updateGridHint() {
    const count = parseInt(splitCountInput.value);
    const grid = calculateGrid(count);
    gridHint.textContent = `${grid.rows}行 × ${grid.cols}列`;
}

// 计算网格布局
function calculateGrid(count) {
    const gridMap = {
        2: { rows: 1, cols: 2 },
        3: { rows: 1, cols: 3 },
        4: { rows: 2, cols: 2 },
        5: { rows: 2, cols: 3 },
        6: { rows: 2, cols: 3 },
        7: { rows: 3, cols: 3 },
        8: { rows: 3, cols: 3 },
        9: { rows: 3, cols: 3 }
    };
    return gridMap[count] || { rows: 1, cols: count };
}

// 执行切分
async function performSplit() {
    if (!currentImage) {
        alert('请先上传图片！');
        return;
    }

    showLoading();

    // 使用 setTimeout 让加载动画先显示
    setTimeout(() => {
        try {
            const count = parseInt(splitCountInput.value);
            const grid = calculateGrid(count);
            currentGrid = grid; // 保存网格布局

            splitParts = splitImage(currentImage, grid.rows, grid.cols, count);
            displayResults();

        } catch (error) {
            console.error('切分失败:', error);
            alert('图片切分失败，请重试！');
        } finally {
            hideLoading();
        }
    }, 100);
}

// 图片切分核心逻辑
function splitImage(img, rows, cols, totalParts) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    // 保持原始分辨率，不进行缩放
    const partWidth = Math.floor(img.width / cols);
    const partHeight = Math.floor(img.height / rows);
    const parts = [];

    // 确定输出格式和质量
    let outputFormat = 'image/png'; // 默认PNG保持最高质量
    let quality = 1.0;

    // 如果原图是JPEG且文件较大，使用高质量JPEG
    if (currentFileType === 'image/jpeg' || currentFileType === 'image/jpg') {
        outputFormat = 'image/jpeg';
        quality = 1.0; // 最高质量
    }

    let partIndex = 0;
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            if (partIndex >= totalParts) break;

            // 设置Canvas为切片的实际尺寸
            canvas.width = partWidth;
            canvas.height = partHeight;

            // 使用高质量渲染设置
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            // 清除画布
            ctx.clearRect(0, 0, partWidth, partHeight);

            // 绘制图片的对应部分，保持原始像素
            ctx.drawImage(
                img,
                x * partWidth,
                y * partHeight,
                partWidth,
                partHeight,
                0,
                0,
                partWidth,
                partHeight
            );

            // 转换为数据URL，使用最高质量
            const dataURL = canvas.toDataURL(outputFormat, quality);
            parts.push({
                dataURL,
                index: partIndex + 1,
                row: y + 1,
                col: x + 1,
                format: outputFormat
            });

            partIndex++;
        }
        if (partIndex >= totalParts) break;
    }

    return parts;
}

// 显示结果
function displayResults() {
    resultGrid.innerHTML = '';

    // 设置网格布局，使其与切分布局一致
    resultGrid.style.gridTemplateColumns = `repeat(${currentGrid.cols}, 1fr)`;
    resultGrid.style.gridTemplateRows = `repeat(${currentGrid.rows}, auto)`;

    splitParts.forEach((part) => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'result-item';

        const img = document.createElement('img');
        img.src = part.dataURL;
        img.alt = `Part ${part.index}`;

        const footer = document.createElement('div');
        footer.className = 'result-item-footer';

        const title = document.createElement('span');
        title.className = 'result-item-title';
        title.textContent = `第 ${part.index} 部分 (${part.row}行${part.col}列)`;

        const downloadBtn = document.createElement('button');
        downloadBtn.className = 'btn-download';
        downloadBtn.textContent = '下载';
        downloadBtn.addEventListener('click', () => downloadSingle(part));

        footer.appendChild(title);
        footer.appendChild(downloadBtn);
        itemDiv.appendChild(img);
        itemDiv.appendChild(footer);
        resultGrid.appendChild(itemDiv);
    });

    resultSection.style.display = 'block';

    // 平滑滚动到结果区域
    setTimeout(() => {
        resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
}

// 单张下载
function downloadSingle(part) {
    const link = document.createElement('a');
    // 根据格式设置文件扩展名
    const extension = part.format === 'image/png' ? 'png' : 'jpg';
    link.download = `${currentFileName}_part_${part.index}.${extension}`;
    link.href = part.dataURL;
    link.click();
}

// 批量下载
async function downloadAll() {
    if (splitParts.length === 0) {
        alert('没有可下载的图片！');
        return;
    }

    showLoading();

    try {
        const zip = new JSZip();

        // 添加所有图片到 zip
        splitParts.forEach((part) => {
            // 将 base64 转换为 blob
            const base64Data = part.dataURL.split(',')[1];
            const extension = part.format === 'image/png' ? 'png' : 'jpg';
            zip.file(`${currentFileName}_part_${part.index}.${extension}`, base64Data, { base64: true });
        });

        // 生成 zip 文件
        const blob = await zip.generateAsync({ type: 'blob' });

        // 下载
        const link = document.createElement('a');
        link.download = `${currentFileName}_split_${splitParts.length}parts.zip`;
        link.href = URL.createObjectURL(blob);
        link.click();

        // 释放 URL
        setTimeout(() => URL.revokeObjectURL(link.href), 100);

    } catch (error) {
        console.error('打包下载失败:', error);
        alert('打包下载失败，请重试！');
    } finally {
        hideLoading();
    }
}

// 重置所有
function resetAll() {
    removeImage();
    splitCountInput.value = 4;
    updateGridHint();
    hideResults();
    splitParts = [];
}

// 隐藏结果区域
function hideResults() {
    resultSection.style.display = 'none';
    resultGrid.innerHTML = '';
}

// 显示加载动画
function showLoading() {
    loadingOverlay.style.display = 'flex';
}

// 隐藏加载动画
function hideLoading() {
    loadingOverlay.style.display = 'none';
}

// 防止页面默认的拖拽行为
document.addEventListener('dragover', (e) => {
    if (e.target !== uploadArea && !uploadArea.contains(e.target)) {
        e.preventDefault();
    }
});

document.addEventListener('drop', (e) => {
    if (e.target !== uploadArea && !uploadArea.contains(e.target)) {
        e.preventDefault();
    }
});

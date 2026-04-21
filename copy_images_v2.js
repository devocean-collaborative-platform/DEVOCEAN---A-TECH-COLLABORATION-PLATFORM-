const fs = require('fs');
const path = require('path');

const brainDir = "C:\\Users\\hp\\.gemini\\antigravity\\brain\\b9b89635-b4f7-4bc5-84bc-1e26683c33f0";
const destDir = path.join(__dirname, 'public', 'images');

if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
}

const files = fs.readdirSync(brainDir);
console.log('Brain files:', files);

const bannerFile = files.find(f => f.includes('nebula_banner_4_1'));
const illustFile = files.find(f => f.includes('collaboration_illustration'));

if (bannerFile) {
    fs.copyFileSync(path.join(brainDir, bannerFile), path.join(destDir, 'profile-banner.png'));
    console.log('Copied banner:', bannerFile);
}

if (illustFile) {
    fs.copyFileSync(path.join(brainDir, illustFile), path.join(destDir, 'collaboration-illust.png'));
    console.log('Copied illustration:', illustFile);
}

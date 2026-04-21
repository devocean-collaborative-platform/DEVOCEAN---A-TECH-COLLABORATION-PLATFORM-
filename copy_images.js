const fs = require('fs');
const path = require('path');

const src1 = "C:\\Users\\hp\\.gemini\\antigravity\\brain\\b9b89635-b4f7-4bc5-84bc-1e26683c33f0\\nebula_banner_4_1_1775507937725.png";
const src2 = "C:\\Users\\hp\\.gemini\\antigravity\\brain\\b9b89635-b4f7-4bc5-84bc-1e26683c33f0\\collaboration_illustration_1775507768062.png";
const destDir = "c:\\Users\\hp\\Desktop\\NEBULA\\nebula\\public\\images";

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

fs.copyFileSync(src1, path.join(destDir, 'profile-banner.png'));
fs.copyFileSync(src2, path.join(destDir, 'collaboration-illust.png'));

console.log('Files copied successfully to ' + destDir);
console.log('Contents of public/images:', fs.readdirSync(destDir));

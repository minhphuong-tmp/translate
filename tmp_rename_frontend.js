const fs = require('fs');
const path = require('path');

const assetDir = 'C:/Users/ADMIN/Desktop/Avada/translate app/ai-translate/packages/assets/src';

function walkSync(dir, filelist = []) {
  fs.readdirSync(dir).forEach(file => {
    const dirFile = path.join(dir, file);
    if (fs.statSync(dirFile).isDirectory()) {
      filelist = walkSync(dirFile, filelist);
    } else {
      filelist.push(dirFile);
    }
  });
  return filelist;
}

const allFiles = walkSync(assetDir);

const safeWords = [
  'LanguageTranslateIcon',
  'navigator.language'
];

allFiles.forEach(fullPath => {
  if (!fullPath.match(/\.(js|jsx|scss)$/)) return;
  
  let content = fs.readFileSync(fullPath, 'utf8');
  const original = content;

  // Process word containing 'Language'
  content = content.replace(/\b([a-zA-Z]*Language[a-zA-Z]*)\b/g, (match) => {
    if (safeWords.includes(match)) return match;
    return match.replace(/Language/g, 'Locale');
  });

  // Process word containing 'language'
  content = content.replace(/\b([a-zA-Z]*language[a-zA-Z]*)\b/g, (match) => {
    if (safeWords.includes(match)) return match;
    return match.replace(/language/g, 'locale');
  });

  if (content !== original) {
    fs.writeFileSync(fullPath, content);
    console.log(`Updated content: ${fullPath.replace(assetDir, '')}`);
  }
});

console.log('--- Content replacements done. Starting directory and file renames ---');

// Rename directories recursively from bottom-up (to avoid path breakages)
const allDirs = [];
function findDirs(dir) {
  const children = fs.readdirSync(dir);
  children.forEach(file => {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      allDirs.push(fullPath);
      findDirs(fullPath);
    }
  });
}
findDirs(assetDir);
// sort by length descending to rename deepest folders first
allDirs.sort((a, b) => b.length - a.length);

allDirs.forEach(dirPath => {
  const baseName = path.basename(dirPath);
  if (baseName.includes('Language') || baseName.includes('language')) {
    const newBaseName = baseName.replace(/Language/g, 'Locale').replace(/language/g, 'locale');
    const newPath = path.join(path.dirname(dirPath), newBaseName);
    fs.renameSync(dirPath, newPath);
    console.log(`Renamed Dir: ${baseName} -> ${newBaseName}`);
  }
});

// Rename files
const updatedFiles = walkSync(assetDir);
updatedFiles.forEach(filePath => {
  const baseName = path.basename(filePath);
  if (baseName.includes('Language') || baseName.includes('language')) {
    const newBaseName = baseName.replace(/Language/g, 'Locale').replace(/language/g, 'locale');
    const newPath = path.join(path.dirname(filePath), newBaseName);
    fs.renameSync(filePath, newPath);
    console.log(`Renamed File: ${baseName} -> ${newBaseName}`);
  }
});

console.log('Frontend refactor completed.');

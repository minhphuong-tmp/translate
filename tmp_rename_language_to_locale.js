const fs = require('fs');

const filesToUpdate = [
  'packages/functions/src/controllers/aiController.js',
  'packages/functions/src/controllers/homeController.js',
  'packages/functions/src/controllers/languageController.js', // Note: will exist with this name before renaming
  'packages/functions/src/middleware/translationValidation.js',
  'packages/functions/src/middleware/languageValidation.js',
  'packages/functions/src/services/languageService.js',
  'packages/functions/src/services/translationService.js',
  'packages/functions/src/services/geminiService.js',
  'packages/functions/src/routes/api.js',
  'packages/functions/src/presenters/translationPresenter.js'
];

for (const relPath of filesToUpdate) {
  const fullPath = `C:/Users/ADMIN/Desktop/Avada/translate app/ai-translate/${relPath}`;
  if (!fs.existsSync(fullPath)) continue;
  
  let content = fs.readFileSync(fullPath, 'utf8');
  
  content = content.replace(/\bsourceLang\b/g, 'sourceLocale');
  content = content.replace(/\blanguageInfo\b/g, 'localeInfo');
  content = content.replace(/\btargetLanguage\b/g, 'targetLocale');
  content = content.replace(/\btargetLanguages\b/g, 'targetLocales');
  content = content.replace(/\bshopLanguages\b/g, 'shopLocales');
  content = content.replace(/\bprimaryLanguage\b/g, 'primaryLocale');
  content = content.replace(/\blanguageDataMap\b/g, 'localeDataMap');
  content = content.replace(/\bsummariseLanguage\b/g, 'summariseLocale');
  content = content.replace(/\bmergeDataByLanguage\b/g, 'mergeDataByLocale');
  
  // Destructuring and property mappings
  content = content.replace(/\{\s*language\s*([,}])/g, '{ locale$1');
  content = content.replace(/,\s*language\s*([,}])/g, ', locale$1');
  content = content.replace(/\blanguage:/g, 'locale:');
  content = content.replace(/:\s*language\b/g, ': locale');
  
  // Specific usages like `const language =`
  content = content.replace(/\b(const|let|var)\s+language\b/g, '$1 locale');
  content = content.replace(/\b(const|let|var)\s+languages\b/g, '$1 locales');
  
  // Generic parameter usage (e.g. function(shopify, language))
  content = content.replace(/,\s*language\s*\)/g, ', locale)');
  content = content.replace(/\(\s*language\s*,/g, '(locale,');
  content = content.replace(/,\s*language\s*,/g, ', locale,');
  
  // Service calls and file references
  content = content.replace(/languageService/g, 'localeService');
  content = content.replace(/languageController/g, 'localeController');
  content = content.replace(/languageValidation/g, 'localeValidation');
  
  fs.writeFileSync(fullPath, content);
  console.log('Updated: ' + relPath);
}

// Rename the physical files
const renamePairs = [
  ['packages/functions/src/controllers/languageController.js', 'packages/functions/src/controllers/localeController.js'],
  ['packages/functions/src/services/languageService.js', 'packages/functions/src/services/localeService.js'],
  ['packages/functions/src/middleware/languageValidation.js', 'packages/functions/src/middleware/localeValidation.js']
];

for (const [oldPath, newPath] of renamePairs) {
  const fullOld = `C:/Users/ADMIN/Desktop/Avada/translate app/ai-translate/${oldPath}`;
  const fullNew = `C:/Users/ADMIN/Desktop/Avada/translate app/ai-translate/${newPath}`;
  if (fs.existsSync(fullOld)) {
    fs.renameSync(fullOld, fullNew);
    console.log(`Renamed: ${oldPath} -> ${newPath}`);
  }
}

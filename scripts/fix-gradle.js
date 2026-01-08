const fs = require('fs');
const path = require('path');

/**
 * Fix jcenter() repository issue in native modules
 * This script replaces jcenter() with maven block that allows insecure protocol
 */

function fixGradleFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return false;
  }

  try {
    let content = fs.readFileSync(filePath, 'utf8');
    
    if (!content.includes('jcenter')) {
      return false;
    }

    // Replace jcenter() with maven block
    const originalContent = content;
    
    // First, replace any http://jcenter URLs with https
    content = content.replace(
      /http:\/\/jcenter\.bintray\.com/g,
      'https://jcenter.bintray.com'
    );
    
    // Format 1: jcenter { url "http://..." } or jcenter { url "https://..." }
    content = content.replace(
      /jcenter\s*\{\s*url\s*["']https?:\/\/jcenter\.bintray\.com\/["']\s*\}/g,
      `maven {
            url "https://jcenter.bintray.com/"
            allowInsecureProtocol = true
        }`
    );
    
    // Format 2: jcenter()
    content = content.replace(
      /jcenter\s*\(\)/g,
      `maven {
            url "https://jcenter.bintray.com/"
            allowInsecureProtocol = true
        }`
    );
    
    // Format 3: jcenter { } (any other format including nested blocks)
    content = content.replace(
      /jcenter\s*\{[^}]*url[^}]*\}/g,
      (match) => {
        // Check if it already has allowInsecureProtocol
        if (match.includes('allowInsecureProtocol')) {
          return match;
        }
        return `maven {
            url "https://jcenter.bintray.com/"
            allowInsecureProtocol = true
        }`;
      }
    );
    
    // Fix Spring repo http -> https and allow insecure if needed
    content = content.replace(
      /maven\s*\{\s*url\s*["']http:\/\/repo\.spring\.io\/plugins-release\/["']\s*\}/g,
      `maven {
            url "https://repo.spring.io/plugins-release/"
            allowInsecureProtocol = true
        }`
    );
    content = content.replace(
      /["']http:\/\/repo\.spring\.io\/plugins-release\/["']/g,
      `"https://repo.spring.io/plugins-release/"`
    );

    // Fix deprecated 'compile' to 'implementation'
    if (content.includes('compile ')) {
      content = content.replace(/compile\s+/g, 'implementation ');
    }
    
    // Fix compileSdkVersion to 35 (minimum 30 for Java 9+)
    if (content.includes('compileSdkVersion 27') || content.match(/compileSdkVersion\s+\d+/)) {
      content = content.replace(/compileSdkVersion\s+\d+/, 'compileSdkVersion 35');
    }
    
    // Remove old buildToolsVersion (deprecated, Gradle uses default)
    if (content.includes('buildToolsVersion "27.0.3"')) {
      content = content.replace(/buildToolsVersion\s+"[^"]+"/, '');
    }
    
    // Fix targetSdkVersion to match compileSdkVersion
    if (content.includes('targetSdkVersion 24') || content.match(/targetSdkVersion\s+2[0-4]/)) {
      content = content.replace(/targetSdkVersion\s+\d+/, 'targetSdkVersion 35');
    }
    
    // Fix minSdkVersion to 21 (modern minimum)
    if (content.includes('minSdkVersion 16') || content.match(/minSdkVersion\s+(1[6-9]|2[0-1])/)) {
      content = content.replace(/minSdkVersion\s+\d+/, 'minSdkVersion 21');
    }
    
    // Remove old Android Support Library to avoid conflicts with AndroidX
    // AndroidX is already included by React Native/Expo
    if (content.includes("com.android.support") && content.includes("support-v4")) {
      content = content.replace(
        /implementation\s+(group:\s*['"]com\.android\.support['"],\s*name:\s*['"]support-v4['"],\s*version:\s*['"][^'"]+['"])|implementation\s+['"]com\.android\.support:support-v4:[^'"]+['"]/g,
        '// Removed old support-v4 library - using AndroidX which is already included in the project'
      );
    }

    if (content !== originalContent) {
      fs.writeFileSync(filePath, content, 'utf8');
      console.log(`✅ Fixed: ${filePath}`);
      return true;
    }

    return false;
  } catch (error) {
    console.error(`❌ Error fixing ${filePath}:`, error.message);
    return false;
  }
}

// Resolve base directory safely (support environments where __dirname is undefined)
// eslint-disable-next-line no-undef
const baseDir = typeof __dirname !== 'undefined' ? __dirname : process.cwd();

// Fix react-native-bluetooth-escpos-printer's build.gradle
const nodeModulesPath = path.join(baseDir, '..', 'node_modules');
const bluetoothPrinterGradlePath = path.join(
  nodeModulesPath,
  'react-native-bluetooth-escpos-printer',
  'android',
  'build.gradle'
);

if (fs.existsSync(bluetoothPrinterGradlePath)) {
  console.log('🔧 Fixing react-native-bluetooth-escpos-printer build.gradle...');
  fixGradleFile(bluetoothPrinterGradlePath);
}

// Main execution - fix Android project gradle files if they exist
const androidPath = path.join(baseDir, '..', 'android');
if (fs.existsSync(androidPath)) {
  const projectBuildGradle = path.join(androidPath, 'build.gradle');
  const appBuildGradle = path.join(androidPath, 'app', 'build.gradle');
  const settingsGradle = path.join(androidPath, 'settings.gradle');
  
  fixGradleFile(projectBuildGradle);
  fixGradleFile(appBuildGradle);
  fixGradleFile(settingsGradle);
} else {
  console.log('ℹ️  Android directory not found (normal for prebuild workflow)');
}

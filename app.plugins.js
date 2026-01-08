// @expo/config-plugins is provided by expo package
// It will be available in node_modules even if not in devDependencies
const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

function withBluetoothPrinterFix(config) {
  // Modify build.gradle files to fix jcenter repository issue
  config = withDangerousMod(config, [
    'android',
    async (config) => {
      const { platformProjectRoot } = config.modRequest;
      
      // Fix project-level build.gradle (buildscript repositories) - this is most important
      const projectBuildGradlePath = path.join(platformProjectRoot, 'build.gradle');
      if (fs.existsSync(projectBuildGradlePath)) {
        let content = fs.readFileSync(projectBuildGradlePath, 'utf8');
        
        // Replace jcenter() with maven block that allows insecure protocol
        // Match various formats: jcenter(), jcenter { }, etc.
        content = content.replace(
          /jcenter\s*\(\)/g,
          `maven {
            url "https://jcenter.bintray.com/"
            allowInsecureProtocol = true
        }`
        );
        
        // Also handle jcenter in repository management blocks
        content = content.replace(
          /jcenter\s*\{/g,
          `maven {
            url "https://jcenter.bintray.com/"
            allowInsecureProtocol = true
        } {
            `
        );
        
        fs.writeFileSync(projectBuildGradlePath, content, 'utf8');
        console.log('✅ Fixed project-level build.gradle');
      }

      // Fix app/build.gradle
      const appBuildGradlePath = path.join(platformProjectRoot, 'app', 'build.gradle');
      if (fs.existsSync(appBuildGradlePath)) {
        let content = fs.readFileSync(appBuildGradlePath, 'utf8');
        
        if (content.includes('jcenter')) {
          content = content.replace(
            /jcenter\s*\(\)/g,
            `maven {
            url "https://jcenter.bintray.com/"
            allowInsecureProtocol = true
        }`
          );
          fs.writeFileSync(appBuildGradlePath, content, 'utf8');
          console.log('✅ Fixed app/build.gradle');
        }
      }

      // Fix settings.gradle if it exists
      const settingsGradlePath = path.join(platformProjectRoot, 'settings.gradle');
      if (fs.existsSync(settingsGradlePath)) {
        let content = fs.readFileSync(settingsGradlePath, 'utf8');
        
        if (content.includes('jcenter')) {
          content = content.replace(
            /jcenter\s*\(\)/g,
            `maven {
            url "https://jcenter.bintray.com/"
            allowInsecureProtocol = true
        }`
          );
          fs.writeFileSync(settingsGradlePath, content, 'utf8');
          console.log('✅ Fixed settings.gradle');
        }
      }

      // Fix react-native-bluetooth-escpos-printer's own build.gradle
      const bluetoothPrinterGradlePath = path.join(
        platformProjectRoot,
        '..',
        'node_modules',
        'react-native-bluetooth-escpos-printer',
        'android',
        'build.gradle'
      );
      
      if (fs.existsSync(bluetoothPrinterGradlePath)) {
        let content = fs.readFileSync(bluetoothPrinterGradlePath, 'utf8');
        let modified = false;
        
        // Fix jcenter and spring repo with HTTP protocol
        if (content.includes('jcenter') || content.includes('http://jcenter') || content.includes('repo.spring.io')) {
          // Replace jcenter() with maven block
          const originalContent = content;
          
          // Replace http://jcenter.bintray.com with https version
          content = content.replace(
            /http:\/\/jcenter\.bintray\.com/g,
            'https://jcenter.bintray.com'
          );
          
          // Replace jcenter() with maven block
          content = content.replace(
            /jcenter\s*\(\)/g,
            `maven {
            url "https://jcenter.bintray.com/"
            allowInsecureProtocol = true
        }`
          );
          
          // Replace jcenter { url "http://..." } with secure version
          content = content.replace(
            /jcenter\s*\{\s*url\s*["']http:\/\/jcenter\.bintray\.com\/["']\s*\}/g,
            `maven {
            url "https://jcenter.bintray.com/"
            allowInsecureProtocol = true
        }`
          );
          
          // Replace jcenter { url "..." } (any format) with secure version
          content = content.replace(
            /jcenter\s*\{[^}]*url\s*["'][^"']*["'][^}]*\}/g,
            `maven {
            url "https://jcenter.bintray.com/"
            allowInsecureProtocol = true
        }`
          );

          // Replace spring repo http with https and allowInsecureProtocol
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
          
          if (content !== originalContent) {
            fs.writeFileSync(bluetoothPrinterGradlePath, content, 'utf8');
            console.log('✅ Fixed react-native-bluetooth-escpos-printer build.gradle');
            modified = true;
          }
        }
        
        if (!modified) {
          console.log('ℹ️  react-native-bluetooth-escpos-printer build.gradle already OK or no jcenter found');
        }
      }

      return config;
    },
  ]);

  return config;
}

module.exports = withBluetoothPrinterFix;

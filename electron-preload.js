const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Excel export functionality
  exportExcel: (fileName, workbookData) => {
    return ipcRenderer.invoke('export-excel', { fileName, workbookData });
  },

  // Data persistence
  saveData: (data) => {
    return ipcRenderer.invoke('save-data', data);
  },

  loadData: () => {
    return ipcRenderer.invoke('load-data');
  },

  // Print functionality
  printSection: (sectionId) => {
    return ipcRenderer.invoke('print-section', sectionId);
  },

  // Platform information
  platform: process.platform,

  // Version information
  versions: {
    node: process.versions.node,
    chrome: process.versions.chrome,
    electron: process.versions.electron
  }
});

// Override the global exportToExcel function to use Electron's file system
window.exportToExcel = async function(data, filename) {
  try {
    console.log('Exporting to Excel via Electron:', filename);

    // Convert data to workbook format
    const workbookData = [{
      name: 'Sheet1',
      data: data
    }];

    const result = await window.electronAPI.exportExcel(filename, workbookData);

    if (result.success) {
      // Show success message
      if (window.platformOptimizer && window.platformOptimizer.showToast) {
        window.platformOptimizer.showToast(result.message);
      } else {
        alert(result.message);
      }
      console.log('Excel export successful:', result.filePath);
    } else {
      throw new Error(result.message);
    }

  } catch (error) {
    console.error('Excel export failed:', error);

    // Show error message
    if (window.platformOptimizer && window.platformOptimizer.showToast) {
      window.platformOptimizer.showToast('فشل في تصدير ملف Excel: ' + error.message, 'error');
    } else {
      alert('فشل في تصدير ملف Excel: ' + error.message);
    }
  }
};

// Override saveDataToStorage to use Electron's persistent storage
window.saveDataToStorage = async function() {
  try {
    const data = {
      accounts: window.accounts || {},
      journalEntries: window.journalEntries || [],
      currentLanguage: window.currentLanguage || 'ar',
      // Add other data that needs to be persisted
      appSettings: {
        theme: localStorage.getItem('theme') || 'light',
        lastLogin: new Date().toISOString()
      }
    };

    const result = await window.electronAPI.saveData(data);

    if (result.success) {
      console.log('Data saved successfully');
    } else {
      console.error('Failed to save data:', result.error);
    }

  } catch (error) {
    console.error('Error saving data:', error);
  }
};

// Override loadDataFromStorage to use Electron's persistent storage
window.loadDataFromStorage = async function() {
  try {
    const result = await window.electronAPI.loadData();

    if (result.success && result.data) {
      // Restore data
      if (result.data.accounts) {
        window.accounts = result.data.accounts;
      }
      if (result.data.journalEntries) {
        window.journalEntries = result.data.journalEntries;
      }
      if (result.data.currentLanguage) {
        window.currentLanguage = result.data.currentLanguage;
      }

      // Restore settings
      if (result.data.appSettings) {
        if (result.data.appSettings.theme) {
          localStorage.setItem('theme', result.data.appSettings.theme);
        }
      }

      console.log('Data loaded successfully');
      return true;
    }

    console.log('No saved data found');
    return false;

  } catch (error) {
    console.error('Error loading data:', error);
    return false;
  }
};

// Override printSection to use Electron's print functionality
window.printSection = async function(sectionId) {
  try {
    console.log('Printing section:', sectionId);

    const result = await window.electronAPI.printSection(sectionId);

    if (result.success) {
      if (window.platformOptimizer && window.platformOptimizer.showToast) {
        window.platformOptimizer.showToast(result.message);
      } else {
        alert(result.message);
      }
    } else {
      throw new Error(result.message);
    }

  } catch (error) {
    console.error('Print failed:', error);

    if (window.platformOptimizer && window.platformOptimizer.showToast) {
      window.platformOptimizer.showToast('فشل في الطباعة: ' + error.message, 'error');
    } else {
      alert('فشل في الطباعة: ' + error.message);
    }
  }
};

// Add Electron-specific utilities
window.isElectron = true;
window.electronPlatform = window.electronAPI.platform;

// Initialize data loading when DOM is ready
document.addEventListener('DOMContentLoaded', async () => {
  console.log('Electron preload initialized');

  // Load saved data
  await window.loadDataFromStorage();

  // Set up periodic auto-save
  setInterval(() => {
    window.saveDataToStorage();
  }, 30000); // Auto-save every 30 seconds
});
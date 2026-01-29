const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'electron-preload.js')
    },
    icon: path.join(__dirname, 'icon.ico'),
    title: 'نظام المحاسبة المتكامل',
    show: false
  });

  // Load the app
  mainWindow.loadFile('index.html');

  // Show window when ready to prevent visual flash
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Open DevTools in development
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  // Handle window closed - save data before closing
  mainWindow.on('close', async (event) => {
    // Prevent immediate close to allow data saving
    event.preventDefault();

    try {
      // Trigger data save from renderer process
      await mainWindow.webContents.executeJavaScript('window.saveDataToStorage()');
      console.log('Data saved before closing');
    } catch (error) {
      console.error('Error saving data on close:', error);
    }

    // Now close the window
    mainWindow.destroy();
    mainWindow = null;
  });
}

// App event handlers
app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  // On macOS, keep app running even when all windows are closed
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On macOS, re-create window when dock icon is clicked
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Handle Excel export from renderer process
ipcMain.handle('export-excel', async (event, data) => {
  try {
    const { fileName, workbookData } = data;

    // Show save dialog
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'حفظ ملف Excel',
      defaultPath: fileName,
      filters: [
        { name: 'Excel Files', extensions: ['xlsx'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });

    if (result.canceled) {
      return { success: false, message: 'تم إلغاء العملية' };
    }

    // Write file using Node.js fs
    const XLSX = require('xlsx');
    const wb = XLSX.utils.book_new();

    // Process workbook data
    workbookData.forEach(sheet => {
      const ws = XLSX.utils.aoa_to_sheet(sheet.data);
      XLSX.utils.book_append_sheet(wb, ws, sheet.name);
    });

    // Write to file
    XLSX.writeFile(wb, result.filePath);

    return {
      success: true,
      message: `تم حفظ الملف بنجاح: ${result.filePath}`,
      filePath: result.filePath
    };

  } catch (error) {
    console.error('Excel export error:', error);
    return {
      success: false,
      message: `خطأ في حفظ الملف: ${error.message}`
    };
  }
});

// Handle file operations
ipcMain.handle('save-data', async (event, data) => {
  try {
    const userDataPath = app.getPath('userData');
    const dataPath = path.join(userDataPath, 'accounting-data.json');

    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2), 'utf8');

    return { success: true };
  } catch (error) {
    console.error('Save data error:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('load-data', async () => {
  try {
    const userDataPath = app.getPath('userData');
    const dataPath = path.join(userDataPath, 'accounting-data.json');

    if (fs.existsSync(dataPath)) {
      const data = fs.readFileSync(dataPath, 'utf8');
      return { success: true, data: JSON.parse(data) };
    }

    return { success: true, data: null };
  } catch (error) {
    console.error('Load data error:', error);
    return { success: false, error: error.message };
  }
});

// Handle print operations
ipcMain.handle('print-section', async (event, sectionId) => {
  try {
    const printOptions = {
      silent: false,
      printBackground: true,
      deviceName: 'Microsoft Print to PDF'
    };

    const result = await mainWindow.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: {
        marginType: 'default'
      }
    });

    // Show save dialog for PDF
    const saveResult = await dialog.showSaveDialog(mainWindow, {
      title: 'حفظ ملف PDF',
      defaultPath: `${sectionId}-report.pdf`,
      filters: [
        { name: 'PDF Files', extensions: ['pdf'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });

    if (!saveResult.canceled) {
      fs.writeFileSync(saveResult.filePath, result);
      return { success: true, message: `تم حفظ ملف PDF: ${saveResult.filePath}` };
    }

    return { success: false, message: 'تم إلغاء حفظ ملف PDF' };

  } catch (error) {
    console.error('Print error:', error);
    return { success: false, message: `خطأ في الطباعة: ${error.message}` };
  }
});

// Security: Prevent new window creation
app.on('web-contents-created', (event, contents) => {
  contents.on('new-window', (event, navigationUrl) => {
    event.preventDefault();
    require('electron').shell.openExternal(navigationUrl);
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
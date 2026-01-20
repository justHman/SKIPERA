// Skipera Popup Script
// Handles UI interactions and communicates with background service worker

class SkiperaPopup {
  constructor() {
    this.isConnected = false;
    this.courseInfo = null;
    this.init();
  }

  async init() {
    this.bindElements();
    this.bindEvents();
    await this.loadSettings();
    await this.checkConnection();
  }

  bindElements() {
    // Status elements
    this.statusIndicator = document.getElementById('statusIndicator');
    this.courseInfoEl = document.getElementById('courseInfo');
    this.courseNameEl = document.getElementById('courseName');
    this.courseIdEl = document.getElementById('courseId');

    // Action buttons
    this.btnAutoComplete = document.getElementById('btnAutoComplete');
    this.btnWatchVideos = document.getElementById('btnWatchVideos');
    this.btnReadMaterials = document.getElementById('btnReadMaterials');
    this.btnSolveQuiz = document.getElementById('btnSolveQuiz');

    // Progress elements
    this.progressSection = document.getElementById('progressSection');
    this.progressFill = document.getElementById('progressFill');
    this.progressText = document.getElementById('progressText');
    this.progressPercent = document.getElementById('progressPercent');
    this.logList = document.getElementById('logList');

    // Settings
    this.toggleLLM = document.getElementById('toggleLLM');

    // Footer buttons
    this.btnSettings = document.getElementById('btnSettings');
    this.btnHelp = document.getElementById('btnHelp');
  }

  bindEvents() {
    // Action buttons
    this.btnAutoComplete.addEventListener('click', () => this.autoComplete());
    this.btnWatchVideos.addEventListener('click', () => this.watchAllVideos());
    this.btnReadMaterials.addEventListener('click', () => this.readAllMaterials());
    this.btnSolveQuiz.addEventListener('click', () => this.solveQuiz());

    // Toggle LLM
    this.toggleLLM.addEventListener('change', (e) => this.saveLLMSetting(e.target.checked));

    // Footer buttons
    this.btnSettings.addEventListener('click', () => this.openSettings());
    this.btnHelp.addEventListener('click', () => this.openHelp());

    // Listen for messages from background
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message);
    });
  }

  async loadSettings() {
    const settings = await chrome.storage.local.get(['useLLM', 'geminiApiKey']);
    this.toggleLLM.checked = settings.useLLM || false;
    
    // Disable AI button if no API key
    if (!settings.geminiApiKey) {
      this.btnSolveQuiz.title = 'Please configure API Key in Settings';
    }
  }

  async saveLLMSetting(enabled) {
    await chrome.storage.local.set({ useLLM: enabled });
    this.log(enabled ? 'AI enabled for quizzes' : 'AI disabled', 'info');
  }

  async checkConnection() {
    try {
      // Get current tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (tab && tab.url && tab.url.includes('coursera.org')) {
        // First, try to inject content script if not already injected
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: ['content/content.js']
          });
        } catch (e) {
          // Script might already be injected, ignore error
          console.log('Content script injection:', e.message);
        }

        // Wait a bit for script to initialize
        await new Promise(resolve => setTimeout(resolve, 500));

        // Send message to content script to get course info
        try {
          const response = await chrome.tabs.sendMessage(tab.id, { action: 'getCourseInfo' });
          
          if (response && response.success) {
            this.setConnected(true, response.data);
          } else {
            // Try to get basic info from URL
            const slugMatch = tab.url.match(/\/learn\/([^\/\?]+)/);
            if (slugMatch) {
              this.setConnected(true, {
                courseSlug: slugMatch[1],
                courseName: slugMatch[1].replace(/-/g, ' '),
                courseId: 'Loading...'
              });
              this.log('Loading course information...', 'info');
            } else {
              this.setConnected(false);
              this.log('Please navigate to a specific course page', 'info');
            }
          }
        } catch (msgError) {
          console.error('Message error:', msgError);
          // Content script not responding, try basic connection
          const slugMatch = tab.url.match(/\/learn\/([^\/\?]+)/);
          if (slugMatch) {
            this.setConnected(true, {
              courseSlug: slugMatch[1],
              courseName: slugMatch[1].replace(/-/g, ' '),
              courseId: 'N/A'
            });
            this.log('Basic connection - Refresh page for full connection', 'info');
          } else {
            this.setConnected(false);
          }
        }
      } else {
        this.setConnected(false);
        this.log('Please open a Coursera page to use this extension', 'info');
      }
    } catch (error) {
      console.error('Connection check error:', error);
      this.setConnected(false);
    }
  }

  setConnected(connected, courseInfo = null) {
    this.isConnected = connected;
    this.courseInfo = courseInfo;

    if (connected) {
      this.statusIndicator.classList.add('connected');
      this.statusIndicator.querySelector('.status-text').textContent = 'Connected';
      
      // Enable buttons
      this.btnAutoComplete.disabled = false;
      this.btnWatchVideos.disabled = false;
      this.btnReadMaterials.disabled = false;
      // this.btnSolveQuiz.disabled = false; // Coming soon

      // Show course info
      if (courseInfo) {
        this.courseInfoEl.style.display = 'block';
        this.courseNameEl.textContent = courseInfo.courseName || 'Unknown Course';
        this.courseIdEl.textContent = `ID: ${courseInfo.courseId || 'N/A'}`;
      }
    } else {
      this.statusIndicator.classList.remove('connected');
      this.statusIndicator.querySelector('.status-text').textContent = 'Not connected';
      
      // Disable buttons
      this.btnAutoComplete.disabled = true;
      this.btnWatchVideos.disabled = true;
      this.btnReadMaterials.disabled = true;
      this.btnSolveQuiz.disabled = true;
      
      this.courseInfoEl.style.display = 'none';
    }
  }

  async autoComplete() {
    if (!this.isConnected) return;

    this.showProgress();
    this.log('Initializing auto-complete task...', 'info');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const useLLM = this.toggleLLM.checked;
      
      await chrome.tabs.sendMessage(tab.id, { 
        action: 'autoComplete',
        useLLM: useLLM
      });
      
      this.log('Task started! Track progress on the Coursera page.', 'success');
    } catch (error) {
      this.log(`Error: ${error.message}`, 'error');
    }
  }

  async watchAllVideos() {
    if (!this.isConnected) return;

    this.showProgress();
    this.log('Initializing video watching task...', 'info');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      await chrome.tabs.sendMessage(tab.id, { action: 'watchVideos' });
      
      this.log('Task started! Track progress on the Coursera page.', 'success');
    } catch (error) {
      this.log(`Error: ${error.message}`, 'error');
    }
  }

  async readAllMaterials() {
    if (!this.isConnected) return;

    this.showProgress();
    this.log('Initializing reading task...', 'info');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      await chrome.tabs.sendMessage(tab.id, { action: 'readMaterials' });
      
      this.log('Task started! Track progress on the Coursera page.', 'success');
    } catch (error) {
      this.log(`Error: ${error.message}`, 'error');
    }
  }

  async solveQuiz() {
    if (!this.isConnected) return;

    // Check for API key
    const settings = await chrome.storage.local.get(['geminiApiKey']);
    if (!settings.geminiApiKey) {
      this.log('Please configure Gemini API Key in Settings', 'error');
      this.openSettings();
      return;
    }

    this.setLoading(this.btnSolveQuiz, true);
    this.showProgress();
    this.log('Solving quiz with AI...', 'info');

    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      await chrome.tabs.sendMessage(tab.id, { action: 'solveQuiz' });
    } catch (error) {
      this.log(`Error: ${error.message}`, 'error');
    } finally {
      this.setLoading(this.btnSolveQuiz, false);
    }
  }

  handleMessage(message) {
    switch (message.type) {
      case 'progress':
        this.updateProgress(message.current, message.total);
        break;
      case 'log':
        this.log(message.text, message.level);
        break;
      case 'complete':
        this.log('Completed!', 'success');
        this.setLoading(this.btnAutoComplete, false);
        this.setLoading(this.btnWatchVideos, false);
        this.setLoading(this.btnReadMaterials, false);
        this.setLoading(this.btnSolveQuiz, false);
        break;
      case 'error':
        this.log(message.text, 'error');
        break;
    }
  }

  showProgress() {
    this.progressSection.style.display = 'block';
    this.logList.innerHTML = '';
  }

  updateProgress(current, total) {
    const percent = total > 0 ? Math.round((current / total) * 100) : 0;
    this.progressFill.style.width = `${percent}%`;
    this.progressText.textContent = `${current}/${total} items`;
    this.progressPercent.textContent = `${percent}%`;
  }

  log(text, level = 'info') {
    const li = document.createElement('li');
    li.className = level;
    li.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
    this.logList.insertBefore(li, this.logList.firstChild);
    
    // Keep only last 50 logs
    while (this.logList.children.length > 50) {
      this.logList.removeChild(this.logList.lastChild);
    }
  }

  setLoading(button, loading) {
    if (loading) {
      button.classList.add('loading');
      button.disabled = true;
    } else {
      button.classList.remove('loading');
      button.disabled = !this.isConnected;
    }
  }

  openSettings() {
    chrome.runtime.openOptionsPage();
  }

  openHelp() {
    chrome.tabs.create({ url: 'https://github.com/justHman/SKIPERA#readme' });
  }
}

// Initialize popup
document.addEventListener('DOMContentLoaded', () => {
  new SkiperaPopup();
});

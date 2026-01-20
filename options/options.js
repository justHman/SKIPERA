// Skipera Options Page Script

class SkiperaOptions {
  constructor() {
    this.init();
  }

  async init() {
    this.bindElements();
    this.bindEvents();
    await this.loadSettings();
  }

  bindElements() {
    // API settings
    this.geminiApiKey = document.getElementById('geminiApiKey');
    this.toggleApiKey = document.getElementById('toggleApiKey');
    this.geminiModel = document.getElementById('geminiModel');

    // General settings
    this.useLLM = document.getElementById('useLLM');
    this.showNotifications = document.getElementById('showNotifications');
    this.showFAB = document.getElementById('showFAB');
    this.delayBetweenItems = document.getElementById('delayBetweenItems');

    // Buttons
    this.btnSave = document.getElementById('btnSave');
    this.btnReset = document.getElementById('btnReset');
    this.btnReportBug = document.getElementById('btnReportBug');
    this.btnDonate = document.getElementById('btnDonate');

    // Status
    this.statusMessage = document.getElementById('statusMessage');
  }

  bindEvents() {
    // Toggle API key visibility
    this.toggleApiKey.addEventListener('click', () => {
      const isPassword = this.geminiApiKey.type === 'password';
      this.geminiApiKey.type = isPassword ? 'text' : 'password';
      this.toggleApiKey.querySelector('.eye-icon').textContent = isPassword ? '🙈' : '👁️';
    });

    // Save button
    this.btnSave.addEventListener('click', () => this.saveSettings());

    // Reset button
    this.btnReset.addEventListener('click', () => this.resetSettings());

    // Report bug
    this.btnReportBug.addEventListener('click', () => {
      window.open('https://github.com/justHman/SKIPERA/issues', '_blank');
    });

    // Donate
    this.btnDonate.addEventListener('click', () => {
      window.open('https://github.com/justHman/SKIPERA', '_blank');
    });

    // Auto-save on change
    const inputs = [
      this.geminiApiKey,
      this.geminiModel,
      this.useLLM,
      this.showNotifications,
      this.showFAB,
      this.delayBetweenItems
    ];

    inputs.forEach(input => {
      input.addEventListener('change', () => {
        this.showStatus('Changed - Click "Save Settings" to apply', 'info');
      });
    });
  }

  async loadSettings() {
    const settings = await chrome.storage.local.get([
      'geminiApiKey',
      'geminiModel',
      'useLLM',
      'showNotifications',
      'showFAB',
      'delayBetweenItems'
    ]);

    this.geminiApiKey.value = settings.geminiApiKey || '';
    this.geminiModel.value = settings.geminiModel || 'gemini-2.0-flash';
    this.useLLM.checked = settings.useLLM || false;
    this.showNotifications.checked = settings.showNotifications !== false;
    this.showFAB.checked = settings.showFAB !== false;
    this.delayBetweenItems.value = settings.delayBetweenItems || 500;
  }

  async saveSettings() {
    const settings = {
      geminiApiKey: this.geminiApiKey.value.trim(),
      geminiModel: this.geminiModel.value,
      useLLM: this.useLLM.checked,
      showNotifications: this.showNotifications.checked,
      showFAB: this.showFAB.checked,
      delayBetweenItems: parseInt(this.delayBetweenItems.value) || 500
    };

    try {
      // Validate API key if provided
      if (settings.geminiApiKey && settings.useLLM) {
        const isValid = await this.validateApiKey(settings.geminiApiKey);
        if (!isValid) {
          this.showStatus('Invalid API Key!', 'error');
          return;
        }
      }

      await chrome.storage.local.set(settings);
      this.showStatus('Settings saved successfully!', 'success');
    } catch (error) {
      this.showStatus(`Error: ${error.message}`, 'error');
    }
  }

  async resetSettings() {
    if (!confirm('Are you sure you want to reset all settings to default?')) {
      return;
    }

    const defaultSettings = {
      geminiApiKey: '',
      geminiModel: 'gemini-2.0-flash',
      useLLM: false,
      showNotifications: true,
      showFAB: true,
      delayBetweenItems: 500
    };

    await chrome.storage.local.set(defaultSettings);
    await this.loadSettings();
    this.showStatus('Settings reset to default!', 'success');
  }

  async validateApiKey(apiKey) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [{ text: 'Hello' }]
            }]
          })
        }
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  showStatus(message, type) {
    this.statusMessage.textContent = message;
    this.statusMessage.className = `status-message ${type}`;
    
    // Clear after 3 seconds
    setTimeout(() => {
      this.statusMessage.textContent = '';
      this.statusMessage.className = 'status-message';
    }, 3000);
  }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  new SkiperaOptions();
});

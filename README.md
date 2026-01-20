# ⚡ Skipera - Coursera Auto Complete Extension

<p align="center">
  <img src="./icons/icon128.png" alt="Skipera Logo" width="128" height="128">
</p>

<p align="center">
  <strong>Automatically complete Coursera courses with just one click!</strong>
</p>

<p align="center">
  <a href="https://github.com/justHman/SKIPERA/stargazers"><img src="https://img.shields.io/github/stars/justHman/SKIPERA?style=social" alt="Stars"></a>
  <a href="https://github.com/justHman/SKIPERA/fork"><img src="https://img.shields.io/github/forks/justHman/SKIPERA?style=social" alt="Forks"></a>
  <a href="https://github.com/justHman/SKIPERA/issues"><img src="https://img.shields.io/github/issues/justHMan/SKIPERA" alt="Issues"></a>
  <a href="https://github.com/justHman/SKIPERA/blob/main/LICENSE"><img src="https://img.shields.io/github/license/justHman/SKIPERA" alt="License"></a>
</p>

<p align="center">
  <a href="#-features">Features</a> •
  <a href="#-installation">Installation</a> •
  <a href="#-usage-guide">Usage Guide</a> •
  <a href="#-contributing">Contributing</a> •
  <a href="#-support">Support</a>
</p>

---

## ✨ Features

<p align="center">
  <img src="./images/demo1.png" alt="Demo 1" width="600">
</p>

<p align="center">
  <img src="./images/demo2.png" alt="Demo 2" width="600">
</p>

| Feature | Status | Description |
|---------|--------|-------------|
| 📺 **Auto Watch Videos** | ✅ Complete | Mark videos as watched without actually watching them |
| 📚 **Read Materials** | ✅ Complete | Automatically mark materials as read |
| 🚀 **Auto Complete** | ✅ Complete | Automatically complete entire course with one click |
| 📊 **Multi-task Progress** | ✅ Complete | Run multiple courses in parallel with separate progress bars |
| 🤖 **Solve Quiz with AI** | 🔜 Coming Soon | Use Gemini AI to solve multiple choice quizzes |

### 🆕 New Feature: Multi-course Parallel Processing

- Open multiple Coursera tabs and run simultaneously
- Each course has its **own progress bar**
- Stop/remove individual tasks independently
- Real-time logs for each task

---

## 📥 Installation

### Requirements
- Microsoft Edge (or Chromium-based browser)
- Logged in Coursera account

### Manual Installation (Developer Mode)

1. **Download** this repository
   ```bash
   git clone https://github.com/justHman/SKIPERA.git
   ```

2. **Load Extension**
   - Open Edge and go to `edge://extensions/`
   - Enable **Developer mode** (bottom left corner)
   - Click **Load unpacked** → Select the `edge-extension` folder

3. **Done!** The extension will appear on the toolbar 🎉

---

## 📖 Usage Guide

### Step 1: Log in to Coursera
- Go to [coursera.org](https://www.coursera.org) and sign in to your account

### Step 2: Open a Course
- Navigate to the course you want to complete
- URL should look like: `https://www.coursera.org/learn/course-name/...`

### Step 3: Use the Extension

#### 🔹 Method 1: Via Popup
1. Click the Skipera icon ⚡ on the toolbar
2. Choose an action:
   - **🚀 Auto Complete** - Complete everything
   - **📺 Watch All Videos** - Watch videos only
   - **📚 Read Materials** - Read materials only

#### 🔹 Method 2: Via FAB Button (Floating Action Button)
1. Look at the **bottom right** corner, there's a round ⚡ button
2. Click to open the menu
3. Choose the appropriate action

### Step 4: Track Progress
- After starting, the **Progress Panel** will appear at the top right
- Displays:
  - 📊 Progress bar with percentage
  - 📝 Detailed logs for each item
  - ⏱️ Running time
  - ⏹️ Stop button to cancel

### 💡 Tips
- You can open **multiple tabs** and run multiple courses in parallel
- Click the **−** button to minimize the Progress Panel
- Each course can only run **1 task** at a time

---

## 🔧 AI Configuration (Coming Soon)

The AI quiz solver feature is under development. To use when available:

1. Get a free API Key at [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Click the Extension icon → **⚙️ Settings**
3. Enter your API Key and save

---

## 📁 Project Structure

```
edge-extension/
├── manifest.json          # Extension configuration
├── background/
│   └── service-worker.js  # Handle API calls
├── content/
│   ├── content.js         # Script running on Coursera
│   └── content.css        # UI styles
├── popup/
│   ├── popup.html/css/js  # Popup interface
├── options/
│   ├── options.html/css/js # Settings page
└── icons/                 # Extension icons
```

---

## 🤝 Contributing

All contributions are welcome! Here are ways you can help:

### 🌟 Star & Fork
- ⭐ **Star** the repo if you find it useful
- 🍴 **Fork** to create your own version

### 🐛 Report Bugs
- Create an [Issue](https://github.com/justHman/SKIPERA/issues) if you find a bug

### 💡 Feature Suggestions
Some ideas looking for contributors:
- [ ] 🤖 Complete the **AI Quiz Solver** feature with Gemini
- [ ] 🌐 Support additional LLMs (OpenAI, Claude, Perplexity)
- [ ] 📊 Learning progress statistics dashboard
- [ ] 🌍 Internationalization (i18n)
- [ ] 🎨 Custom themes

### 📝 Pull Request
1. Fork the repo
2. Create a branch: `git checkout -b feature/FeatureName`
3. Commit: `git commit -m 'Add: New feature'`
4. Push: `git push origin feature/FeatureName`
5. Create a Pull Request

---

## ☕ Support

If Skipera helps you, please consider supporting the project!

<p align="center">
  <a href="https://drive.google.com/file/d/1gtKSu8iBc99grcnIH2CPifA929sTtI5U/view?usp=drive_link">
    <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" width="200">
  </a>
</p>

<p align="center">
  <b>Or simply:</b><br>
  ⭐ Star this repo<br>
  📢 Share with friends<br>
  🐛 Report bugs to help improve
</p>

---

## ⚠️ Important Notes

> **Disclaimer**: This extension is created for educational and research purposes. Users are responsible for their own usage.

- 📌 Browser cookies are used for authentication (you need to log in to Coursera first)
- 📌 AI may give incorrect answers, not guaranteed 100% accuracy
- 📌 Some complex question types are not yet supported
- 📌 Use responsibly and comply with Coursera's terms of service

---

## 🔧 Troubleshooting

<details>
<summary><b>Extension cannot connect</b></summary>

- Make sure you're logged in to Coursera
- Refresh the Coursera page
- Check DevTools > Console for errors
</details>

<details>
<summary><b>Progress Bar not visible</b></summary>

- Open DevTools (F12) > Console
- Look for `[Skipera]` logs
- Try reloading the extension
</details>

<details>
<summary><b>CORS Error</b></summary>

- Reinstall the extension
- Check permissions in manifest
</details>

---

## 📜 License

MIT License - See [LICENSE](./LICENSE) file for more details.

---

<p align="center">
  Made with ❤️ by <a href="https://github.com/justHman">Hman</a>
</p>

<p align="center">
  <a href="https://github.com/justHman/SKIPERA">⭐ Star</a> •
  <a href="https://github.com/justHman/SKIPERA/fork">🍴 Fork</a> •
  <a href="https://github.com/justHman/SKIPERA/issues">🐛 Issues</a>
</p>
